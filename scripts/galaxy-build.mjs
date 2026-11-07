#!/usr/bin/env node
// Builds the dashboard Galaxy view data.
// Reads the hand-checked system map (.wiki/systems.json) and the local Graphify graphs
// (.scratch/graphify/<graph>/graphify-out/graph.json), assigns every source file to a
// curated domain by glob, and writes .scratch/galaxy/galaxy.json.
// Read-only toward product repositories: it reads Graphify's output and runs read-only git
// (rev-parse, cat-file, log, diff --name-only, rev-list) to mark stale citations and graphs.
// It never fetches; it reports how long ago each repo was last fetched instead.
//
//   node scripts/galaxy-build.mjs           build and write galaxy.json
//   node scripts/galaxy-build.mjs --check   validate systems.json and .wiki/tours only

import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const SYSTEMS_FILE = path.join(ROOT, '.wiki', 'systems.json');
const GRAPHIFY_DIR = path.join(ROOT, '.scratch', 'graphify');
const OUT_FILE = path.join(ROOT, '.scratch', 'galaxy', 'galaxy.json');
const TOURS_DIR = path.join(ROOT, '.wiki', 'tours');
// Which way data moves on an edge; the same list as FLOWS in dashboard/public/galaxy-model.js.
const EDGE_FLOWS = ['pull', 'push', 'both', 'navigate', 'unknown'];

// Relations that mean "this file depends on that file".
const LINK_RELATIONS = new Set([
  'imports', 'imports_from', 'calls', 're_exports', 'dynamic_import', 'indirect_call', 'inherits', 'extends',
]);

const NOISE_DIR = /(^|\/)(e2e|tests?|test-unit|test-integration|__tests__|__mocks__|mocks?|fixtures?|grunt)\//i;
const NOISE_FILE = /(\.(spec|test)\.[cm]?[jt]sx?$)|(^|\/)(package(-lock)?\.json|tsconfig[^/]*\.json|jest\.(config|setup)\.[^/]+|jest-[^/]*transformer\.js|babel\.config\.[^/]+|\.babelrc[^/]*|\.eslintrc[^/]*|\.prettierrc[^/]*|\.stylelintrc[^/]*|webpack\.[^/]+|samconfig\.toml|playwright\.config\.[^/]+|lighthouse(rc|-config)[^/]*|Gruntfile\.js)$/i;

/** Converts a path glob (** , *, ?) into an anchored RegExp. */
export function globToRegExp(glob) {
  let re = '';
  for (let i = 0; i < glob.length; i += 1) {
    const c = glob[i];
    if (c === '*') {
      if (glob[i + 1] === '*') {
        // "**/" matches zero or more directories; a trailing "**" matches anything.
        if (glob[i + 2] === '/') { re += '(?:.*/)?'; i += 2; } else { re += '.*'; i += 1; }
      } else re += '[^/]*';
    } else if (c === '?') re += '[^/]';
    else re += c.replace(/[.+^${}()|[\]\\]/g, '\\$&');
  }
  return new RegExp(`^${re}$`);
}

/** True for tests, mocks, fixtures and tool config, which would drown out the real code. */
export function isNoise(file) {
  return NOISE_DIR.test(file) || NOISE_FILE.test(file);
}

