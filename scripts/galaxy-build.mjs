#!/usr/bin/env node
// Builds the dashboard Galaxy view data.
// Reads the hand-checked system map (.wiki/systems.json) and the local Graphify graphs
// (.scratch/graphify/<graph>/graphify-out/graph.json), assigns every source file to a
// curated domain by glob, and writes .scratch/galaxy/galaxy.json.
// Read-only toward product repositories: it never opens them, only Graphify's output.
//
//   node scripts/galaxy-build.mjs           build and write galaxy.json
//   node scripts/galaxy-build.mjs --check   validate systems.json only

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const SYSTEMS_FILE = path.join(ROOT, '.wiki', 'systems.json');
const GRAPHIFY_DIR = path.join(ROOT, '.scratch', 'graphify');
const OUT_FILE = path.join(ROOT, '.scratch', 'galaxy', 'galaxy.json');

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
    const c = e.cite || {};
    if (!c.repo || !c.path || !c.lines || !c.sha) errors.push(`${name}: cite needs repo, path, lines and sha.`);
  });
  return errors;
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
  if (argv.includes('--check')) {
    console.log(`systems.json is valid: ${map.systems.length} systems, ${map.edges.length} edges, ${map.domains.length} domains.`);
    return 0;
  }
  const graphs = {};
  for (const s of map.systems.filter((x) => x.kind === 'repo')) {
    const file = path.join(GRAPHIFY_DIR, s.graph, 'graphify-out', 'graph.json');
    graphs[s.graph] = fs.existsSync(file) ? readJson(file) : null;
  }
  const galaxy = buildGalaxy(map, graphs);
  fs.mkdirSync(path.dirname(OUT_FILE), { recursive: true });
  fs.writeFileSync(OUT_FILE, `${JSON.stringify(galaxy)}\n`);

  console.log(`Wrote ${path.relative(ROOT, OUT_FILE)}`);
  for (const [id, g] of Object.entries(galaxy.graphs)) {
    const other = galaxy.domains.find((d) => d.id === `${id}.other`)?.files.length || 0;
    console.log(`  ${id}: ${g.files} files from graph @ ${g.builtAtCommit ? g.builtAtCommit.slice(0, 8) : 'missing'}, ${other} in Other`);
  }
  console.log(`  ${galaxy.fileLinks.length} file links, ${galaxy.edges.length} system edges`);
  if (galaxy.warnings.length) {
    console.log(`  ${galaxy.warnings.length} warning(s):`);
    galaxy.warnings.forEach((w) => console.log(`    - ${w}`));
  }
  return 0;
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  process.exitCode = main(process.argv.slice(2));
}
