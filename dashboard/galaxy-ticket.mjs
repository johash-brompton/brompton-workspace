// Galaxy ticket overlay (phase 5): where a refined ticket lands in the system map.
//
// parseTicketFootprint reads one ticket's agent-tech-spec.md section 4 ("Exact Files to Modify & Create")
// and manifest.json, and returns the files it modifies, creates and must leave unchanged, each with its repo.
// matchFootprint places those files on .scratch/galaxy/galaxy.json: existing files map to file ids, new files
// map to the domain whose globs claim them (drawn as ghost planets), and anything else is listed as unmatched.
// Both are pure. loadTicketOverlay and listOverlayTickets do the read-only file IO for the dashboard routes.
// Ticket files are only read here, never written.

import fsp from 'node:fs/promises';
import path from 'node:path';
import { agentSpecFileRecords, normalizePath, sectionBody } from '../scripts/spec-projection.mjs';
import { globToRegExp, isNoise } from '../scripts/galaxy-build.mjs';
import { loadGalaxy } from './galaxy-route.mjs';

export const TICKET_ID = /^(?:BS|SEC)-\d+$/i;
export const KINDS = ['modify', 'create', 'leaveUnchanged'];

const REPO_PREFIX = /^(brompton-[a-z]+)\/(.+)$/;
const PATH_CHARS = /^[\w@.~\[\]*-]+(?:\/[\w@.~\[\]*-]+)*\/?$/;

const stripBom = (text = '') => (String(text).charCodeAt(0) === 0xfeff ? String(text).slice(1) : String(text));

/**
 * A backticked token from section 4 as a path, folder (`composables/useGTM/`) or glob (`lang/*.js`),
 * or null for symbols, line refs and prose. Line suffixes such as `:66-71` are dropped.
 */