/** Returns a list of human-readable problems in a systems.json object. Empty means valid. */
export function validateSystems(map) {
  const errors = [];
  const systems = new Map();
  const domains = new Map();
  for (const s of map.systems || []) {
    if (!s.id) { errors.push('A system has no id.'); continue; }
    if (systems.has(s.id)) errors.push(`System "${s.id}" is listed twice.`);
    systems.set(s.id, s);
    if (!['repo', 'external', 'client'].includes(s.kind)) errors.push(`System "${s.id}" has unknown kind "${s.kind}".`);
    if (!Array.isArray(s.layout) || s.layout.length !== 2) errors.push(`System "${s.id}" needs a layout [x, y].`);
    if (s.kind === 'repo' && (!s.repo || !s.graph)) errors.push(`Repo system "${s.id}" needs "repo" and "graph".`);
  }
  for (const d of map.domains || []) {
    if (domains.has(d.id)) errors.push(`Domain "${d.id}" is listed twice.`);
    if (systems.has(d.id)) errors.push(`Domain "${d.id}" reuses a system id.`);
    domains.set(d.id, d);
    const owner = systems.get(d.system);
    if (!owner) errors.push(`Domain "${d.id}" points at unknown system "${d.system}".`);
    else if (owner.kind !== 'repo') errors.push(`Domain "${d.id}" belongs to "${d.system}", which is not a repo.`);
    if (!Array.isArray(d.globs) || d.globs.length === 0) errors.push(`Domain "${d.id}" has no globs.`);
  }
  (map.edges || []).forEach((e, i) => {
    const name = `Edge ${i + 1} (${e.from} → ${e.to})`;
    if (!systems.has(e.from)) errors.push(`${name}: unknown "from" system.`);
    if (!systems.has(e.to)) errors.push(`${name}: unknown "to" system.`);
    if (e.fromDomain && domains.get(e.fromDomain)?.system !== e.from) errors.push(`${name}: fromDomain "${e.fromDomain}" is not a domain of "${e.from}".`);
    if (e.toDomain && domains.get(e.toDomain)?.system !== e.to) errors.push(`${name}: toDomain "${e.toDomain}" is not a domain of "${e.to}".`);
    if (e.fromFile && systems.get(e.from)?.kind !== 'repo') errors.push(`${name}: fromFile needs a repo on the "from" side.`);
    if (!e.label) errors.push(`${name}: missing label.`);
    if (typeof e.verified !== 'boolean') errors.push(`${name}: "verified" must be true or false.`);
    if (!EDGE_FLOWS.includes(e.flow)) errors.push(`${name}: "flow" must be one of ${EDGE_FLOWS.join(', ')}.`);
    else if (e.flow === 'unknown' && e.verified === true) errors.push(`${name}: a verified edge needs a known flow, not "unknown".`);
    else if (e.flow === 'navigate' && systems.get(e.from)?.kind !== 'client') errors.push(`${name}: only a client system can navigate; "${e.from}" is not one.`);
    const c = e.cite || {};
    if (!c.repo || !c.path || !c.lines || !c.sha) errors.push(`${name}: cite needs repo, path, lines and sha.`);
  });
  return errors;
}

// ---------------------------------------------------------------------------
// Guided tours (.wiki/tours/*.json)
// ---------------------------------------------------------------------------

const TOUR_TEXT = ['id', 'title', 'summary'];
const STOP_TEXT = ['node', 'title', 'caption'];

/** Splits a file node id `vsf:composables/useRandem/index.ts` into its system and path. */
export function splitFileId(id) {
  const i = String(id).indexOf(':');
  return i > 0 ? { system: id.slice(0, i), path: id.slice(i + 1) } : null;
}

/**
 * Checks tours against systems.json only, so it also runs under --check without graphs.
 * Every stop needs a node that is a system, a domain or a `<repo system>:<path>` file id,
 * a title, a caption and a full cite. An edge must be one systems.json already records.
 * Returns a list of problems; empty means valid. Whether a file is in the graph is a
 * build-time warning (see resolveTours), because Graphify output is local and may lag.
 */
export function validateTours(tours, map) {
  const errors = [];
  const systems = new Map((map.systems || []).map((s) => [s.id, s]));
  const domains = new Set((map.domains || []).map((d) => d.id));
  const edgeKeys = new Set((map.edges || []).map((e) => `${e.from}\u0000${e.to}`));
  const ids = new Set();
  for (const t of tours) {
    const name = `Tour "${t.id || t._file || '?'}"`;
    for (const k of TOUR_TEXT) if (!t[k] || typeof t[k] !== 'string') errors.push(`${name}: missing ${k}.`);
    if (t.id && ids.has(t.id)) errors.push(`${name}: the id is used by another tour.`);
    ids.add(t.id);
    if (!Array.isArray(t.stops) || !t.stops.length) {
      errors.push(`${name}: has no stops.`);
      continue;
    }
    t.stops.forEach((s, i) => {
      const where = `${name} stop ${i + 1}`;
      for (const k of STOP_TEXT) if (!s[k] || typeof s[k] !== 'string') errors.push(`${where}: missing ${k}.`);
      if (s.node && !systems.has(s.node) && !domains.has(s.node)) {
        const f = splitFileId(s.node);
        if (!f || !f.path) errors.push(`${where}: unknown node "${s.node}".`);
        else if (systems.get(f.system)?.kind !== 'repo') errors.push(`${where}: file node "${s.node}" does not start with a repo system id.`);
      }
      if (s.edge !== undefined) {
        if (!s.edge?.from || !s.edge?.to) errors.push(`${where}: edge needs from and to.`);
        else if (!edgeKeys.has(`${s.edge.from}\u0000${s.edge.to}`)) errors.push(`${where}: unknown edge ${s.edge.from} → ${s.edge.to}; it must be an edge in systems.json.`);
      }
      const c = s.cite || {};
      if (!c.repo || !c.path || !c.lines || !c.sha) errors.push(`${where}: cite needs repo, path, lines and sha.`);
    });
  }
  return errors;
}

/**
 * Copies validated tours into the galaxy. A file stop whose file is not in the graph is kept
 * with a warning and a `fallback` node (the domain whose globs claim the path, else its
 * system), so the view still has somewhere to fly.
 */
export function resolveTours(tours, galaxy, map) {
  const out = [];
  for (const t of tours) {
    const stops = t.stops.map((s) => {
      const stop = { node: s.node, title: s.title, caption: s.caption, cite: s.cite };
      if (s.edge) stop.edge = { from: s.edge.from, to: s.edge.to };
      const f = splitFileId(s.node);
      if (f && !galaxy.files[s.node]) {
        const home = (map.domains || []).find((d) => d.system === f.system && d.globs.some((g) => globToRegExp(g).test(f.path)));
        stop.fallback = home ? home.id : f.system;
        galaxy.warnings.push(`Tour "${t.id}": stop "${s.title}" points at ${s.node}, which is not in the graph; it will show ${stop.fallback} instead.`);
      }
      return stop;
    });
    out.push({ id: t.id, title: t.title, summary: t.summary, stops });
  }
  return out;
}

/** Reads every .wiki/tours/*.json, sorted by file name. Unreadable JSON is an error. */
export function loadTours(dir) {
  const tours = [];
  const errors = [];
  if (!fs.existsSync(dir)) return { tours, errors };
  for (const name of fs.readdirSync(dir).filter((n) => n.endsWith('.json')).sort()) {
    try {
      tours.push({ ...JSON.parse(fs.readFileSync(path.join(dir, name), 'utf8').replace(/^﻿/, '')), _file: name });
    } catch (err) {
      errors.push(`Tour file ${name} is not valid JSON (${err.message}).`);
    }
  }
  return { tours, errors };
}

/** Turns Graphify's "L12" into 12. */
function lineOf(location) {
  const m = /^L(\d+)/.exec(location || '');
  return m ? Number(m[1]) : null;
}

/**
 * Merges the system map with Graphify graphs.
 * @param {object} map parsed systems.json
 * @param {Record<string, object|null>} graphs graph key -> parsed graph.json (null when missing)
 */