export function footprintToken(token) {
  const cleaned = String(token || '').trim().replace(/^\.\//, '').replace(/:\d+(?:-\d+)?$/, '');
  if (!cleaned || /[\s<>{}()'"]/.test(cleaned)) return null;
  const file = normalizePath(cleaned);
  if (file) return file;
  if (!PATH_CHARS.test(cleaned)) return null;
  if (cleaned.endsWith('/') && cleaned.length > 1) return cleaned;
  if (cleaned.includes('*') && cleaned.includes('/')) return cleaned;
  return null;
}

function tokensIn(text = '') {
  const out = [];
  for (const m of String(text).matchAll(/`([^`\n]+)`/g)) {
    const t = footprintToken(m[1]);
    if (t && !out.includes(t)) out.push(t);
  }
  return out;
}

/**
 * Paths a spec says to leave unchanged: the first paragraph or list under a `### Leave these files unchanged`
 * heading, or an inline `Leave these files unchanged: ...` line. Later paragraphs under the heading are
 * commentary (for example "Do not create X"), so they are not read as files to keep.
 */
export function leaveUnchangedTokens(agentSpec = '') {
  const found = [];
  const add = (list) => list.forEach((t) => !found.includes(t) && found.push(t));
  let state = 'out'; // out | before | in
  for (const line of sectionBody(stripBom(agentSpec), 4).split(/\r?\n/)) {
    if (/^###\s+/.test(line)) {
      state = /^###\s+Leave these files unchanged/i.test(line) ? 'before' : 'out';
      continue;
    }
    const inline = line.match(/^\s*Leave these files unchanged:(.*)$/i);
    if (inline) {
      add(tokensIn(inline[1]));
      continue;
    }
    if (state === 'out') continue;
    if (!line.trim()) {
      if (state === 'in') state = 'out';
      continue;
    }
    state = 'in';
    add(tokensIn(line));
  }
  return found;
}

/**
 * Rows of a section 4 table that names the change in an Action column (`MODIFY`, `CREATE`) instead of
 * `### Modify` / `### Create` subsections, as some older specs do.
 */
export function actionTableRecords(agentSpec = '') {
  const records = [];
  let header = null;
  for (const line of sectionBody(stripBom(agentSpec), 4).split(/\r?\n/)) {
    const trimmed = line.trim();
    if (!trimmed.startsWith('|')) {
      header = null;
      continue;
    }
    if (/^\|\s*:?-+/.test(trimmed)) continue;
    const cells = trimmed.replace(/^\|/, '').replace(/\|$/, '').split('|').map((c) => c.trim());
    if (!header) {
      const lower = cells.map((c) => c.replace(/`/g, '').toLowerCase());
      const action = lower.findIndex((c) => c === 'action');
      const file = lower.findIndex((c) => /^file( path)?$/.test(c));
      header = action >= 0 && file >= 0 ? { action, file } : { action: -1 };
      continue;
    }
    if (header.action < 0) continue;
    const verb = (cells[header.action] || '').replace(/`/g, '').trim().toUpperCase();
    const change = verb === 'MODIFY' ? 'modify' : verb === 'CREATE' ? 'create' : null;
    if (!change) continue;
    for (const t of tokensIn(cells[header.file] || '')) records.push({ path: t, change });
  }
  return records;
}

/** Splits a repo prefix off a path and decides the repo, or leaves it null with the candidates. */
export function resolveRepo(rawPath, targetRepositories = []) {
  const m = REPO_PREFIX.exec(rawPath);
  if (m) return { repo: m[1], path: m[2] };
  const targets = [...new Set((targetRepositories || []).filter(Boolean))];
  if (targets.length === 1) return { repo: targets[0], path: rawPath };
  return { repo: null, path: rawPath, candidates: targets, reason: targets.length ? 'The ticket targets more than one repository and the path names none.' : 'The manifest names no target repository.' };
}

/**
 * One ticket's planned footprint from its spec section 4 and manifest.
 * Returns { ticketId, title, workflowStage, targetRepositories, modify, create, leaveUnchanged, warnings }.
 * Each entry is { repo, path } plus { candidates, reason } when the repo could not be decided (repo: null).
 */
export function parseTicketFootprint({ ticketId, manifest = {}, spec = '' }) {
  const text = stripBom(spec);
  const targets = Array.isArray(manifest.targetRepositories) ? manifest.targetRepositories : [];
  const out = {
    ticketId: ticketId || manifest.ticketId || null,
    title: manifest.title || '',
    workflowStage: manifest.workflowStage || '',
    targetRepositories: targets,
    modify: [],
    create: [],
    leaveUnchanged: [],
    warnings: [],
  };
  if (!sectionBody(text, 4).trim()) {
    out.warnings.push('The spec has no section 4, "Exact Files to Modify & Create".');
    return out;
  }
  const seen = new Set();
  const push = (kind, rawPath) => {
    const entry = resolveRepo(rawPath, targets);
    const key = `${kind}\u0000${entry.repo || ''}\u0000${entry.path}`;
    if (seen.has(key)) return;
    seen.add(key);
    out[kind].push(entry);
  };
  const records = agentSpecFileRecords(text);
  for (const r of records.length ? records : actionTableRecords(text)) push(r.change, r.path);
  for (const t of leaveUnchangedTokens(text)) push('leaveUnchanged', t);
  if (!out.modify.length && !out.create.length) out.warnings.push('Section 4 lists no files to modify or create.');
  return out;
}

// ---------------------------------------------------------------------------
// Matching against galaxy.json
// ---------------------------------------------------------------------------

/** Lookups over galaxy.json that matching needs: repo → system, per-system file paths, domain matchers. */
export function galaxyIndex(galaxy) {
  const systemByRepo = new Map();
  for (const s of galaxy.systems || []) if (s.kind === 'repo' && s.repo) systemByRepo.set(s.repo, s.id);
  const filesBySystem = new Map();
  for (const [id, f] of Object.entries(galaxy.files || {})) {
    if (!filesBySystem.has(f.system)) filesBySystem.set(f.system, []);
    filesBySystem.get(f.system).push({ id, path: f.path, domain: f.domain });
  }
  const domains = (galaxy.domains || []).map((d) => ({ id: d.id, system: d.system, generated: Boolean(d.generated), matchers: (d.globs || []).map(globToRegExp) }));
  return { systemByRepo, filesBySystem, domains, files: galaxy.files || {} };
}

/** The curated domain whose globs claim a path first (the build's order), else the system's Other domain. */
export function domainForPath(gi, system, relPath) {
  const own = gi.domains.filter((d) => d.system === system);
  const curated = own.find((d) => !d.generated && d.matchers.some((re) => re.test(relPath)));
  if (curated) return { domain: curated.id, via: 'glob' };
  const other = own.find((d) => d.generated);
  return other ? { domain: other.id, via: 'other' } : null;
}

const uniq = (list) => [...new Set(list)];

function matchInSystem(gi, system, entry, kind) {
  const files = gi.filesBySystem.get(system) || [];
  const p = entry.path;
  const done = (fileIds, extra = {}) => ({
    fileIds,
    domains: uniq(fileIds.map((id) => gi.files[id].domain)),
    ...extra,
  });

  if (p.endsWith('/') || p.includes('*')) {
    const re = globToRegExp(p.endsWith('/') ? `${p}**` : p);
    const hits = files.filter((f) => re.test(f.path)).map((f) => f.id);
    if (hits.length) return done(hits, { match: 'glob', note: `${hits.length} file${hits.length === 1 ? '' : 's'} in the graph match this ${p.endsWith('/') ? 'folder' : 'glob'}.` });
    return { match: 'unmatched', reason: `No file in the ${system} graph matches this ${p.endsWith('/') ? 'folder' : 'glob'}.` };
  }

  const exact = `${system}:${p}`;
  if (gi.files[exact]) return done([exact], { match: 'file' });

  // A short name such as `StoreFinderMap.vue` or `helpers/index.ts`: match it when exactly one file ends with it.
  const suffix = files.filter((f) => f.path.endsWith(`/${p}`));
  if (suffix.length === 1) return done([suffix[0].id], { match: 'file', note: `Matched by name to ${suffix[0].path}.` });
  if (suffix.length > 1) {
    return { match: 'unmatched', reason: `The name matches ${suffix.length} files, so the spec needs the full path.`, candidates: suffix.map((f) => f.id).slice(0, 12) };
  }

  // Not in the graph: a new file, a test, or a file a sibling story creates first.
  const noise = isNoise(p);
  const home = domainForPath(gi, system, p);
  if (home && !(noise && home.via === 'other')) {
    const why = kind === 'create'
      ? 'New file, drawn as a ghost planet.'
      : noise
        ? 'Tests and config are not drawn as planets, so this shows as a ghost in the domain that claims it.'
        : 'Not in the graph: Graphify maps only code files, or a sibling story creates this file first. It shows as a ghost.';
    return { fileIds: [], domains: [home.domain], ghost: true, match: home.via === 'glob' ? 'domain' : 'other', note: home.via === 'other' ? `${why} No curated domain claims it, so it sits in Other.` : why };
  }
  return {
    match: 'unmatched',
    reason: noise ? 'Tests, mocks and config are left out of the galaxy, and no domain glob claims this path.' : `Not in the ${system} graph, and no domain claims it.`,
  };
}

/**
 * Places a parsed footprint on galaxy.json.
 * Every entry keeps its repo and path and gains { system, fileIds, domains, match, note|reason }.
 * `match` is file | glob | domain | other (ghost in Other) | unmatched. Nothing is dropped:
 * unmatched entries are also collected in `unmatched`, and `lit` lists the ids to highlight.
 */
export function matchFootprint(footprint, galaxy) {
  const gi = galaxyIndex(galaxy);
  const out = { ...footprint, unmatched: [], lit: { files: [], domains: [], systems: [] } };
  const lit = { files: new Set(), domains: new Set(), systems: new Set() };

  for (const kind of KINDS) {
    out[kind] = (footprint[kind] || []).map((entry) => {
      let result;
      if (!entry.repo) {
        // Only the graph can settle it: resolve when exactly one candidate repo holds this exact file.
        const holders = (entry.candidates || [])
          .map((repo) => ({ repo, system: gi.systemByRepo.get(repo) }))
          .filter((c) => c.system && gi.files[`${c.system}:${entry.path}`]);
        if (holders.length === 1) {
          result = { repo: holders[0].repo, system: holders[0].system, ...matchInSystem(gi, holders[0].system, entry, kind), note: `Repo taken from the graph: only ${holders[0].repo} has this file.` };
        } else {
          result = { system: null, match: 'unmatched', reason: entry.reason || 'The repository could not be decided.' };
        }
      } else {
        const system = gi.systemByRepo.get(entry.repo);
        result = system
          ? { system, ...matchInSystem(gi, system, entry, kind) }
          : { system: null, match: 'unmatched', reason: `${entry.repo} is not a repository in the galaxy map.` };
      }
      const placed = { kind, ...entry, fileIds: [], domains: [], ...result };
      if (placed.match === 'unmatched') out.unmatched.push(placed);
      for (const id of placed.fileIds) lit.files.add(id);
      for (const d of placed.domains) lit.domains.add(d);
      if (placed.system && placed.match !== 'unmatched') lit.systems.add(placed.system);
      return placed;
    });
  }
  out.lit = { files: [...lit.files], domains: [...lit.domains], systems: [...lit.systems] };
  return out;
}

// ---------------------------------------------------------------------------
// Read-only IO for the dashboard routes
// ---------------------------------------------------------------------------

async function readText(file) {
  try {
    return stripBom(await fsp.readFile(file, 'utf8'));
  } catch (err) {
    if (err.code === 'ENOENT') return null;
    throw err;
  }
}

/** Tickets that have an agent-tech-spec.md, for the Galaxy ticket picker. */
export async function listOverlayTickets(workDir) {
  let entries = [];
  try {
    entries = await fsp.readdir(workDir, { withFileTypes: true });
  } catch (err) {
    if (err.code === 'ENOENT') return [];
    throw err;
  }
  const tickets = [];
  for (const e of entries) {
    if (!e.isDirectory() || !TICKET_ID.test(e.name)) continue;
    const dir = path.join(workDir, e.name);
    const spec = await readText(path.join(dir, 'agent-tech-spec.md'));
    if (spec === null) continue;
    let manifest = {};
    try {
      manifest = JSON.parse((await readText(path.join(dir, 'manifest.json'))) || '{}');
    } catch {
      manifest = {};
    }
    tickets.push({
      ticketId: e.name,
      title: manifest.title || '',
      workflowStage: manifest.workflowStage || '',
      targetRepositories: Array.isArray(manifest.targetRepositories) ? manifest.targetRepositories : [],
    });
  }
  const num = (id) => Number(id.replace(/\D/g, ''));
  return tickets.sort((a, b) => num(b.ticketId) - num(a.ticketId));
}

/** { status, body } for GET /api/galaxy/ticket/:id. */
export async function loadTicketOverlay({ workDir, galaxyPath, ticketId }) {
  const id = String(ticketId || '').toUpperCase();
  if (!TICKET_ID.test(id)) return { status: 400, body: { error: `"${ticketId}" is not a ticket id like BS-1234.` } };
  const dir = path.join(workDir, id);
  const spec = await readText(path.join(dir, 'agent-tech-spec.md'));
  if (spec === null) return { status: 404, body: { error: `${id} has no agent-tech-spec.md yet. Run /technical-analysis ${id} first.` } };
  let manifest = {};
  const manifestText = await readText(path.join(dir, 'manifest.json'));
  try {
    manifest = JSON.parse(manifestText || '{}');
  } catch {
    return { status: 500, body: { error: `.scratch/work/${id}/manifest.json could not be parsed.` } };
  }
  const galaxy = await loadGalaxy(galaxyPath);
  if (galaxy.status !== 200) return galaxy;
  return { status: 200, body: matchFootprint(parseTicketFootprint({ ticketId: id, manifest, spec }), galaxy.body) };
}