export function buildGalaxy(map, graphs) {
  const warnings = [];
  const domains = map.domains.map((d) => ({ ...d, files: [], matchers: d.globs.map(globToRegExp), globHits: d.globs.map(() => 0) }));
  const files = {};
  const fileLinks = [];
  const graphMeta = {};

  for (const system of map.systems.filter((s) => s.kind === 'repo')) {
    const graph = graphs[system.graph];
    const own = domains.filter((d) => d.system === system.id);
    if (!graph) {
      warnings.push(`No Graphify graph for "${system.graph}"; its domains will have no files. Run npm run graph.`);
      graphMeta[system.id] = { graph: system.graph, builtAtCommit: null, files: 0 };
      continue;
    }

    // Group code nodes by file, skipping tests and config.
    const nodeFile = new Map();
    const byFile = new Map();
    for (const n of graph.nodes || []) {
      if (n.file_type !== 'code' || !n.source_file || isNoise(n.source_file)) continue;
      nodeFile.set(n.id, n.source_file);
      if (!byFile.has(n.source_file)) byFile.set(n.source_file, []);
      if (n._callable) byFile.get(n.source_file).push({ name: n.label, line: lineOf(n.source_location) });
    }

    const other = { id: `${system.id}.other`, system: system.id, name: 'Other', about: 'Files no curated domain claims yet.', files: [], matchers: [], globHits: [], generated: true };
    for (const [file, functions] of [...byFile].sort(([a], [b]) => a.localeCompare(b))) {
      let home = other;
      for (const d of own) {
        const hit = d.matchers.findIndex((re) => re.test(file));
        if (hit !== -1) { home = d; d.globHits[hit] += 1; break; }
      }
      const id = `${system.id}:${file}`;
      home.files.push(id);
      functions.sort((a, b) => (a.line ?? 0) - (b.line ?? 0));
      files[id] = { path: file, system: system.id, domain: home.id, functions };
    }
    if (other.files.length) domains.push(other);

    // File-to-file dependency links, weighted by how many symbol-level links back them.
    const weights = new Map();
    for (const l of graph.links || []) {
      if (!LINK_RELATIONS.has(l.relation)) continue;
      const a = nodeFile.get(l.source);
      const b = nodeFile.get(l.target);
      if (!a || !b || a === b) continue;
      const key = `${system.id}:${a}\u0000${system.id}:${b}`;
      weights.set(key, (weights.get(key) || 0) + 1);
    }
    for (const [key, weight] of weights) {
      const [from, to] = key.split('\u0000');
      fileLinks.push({ from, to, weight });
    }
    graphMeta[system.id] = { graph: system.graph, builtAtCommit: graph.built_at_commit || null, files: byFile.size };
  }

  for (const d of domains) {
    if (d.generated) continue;
    if (graphMeta[d.system]?.builtAtCommit === null) continue;
    d.globs.forEach((g, i) => { if (!d.globHits[i]) warnings.push(`Glob "${g}" in domain "${d.id}" matches no files.`); });
  }

  const edges = map.edges.map((e) => {
    const out = { ...e };
    if (e.fromFile) {
      const id = `${e.from}:${e.fromFile}`;
      if (files[id]) out.fromFile = id;
      else { warnings.push(`Edge ${e.from} → ${e.to}: fromFile "${e.fromFile}" is not in the graph.`); delete out.fromFile; }
    }
    return out;
  });

  return {
    schema: 'brompton-galaxy/galaxy@1',
    generatedAt: new Date().toISOString(),
    verifiedAt: map.verifiedAt || {},
    graphs: graphMeta,
    systems: map.systems,
    edges,
    domains: domains.map(({ matchers, globHits, ...d }) => d),
    files,
    fileLinks,
    warnings,
  };
}

// ---------------------------------------------------------------------------
// Staleness (read-only git)
// ---------------------------------------------------------------------------

const DEV_REFS = ['origin/dev', 'origin/development'];
// A last fetch older than this means origin/dev itself may be behind GitHub.
export const FETCH_STALE_HOURS = 24;

/** Runs a read-only git command in `dir`. Returns trimmed stdout, or null when git fails. */
function git(dir, args) {
  const r = spawnSync('git', ['-C', dir, ...args], { encoding: 'utf8', windowsHide: true });
  return r.status === 0 ? r.stdout.trim() : null;
}

function hasCommit(dir, sha) {
  return Boolean(sha) && git(dir, ['cat-file', '-e', `${sha}^{commit}`]) !== null;
}

/**
 * What the local checkout knows about its integration branch, without fetching.
 * { present, ref, sha, fetchedAt }: ref and sha are null when neither origin/dev nor
 * origin/development exists, and present is false when the checkout is missing.
 */
export function readRepoState(dir) {
  if (!fs.existsSync(path.join(dir, '.git'))) return { present: false, ref: null, sha: null, fetchedAt: null };
  let ref = null;
  let sha = null;
  for (const r of DEV_REFS) {
    sha = git(dir, ['rev-parse', '--verify', '--quiet', `${r}^{commit}`]);
    if (sha) {
      ref = r;
      break;
    }
  }
  // FETCH_HEAD is rewritten on every fetch; a worktree keeps it in the common git dir.
  const common = git(dir, ['rev-parse', '--git-common-dir']);
  const fetchHead = common ? path.resolve(dir, common, 'FETCH_HEAD') : null;
  const fetchedAt = fetchHead && fs.existsSync(fetchHead) ? fs.statSync(fetchHead).mtime.toISOString() : null;
  return { present: true, ref, sha, fetchedAt };
}

/** Commits between `from` and `to` that touched `file`, newest first. */
export function commitsTouching(dir, from, to, file) {
  const out = git(dir, ['log', '--format=%H%x09%cI%x09%s', `${from}..${to}`, '--', file]);
  if (!out) return [];
  return out.split('\n').map((line) => {
    const [sha, date, ...subject] = line.split('\t');
    return { sha: sha.slice(0, 8), date, subject: subject.join('\t') };
  });
}

/**
 * Whether one cited file changed between the cite's commit and origin/dev.
 * Returns { stale, status, commits, reason }; status is fresh, stale or unknown.
 */
export function citeStaleness(dir, state, cite) {
  const unknown = (reason) => ({ stale: false, status: 'unknown', commits: [], reason });
  if (!state.present) return unknown(`The ${cite.repo} checkout is missing, so this cite could not be checked.`);
  if (!state.sha) return unknown(`${cite.repo} has no origin/dev or origin/development branch locally.`);
  if (!hasCommit(dir, cite.sha)) return unknown(`Commit ${cite.sha} is not in the local ${cite.repo} clone.`);
  const changed = git(dir, ['diff', '--name-only', cite.sha, state.sha, '--', cite.path]);
  if (changed === null) return unknown(`git diff failed for ${cite.path}.`);
  if (!changed) return { stale: false, status: 'fresh', commits: [], reason: null };
  return { stale: true, status: 'stale', commits: commitsTouching(dir, cite.sha, state.sha, cite.path), reason: null };
}

const shortSha = (sha) => (sha ? sha.slice(0, 8) : null);
const sameCommit = (a, b) => a.startsWith(b) || b.startsWith(a);

/**
 * Adds staleness to a built galaxy, in place, and returns it.
 *  - edges[].stale and edges[].staleness: the cited file changed between cite.sha and origin/dev.
 *  - graphs[id].originDev, .stale and .behind: Graphify's built_at_commit differs from origin/dev.
 *  - files[id].changedSinceGraph: the file changed between the graph's commit and origin/dev.
 * A missing checkout leaves stale false with status "unknown" instead of failing the build.
 */
export function addStaleness(galaxy, { workspaceRoot, now = Date.now() }) {
  const states = new Map();
  const stateOf = (repo) => {
    if (!states.has(repo)) states.set(repo, readRepoState(path.join(workspaceRoot, repo)));
    return states.get(repo);
  };

  for (const system of galaxy.systems.filter((s) => s.kind === 'repo')) {
    const meta = galaxy.graphs[system.id];
    if (!meta) continue;
    const dir = path.join(workspaceRoot, system.repo);
    const state = stateOf(system.repo);
    Object.assign(meta, {
      repo: system.repo,
      checkout: state.present,
      originDev: state.sha ? { ref: state.ref, sha: shortSha(state.sha) } : null,
      fetchedAt: state.fetchedAt,
      fetchOld: false,
      stale: null,
      behind: null,
      changedFiles: 0,
    });
    if (!state.present) {
      galaxy.warnings.push(`No ${system.repo} checkout in the workspace, so its staleness was not checked.`);
      continue;
    }
    if (!state.sha) {
      galaxy.warnings.push(`${system.repo} has no origin/dev or origin/development, so its staleness was not checked.`);
      continue;
    }
    const hours = state.fetchedAt ? (now - Date.parse(state.fetchedAt)) / 36e5 : Infinity;
    if (hours > FETCH_STALE_HOURS) {
      meta.fetchOld = true;
      const when = state.fetchedAt ? `${Math.round(hours / 24)} day(s) ago` : 'never';
      galaxy.warnings.push(`${system.repo} was last fetched ${when}, so ${state.ref} may be behind GitHub. Run git fetch there before trusting these markers.`);
    }
    const built = meta.builtAtCommit;
    if (!built) continue;
    meta.stale = !sameCommit(state.sha, built);
    if (!meta.stale) continue;
    if (!hasCommit(dir, built)) {
      galaxy.warnings.push(`The ${system.id} graph was built at ${shortSha(built)}, which is not in the local ${system.repo} clone.`);
      continue;
    }
    meta.behind = Number(git(dir, ['rev-list', '--count', `${built}..${state.sha}`])) || 0;
    const changed = new Set((git(dir, ['diff', '--name-only', built, state.sha]) || '').split('\n').filter(Boolean));
    for (const f of Object.values(galaxy.files)) {
      if (f.system === system.id && changed.has(f.path)) {
        f.changedSinceGraph = true;
        meta.changedFiles += 1;
      }
    }
  }

  for (const e of galaxy.edges) {
    const c = e.cite || {};
    const state = stateOf(c.repo);
    const s = citeStaleness(path.join(workspaceRoot, c.repo), state, c);
    e.stale = s.stale;
    e.staleness = { status: s.status, originDev: shortSha(state.sha), commits: s.commits, reason: s.reason };
  }
  // Tour stops cite code the same way edges do, so they get the same marker.
  for (const t of galaxy.tours || []) {
    for (const stop of t.stops) {
      const c = stop.cite || {};
      const state = stateOf(c.repo);
      const s = citeStaleness(path.join(workspaceRoot, c.repo), state, c);
      stop.stale = s.stale;
      stop.staleness = { status: s.status, originDev: shortSha(state.sha), commits: s.commits, reason: s.reason };
    }
  }
  return galaxy;
}

function readJson(file) {
  return JSON.parse(fs.readFileSync(file, 'utf8'));
}

function main(argv) {
  const map = readJson(SYSTEMS_FILE);
  const errors = validateSystems(map);
  if (errors.length) {
    console.error(`systems.json has ${errors.length} problem(s):`);
    errors.forEach((e) => console.error(`  - ${e}`));
    return 1;
  }
  const loaded = loadTours(TOURS_DIR);
  const tourErrors = [...loaded.errors, ...validateTours(loaded.tours, map)];
  if (tourErrors.length) {
    console.error(`.wiki/tours has ${tourErrors.length} problem(s):`);
    tourErrors.forEach((e) => console.error(`  - ${e}`));
    return 1;
  }
  if (argv.includes('--check')) {
    console.log(`systems.json is valid: ${map.systems.length} systems, ${map.edges.length} edges, ${map.domains.length} domains; ${loaded.tours.length} tours.`);
    return 0;
  }
  const graphs = {};
  for (const s of map.systems.filter((x) => x.kind === 'repo')) {
    const file = path.join(GRAPHIFY_DIR, s.graph, 'graphify-out', 'graph.json');
    graphs[s.graph] = fs.existsSync(file) ? readJson(file) : null;
  }
  const built = buildGalaxy(map, graphs);
  built.tours = resolveTours(loaded.tours, built, map);
  const galaxy = addStaleness(built, { workspaceRoot: ROOT });
  // The dashboard builds vscode://file links from this. galaxy.json stays local under .scratch/.
  galaxy.workspaceRoot = ROOT;
  fs.mkdirSync(path.dirname(OUT_FILE), { recursive: true });
  fs.writeFileSync(OUT_FILE, `${JSON.stringify(galaxy)}\n`);

  console.log(`Wrote ${path.relative(ROOT, OUT_FILE)}`);
  for (const [id, g] of Object.entries(galaxy.graphs)) {
    const other = galaxy.domains.find((d) => d.id === `${id}.other`)?.files.length || 0;
    const dev = g.originDev ? `${g.originDev.ref} @ ${g.originDev.sha}` : 'no origin/dev';
    const stale = g.stale ? `, STALE (${g.behind ?? '?'} commits, ${g.changedFiles} files changed)` : '';
    console.log(`  ${id}: ${g.files} files from graph @ ${g.builtAtCommit ? g.builtAtCommit.slice(0, 8) : 'missing'} vs ${dev}${stale}, ${other} in Other`);
  }
  const staleEdges = galaxy.edges.filter((e) => e.stale).length;
  const unchecked = galaxy.edges.filter((e) => e.staleness?.status === 'unknown').length;
  console.log(`  ${galaxy.fileLinks.length} file links, ${galaxy.edges.length} system edges (${staleEdges} stale, ${unchecked} not checked)`);
  const stops = galaxy.tours.flatMap((t) => t.stops);
  console.log(`  ${galaxy.tours.length} tours, ${stops.length} stops (${stops.filter((s) => s.stale).length} stale cites)`);
  if (galaxy.warnings.length) {
    console.log(`  ${galaxy.warnings.length} warning(s):`);
    galaxy.warnings.forEach((w) => console.log(`    - ${w}`));
  }
  return 0;
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  process.exitCode = main(process.argv.slice(2));
}
