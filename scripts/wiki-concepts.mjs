#!/usr/bin/env node
// Makes the wiki's real concepts into Obsidian notes, so the graph view shows tickets and
// systems instead of 19 large pages joined by navigation links.
//
// It writes, deterministically and idempotently:
//   .wiki/systems/<Name>.md   one per system in .wiki/systems.json. The name is the GLOSSARY
//                             preferred name; names listed under _Avoid_ become aliases. A name
//                             that would clash with an existing page gets " (<kind>)" appended.
//   .wiki/tickets/<ID>.md     one per .scratch/work/<ID>/manifest.json (folders starting with _
//                             are skipped), plus a "reference" note for every ticket id a wiki page
//                             or a manifest names without a workspace folder (epics such as BS-1443),
//                             so every [[ID]] link resolves.
//   Layer 2 page frontmatter  tickets values become wikilinks ("[[BS-3800]]"); a systems list is
//                             derived from mentions of each external system's name and aliases in
//                             the page body; a decisions list links the ADRs the body cites. Every
//                             other frontmatter line and the whole page body stay byte-identical.
//
// Each generated note has three parts:
//   - frontmatter: the keys this script owns are rebuilt; keys a person adds (tags) are kept
//   - the block between GEN_START and GEN_END: rebuilt on every run
//   - "## Notes" and everything outside the block: written once, never touched again
// A note with text under "## Notes" is never deleted. A ticket note whose workspace folder
// disappeared is marked status: archived instead. A reference note nobody names any more, or a
// system note for a system removed from systems.json, is deleted only while it has no notes.
//
// Usage:
//   node scripts/wiki-concepts.mjs           write the notes and page properties
//   node scripts/wiki-concepts.mjs --check   print what would change, write nothing (always exits 0,
//                                            because auto-sync edits manifests unattended)
//   node scripts/wiki-concepts.mjs --json    machine-readable summary
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import { parseFrontmatter, CATEGORY_BY_FOLDER } from './check-wiki-frontmatter.mjs';
import { devopsState } from './daily-update-note.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
export const WORKSPACE = path.resolve(__dirname, '..');

export const GEN_START = '%% wiki-concepts start: rebuilt by npm run wiki:concepts, write under ## Notes instead %%';
const GEN_START_RE = /^%% wiki-concepts start\b.*%%\s*$/;
export const GEN_END = '%% wiki-concepts end %%';
export const NOTES_HEADING = '## Notes';
export const GENERATED_FOLDERS = ['systems', 'tickets'];
export const TICKET_ID_RE = /^[A-Z][A-Z0-9]*-[A-Z0-9][A-Z0-9-]*$/;
export const JIRA_BASE = 'https://brompton.atlassian.net/browse/';
const PRODUCT_REPOS = ['brompton-vsf', 'brompton-cornerstone', 'brompton-integrations'];

// Frontmatter keys each kind of generated note owns; any other key a person adds is kept.
const SYSTEM_KEYS = ['category', 'kind', 'repos', 'verifiedCommit', 'verifiedOn', 'status', 'aliases'];
const TICKET_KEYS = ['category', 'title', 'stage', 'status', 'jira', 'repos', 'tickets', 'providers', 'consumers', 'decisions'];
// Page keys this script owns on hand-written Layer 2 pages.
const PAGE_LINK_KEYS = ['tickets', 'systems', 'decisions'];

// ---------- small helpers ----------

export function wikilink(name) {
  return `[[${name}]]`;
}
/** "[[BS-3800]]", "[[BS-3800|x]]" or "BS-3800" -> "BS-3800". */
export function unlink(value) {
  const m = /^\[\[([^\]|#]+)(?:[#|][^\]]*)?\]\]$/.exec(String(value).trim());
  return (m ? m[1] : String(value)).trim();
}
function yamlScalar(v) {
  const s = String(v);
  if (/^[\w./:@+-]+$/.test(s)) return s;
  if (!s.includes('"') && !s.includes('\\')) return `"${s}"`;
  return `'${s.replace(/'/g, "''")}'`;
}
/** Renders ordered [key, value] pairs; undefined values are left out, arrays become block lists. */
export function frontmatterLines(entries) {
  const out = [];
  for (const [key, value] of entries) {
    if (value === undefined || value === null) continue;
    if (Array.isArray(value)) {
      if (!value.length) out.push(`${key}: []`);
      else out.push(`${key}:`, ...value.map((v) => `  - ${yamlScalar(v)}`));
    } else out.push(`${key}: ${yamlScalar(value)}`);
  }
  return out;
}
const byName = (a, b) => a.localeCompare(b, 'en');
const uniq = (list) => [...new Set(list)];
function escapeRe(s) {
  return s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}
function readJson(file) {
  return JSON.parse(fs.readFileSync(file, 'utf8').replace(/^﻿/, ''));
}
function walkMd(dir, root = dir) {
  if (!fs.existsSync(dir)) return [];
  const out = [];
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    if (e.name === '.obsidian') continue;
    const full = path.join(dir, e.name);
    if (e.isDirectory()) out.push(...walkMd(full, root));
    else if (e.isFile() && e.name.endsWith('.md')) out.push(path.relative(root, full).replace(/\\/g, '/'));
  }
  return out.sort();
}

/** Splits a frontmatter block into groups: one key line plus its list items. */
function frontmatterGroups(fmText) {
  const groups = [];
  for (const line of fmText.split('\n')) {
    const kv = /^([A-Za-z][\w-]*):/.exec(line);
    if (kv || !groups.length) groups.push({ key: kv ? kv[1] : null, lines: [line] });
    else groups[groups.length - 1].lines.push(line);
  }
  return groups;
}
const FM_RE = /^---\n([\s\S]*?)\n---(\n|$)/;

// ---------- glossary and systems ----------

/** Reads `**Term**: definition` entries and the `_Avoid_:` line under each. */
export function parseGlossary(text) {
  const lines = String(text).replace(/\r\n/g, '\n').split('\n');
  const out = [];
  for (let i = 0; i < lines.length; i++) {
    const m = /^\*\*(.+?)\*\*:\s*(.*)$/.exec(lines[i]);
    if (!m) continue;
    const definition = m[2]
      .replace(/\s*Source:.*$/, '')
      .replace(/\[([^\]]+)\]\([^)]*\)/g, '$1')
      .trim();
    const avoid = /^_Avoid_:\s*(.*)$/.exec(lines[i + 1] || '');
    out.push({
      term: m[1].replace(/`/g, '').trim(),
      definition,
      avoid: avoid ? avoid[1].replace(/\([^)]*\)/g, '').split(',').map((s) => s.trim()).filter(Boolean) : [],
    });
  }
  return out;
}

/**
 * One entry per system in systems.json: the note name, its aliases, and (for external systems
 * only) the terms that count as a mention on a wiki page. Repositories and the visitor browser
 * are left out of mention matching, because nearly every page names a repository and the page
 * already lists it under repos.
 */
export function buildSystems(systemsJson, glossary, takenNames = new Set()) {
  const systems = systemsJson.systems || [];
  const firstWords = {};
  for (const s of systems) {
    const w = s.name.split(/\s+/)[0].toLowerCase();
    firstWords[w] = (firstWords[w] || 0) + 1;
  }
  return systems.map((s) => {
    const g = glossary.find((e) => e.term.toLowerCase() === s.name.toLowerCase()) || null;
    let name = g ? g.term : s.name;
    if (takenNames.has(name.toLowerCase())) name = `${name} (${s.kind})`;
    const aliases = [...(g?.avoid || [])];
    const words = s.name.split(/\s+/);
    // The first word is a short name only for a system the GLOSSARY settles ("Randem"). Pages use
    // "Salesforce" alone for Salesforce field names on Randem records, not for Salesforce Knowledge.
    if (g && s.kind === 'external' && words.length > 1 && firstWords[words[0].toLowerCase()] === 1) aliases.push(words[0]);
    const matchTerms = s.kind === 'external' ? uniq([s.name, name, ...aliases]) : [];
    return { ...s, noteName: name, glossary: g, aliases: uniq(aliases).filter((a) => a !== name), matchTerms };
  });
}

/** Names of the external systems a page body mentions, sorted. */
export function systemsMentioned(body, systems) {
  const found = [];
  for (const s of systems) {
    if (s.matchTerms.some((t) => new RegExp(`(?<![A-Za-z0-9_])${escapeRe(t)}(?![A-Za-z0-9_])`, 'i').test(body))) found.push(s.noteName);
  }
  return found.sort(byName);
}

function citeText(c) {
  return c ? `\`${c.repo}\` \`${c.path}:${c.lines}\` @ \`${c.sha}\`` : 'no citation';
}

export function systemNote(sys, all, systemsJson, wikiNames) {
  const byId = new Map(all.map((s) => [s.id, s]));
  const edges = (systemsJson.edges || []).filter((e) => e.from === sys.id || e.to === sys.id);
  const repos = uniq([...(sys.repo ? [sys.repo] : []), ...edges.map((e) => e.cite?.repo).filter(Boolean)]).filter((r) => PRODUCT_REPOS.includes(r));
  repos.sort((a, b) => PRODUCT_REPOS.indexOf(a) - PRODUCT_REPOS.indexOf(b));
  const verifiedAt = systemsJson.verifiedAt || {};
  const fm = [
    ['category', 'system'],
    ['kind', sys.kind],
    ['repos', repos.length ? repos : ['external']],
    ['verifiedCommit', repos.filter((r) => verifiedAt[r]).map((r) => `${r}@${verifiedAt[r]}`)],
    ['verifiedOn', systemsJson.updated],
    ['status', 'current'],
    ['aliases', sys.aliases.length ? sys.aliases : undefined],
  ];

  const block = [`# ${sys.noteName}`, ''];
  block.push(sys.about || '');
  if (sys.glossary?.definition) block.push('', `Glossary: ${sys.glossary.definition}`);
  if (sys.aliases.length) block.push('', `Also called: ${sys.aliases.join(', ')}.`);
  const pageName = sys.wiki ? path.basename(sys.wiki, '.md') : null;
  if (pageName && wikiNames.has(pageName.toLowerCase())) block.push('', `Architecture page: ${wikilink(pageName)}`);

  block.push('', '## Data flows', '');
  const flowWord = { pull: 'asks for data', push: 'sends data', both: 'exchanges data', navigate: 'sends the browser', unknown: 'direction not confirmed' };
  for (const e of edges) {
    const outgoing = e.from === sys.id;
    const other = byId.get(outgoing ? e.to : e.from);
    if (!other) continue;
    const verb = outgoing ? 'Calls' : 'Called by';
    const note = e.verified === false ? ' Not yet confirmed in code (`verified: false`).' : '';
    block.push(`- ${verb} ${wikilink(other.noteName)} (${e.flow}, ${flowWord[e.flow] || e.flow}): ${e.label}. Cited at ${citeText(e.cite)}.${note}`);
  }
  if (!edges.length) block.push('- No cited flow yet.');

  const domains = (systemsJson.domains || []).filter((d) => {
    if (sys.kind === 'repo') return d.system === sys.id;
    return edges.some((e) => e.fromDomain === d.id || e.toDomain === d.id);
  });
  block.push('', '## Domains', '');
  for (const d of domains) {
    const page = d.wiki ? path.basename(d.wiki, '.md') : null;
    const link = page && wikiNames.has(page.toLowerCase()) ? ` See ${wikilink(page)}.` : '';
    block.push(`- **${d.name}** (\`${d.id}\`): ${d.about || ''}${link}`.trimEnd());
  }
  if (!domains.length) block.push('- No domain is mapped to this system yet.');
  block.push('', `Source: \`.wiki/systems.json\`, checked on ${systemsJson.updated}.`);
  return { fm, block };
}

// ---------- tickets ----------

export function readManifests(workDir) {
  const out = new Map();
  if (!fs.existsSync(workDir)) return out;
  for (const e of fs.readdirSync(workDir, { withFileTypes: true })) {
    if (!e.isDirectory() || e.name.startsWith('_') || !TICKET_ID_RE.test(e.name)) continue;
    const file = path.join(workDir, e.name, 'manifest.json');
    if (!fs.existsSync(file)) continue;
    try {
      out.set(e.name, readJson(file));
    } catch {
      /* an unreadable manifest is reported by npm test section 3, not here */
    }
  }
  return new Map([...out].sort(([a], [b]) => byName(a, b)));
}

function providersOf(m) {
  const map = new Map();
  for (const c of Array.isArray(m?.consumes) ? m.consumes : []) {
    const [id, contract] = String(c.contract || '').split('#');
    if (!TICKET_ID_RE.test(id || '')) continue;
    if (!map.has(id)) map.set(id, []);
    if (contract && !map.get(id).includes(contract)) map.get(id).push(contract);
  }
  return map;
}

/** Plans the ticket notes: current (has a folder) and reference (named but no folder). */
export function planTickets(manifests, referenced, adrTickets) {
  const consumersOf = new Map();
  const childrenOf = new Map();
  for (const [id, m] of manifests) {
    for (const [p, contracts] of providersOf(m)) {
      if (!consumersOf.has(p)) consumersOf.set(p, new Map());
      consumersOf.get(p).set(id, contracts);
    }
    if (m.parentEpicId && TICKET_ID_RE.test(m.parentEpicId)) {
      if (!childrenOf.has(m.parentEpicId)) childrenOf.set(m.parentEpicId, []);
      childrenOf.get(m.parentEpicId).push(id);
    }
  }
  const all = new Set([...manifests.keys(), ...referenced]);
  for (const m of manifests.values()) {
    if (m.parentEpicId && TICKET_ID_RE.test(m.parentEpicId)) all.add(m.parentEpicId);
    for (const d of Array.isArray(m.dependsOn) ? m.dependsOn : []) if (TICKET_ID_RE.test(d)) all.add(d);
    for (const p of providersOf(m).keys()) all.add(p);
  }
  const plans = [];
  for (const id of [...all].sort(byName)) {
    const m = manifests.get(id) || null;
    const providers = m ? providersOf(m) : new Map();
    const consumers = consumersOf.get(id) || new Map();
    const tickets = m ? uniq([m.parentEpicId, ...(Array.isArray(m.dependsOn) ? m.dependsOn : [])].filter((t) => t && t !== id && TICKET_ID_RE.test(t))) : [];
    const decisions = (adrTickets.get(id) || []).slice().sort(byName);
    plans.push({ id, manifest: m, tickets, providers, consumers, children: (childrenOf.get(id) || []).slice().sort(byName), decisions });
  }
  return plans;
}

export function ticketNote(plan) {
  const { id, manifest: m } = plan;
  const fm = [
    ['category', 'ticket'],
    ['title', m?.title || undefined],
    ['stage', m?.workflowStage || 'untracked'],
    ['status', m ? 'current' : 'reference'],
    ['jira', /^BS-\d+$/.test(id) ? `${JIRA_BASE}${id}` : undefined],
    ['repos', m && Array.isArray(m.targetRepositories) && m.targetRepositories.length ? m.targetRepositories : undefined],
    ['tickets', plan.tickets.map(wikilink)],
    ['providers', plan.providers.size ? [...plan.providers.keys()].sort(byName).map(wikilink) : undefined],
    ['consumers', plan.consumers.size ? [...plan.consumers.keys()].sort(byName).map(wikilink) : undefined],
    ['decisions', plan.decisions.length ? plan.decisions.map(wikilink) : undefined],
  ];
  const list = (ids) => ids.map(wikilink).join(', ');
  const withContracts = (map) => [...map.keys()].sort(byName).map((t) => `${wikilink(t)} (${map.get(t).join(', ') || 'contract'})`).join(', ');
  const block = [m?.title ? `# ${id}: ${m.title}` : `# ${id}`, ''];
  if (!m) {
    block.push('- **Workspace folder**: none. Wiki pages or other tickets name this ticket, but nobody has refined it in this workspace.');
  } else {
    const type = m.ticketType ? ` (${String(m.ticketType).toLowerCase()})` : '';
    block.push(`- **Stage**: \`${m.workflowStage || 'unknown'}\`${type}`);
    block.push(`- **Open PO questions**: ${m.openPoQuestionsCount ?? 0}`);
    block.push(`- **DevOps**: ${devopsState(m)}`);
  }
  if (m?.parentEpicId && TICKET_ID_RE.test(m.parentEpicId)) block.push(`- **Epic**: ${wikilink(m.parentEpicId)}`);
  const deps = (Array.isArray(m?.dependsOn) ? m.dependsOn : []).filter((d) => TICKET_ID_RE.test(d) && d !== id);
  if (deps.length) block.push(`- **Depends on**: ${list(deps)}`);
  if (plan.children.length) block.push(`- **Child tickets**: ${list(plan.children)}`);
  if (plan.providers.size) block.push(`- **Uses contracts from**: ${withContracts(plan.providers)}`);
  if (plan.consumers.size) block.push(`- **Contracts used by**: ${withContracts(plan.consumers)}`);
  if (plan.decisions.length) block.push(`- **Decisions**: ${list(plan.decisions)}`);
  if (m?.closed) block.push(`- **Closed in Jira**: on ${m.closed.on || 'an unknown date'}${m.closed.by ? ` by ${m.closed.by}` : ''}${m.closed.reason ? `. ${m.closed.reason}` : ''}`);
  if (m?.shippedTo) block.push(`- **Shipped to**: ${typeof m.shippedTo === 'string' ? m.shippedTo : JSON.stringify(m.shippedTo)}`);
  if (/^BS-\d+$/.test(id)) block.push(`- **Jira**: [${id}](${JIRA_BASE}${id})`);
  else if (m?.jiraUrl && /^https?:/.test(m.jiraUrl)) block.push(`- **Source**: <${m.jiraUrl}>`);
  if (m) block.push(`- **Workspace folder**: \`.scratch/work/${id}/\` (outside the vault, so it is written as a path; the dashboard Tickets view shows the same ticket)`);
  return { fm, block };
}

// ---------- note composition ----------

/** Body without frontmatter and without the generated block, minus the Notes heading. */
export function hasNotes(text) {
  const src = String(text).replace(/\r\n/g, '\n');
  const fm = FM_RE.exec(src);
  const lines = (fm ? src.slice(fm[0].length) : src).split('\n');
  const s = lines.findIndex((l) => GEN_START_RE.test(l));
  const e = s >= 0 ? lines.indexOf(GEN_END, s + 1) : -1;
  const rest = s >= 0 && e >= 0 ? [...lines.slice(0, s), ...lines.slice(e + 1)] : lines;
  return rest.filter((l) => l.trim() !== NOTES_HEADING).join('\n').trim() !== '';
}

/** Builds a new note, or rebuilds the owned parts of an existing one. */
export function composeNote(existing, fmEntries, ownedKeys, block) {
  const gen = [GEN_START, ...block, GEN_END];
  if (existing == null) return ['---', ...frontmatterLines(fmEntries), '---', ...gen, '', NOTES_HEADING, '', ''].join('\n');
  const src = existing.replace(/\r\n/g, '\n');
  const fm = FM_RE.exec(src);
  const kept = fm ? frontmatterGroups(fm[1]).filter((g) => !g.key || !ownedKeys.includes(g.key)).flatMap((g) => g.lines) : [];
  const lines = (fm ? src.slice(fm[0].length) : src).split('\n');
  const s = lines.findIndex((l) => GEN_START_RE.test(l));
  const e = s >= 0 ? lines.indexOf(GEN_END, s + 1) : -1;
  if (s >= 0 && e >= 0) lines.splice(s, e - s + 1, ...gen);
  else lines.unshift(...gen);
  return ['---', ...frontmatterLines(fmEntries), ...kept, '---', ...lines].join('\n');
}

/** Sets status: archived on an existing generated note and leaves the rest alone. */
export function archiveNote(existing) {
  const src = existing.replace(/\r\n/g, '\n');
  const fm = FM_RE.exec(src);
  if (!fm) return src;
  const groups = frontmatterGroups(fm[1]);
  const st = groups.find((g) => g.key === 'status');
  if (st) st.lines = ['status: archived'];
  else groups.push({ key: 'status', lines: ['status: archived'] });
  return `---\n${groups.flatMap((g) => g.lines).join('\n')}\n---${fm[2]}${src.slice(fm[0].length)}`;
}

/**
 * Rewrites the link properties of a hand-written page: tickets as wikilinks, then systems and
 * decisions right after tickets (left out when empty). Every other line stays as it was.
 */
export function rewritePageFrontmatter(text, { systems = [], decisions = [] } = {}) {
  const fm = FM_RE.exec(text);
  if (!fm) return text;
  const groups = frontmatterGroups(fm[1]).filter((g) => g.key !== 'systems' && g.key !== 'decisions');
  const ti = groups.findIndex((g) => g.key === 'tickets');
  const extra = { key: '_links', lines: frontmatterLines([['systems', systems.length ? systems.map(wikilink) : undefined], ['decisions', decisions.length ? decisions.map(wikilink) : undefined]]) };
  if (ti >= 0) {
    const parsed = parseFrontmatter(`---\n${groups[ti].lines.join('\n')}\n---\n`).data?.tickets;
    const ids = Array.isArray(parsed) ? parsed.map(unlink) : [];
    groups[ti] = { key: 'tickets', lines: frontmatterLines([['tickets', ids.map(wikilink)]]) };
    groups.splice(ti + 1, 0, extra);
  } else groups.push(extra);
  return `---\n${groups.flatMap((g) => g.lines).join('\n')}\n---${fm[2]}${text.slice(fm[0].length)}`;
}

// ---------- run ----------

export function runConcepts({ workspace = WORKSPACE, write = true } = {}) {
  const wikiDir = path.join(workspace, '.wiki');
  const workDir = path.join(workspace, '.scratch', 'work');
  const systemsJson = fs.existsSync(path.join(wikiDir, 'systems.json')) ? readJson(path.join(wikiDir, 'systems.json')) : { systems: [], edges: [], domains: [] };
  const glossaryFile = path.join(wikiDir, 'domain', 'GLOSSARY.md');
  const glossary = fs.existsSync(glossaryFile) ? parseGlossary(fs.readFileSync(glossaryFile, 'utf8')) : [];

  const allMd = walkMd(wikiDir);
  const handWritten = allMd.filter((rel) => !GENERATED_FOLDERS.includes(rel.split('/')[0]));
  const wikiNames = new Set(handWritten.map((rel) => path.basename(rel, '.md').toLowerCase()));
  const pages = handWritten.filter((rel) => rel.includes('/') && CATEGORY_BY_FOLDER[rel.split('/')[0]] && !GENERATED_FOLDERS.includes(rel.split('/')[0]));

  const systems = buildSystems(systemsJson, glossary, wikiNames);
  const manifests = readManifests(workDir);

  // Page properties, plus the ticket ids pages name and the tickets each ADR names.
  const referenced = new Set();
  const adrTickets = new Map();
  const changes = [];
  const pageTexts = new Map();
  for (const rel of pages) {
    const text = fs.readFileSync(path.join(wikiDir, rel), 'utf8');
    const { data, body } = parseFrontmatter(text);
    if (!data) continue;
    const ids = (Array.isArray(data.tickets) ? data.tickets : []).map(unlink).filter((t) => TICKET_ID_RE.test(t));
    ids.forEach((t) => referenced.add(t));
    const self = path.basename(rel, '.md');
    if (rel.startsWith('decisions/')) for (const t of ids) adrTickets.set(t, uniq([...(adrTickets.get(t) || []), self]));
    pageTexts.set(rel, { text, body, self });
  }
  const adrNames = pages.filter((r) => r.startsWith('decisions/')).map((r) => path.basename(r, '.md'));
  for (const [rel, { text, body, self }] of pageTexts) {
    const cited = uniq([...body.matchAll(/ADR-(\d{3})/g)].map((m) => adrNames.find((n) => n.startsWith(`ADR-${m[1]}`))).filter((n) => n && n !== self)).sort(byName);
    const next = rewritePageFrontmatter(text, { systems: systemsMentioned(body, systems), decisions: cited });
    if (next !== text) changes.push({ rel, kind: 'page', text: next });
  }

  // System notes.
  const wanted = new Map();
  for (const s of systems) {
    const { fm, block } = systemNote(s, systems, systemsJson, wikiNames);
    wanted.set(`systems/${s.noteName}.md`, { fm, block, owned: SYSTEM_KEYS });
  }
  // Ticket notes.
  for (const plan of planTickets(manifests, referenced, adrTickets)) {
    const { fm, block } = ticketNote(plan);
    wanted.set(`tickets/${plan.id}.md`, { fm, block, owned: TICKET_KEYS, current: !!plan.manifest });
  }

  for (const [rel, w] of wanted) {
    const file = path.join(wikiDir, rel);
    const existing = fs.existsSync(file) ? fs.readFileSync(file, 'utf8') : null;
    // A ticket whose folder went away but is still named somewhere keeps its last facts, marked archived.
    const was = existing == null ? null : parseFrontmatter(existing).data?.status;
    if (rel.startsWith('tickets/') && !w.current && (was === 'current' || was === 'archived')) {
      if (was === 'current') changes.push({ rel, kind: 'archive', text: archiveNote(existing) });
      continue;
    }
    const next = composeNote(existing, w.fm, w.owned, w.block);
    if (next !== existing) changes.push({ rel, kind: existing == null ? 'create' : 'update', text: next });
  }
  // Notes that are no longer wanted: archive ticket notes whose folder went, delete the rest unless they hold notes.
  for (const rel of allMd.filter((r) => GENERATED_FOLDERS.includes(r.split('/')[0]) && !wanted.has(r))) {
    const text = fs.readFileSync(path.join(wikiDir, rel), 'utf8');
    if (!text.split(/\r?\n/).some((l) => GEN_START_RE.test(l)) && !/^category: (system|ticket)$/m.test(text)) continue; // not ours
    const status = parseFrontmatter(text).data?.status;
    if (status === 'archived') continue;
    if ((rel.startsWith('tickets/') && status === 'current') || hasNotes(text)) changes.push({ rel, kind: 'archive', text: archiveNote(text) });
    else changes.push({ rel, kind: 'delete', text: null });
  }

  if (write) {
    for (const c of changes) {
      const file = path.join(wikiDir, c.rel);
      if (c.text == null) fs.rmSync(file, { force: true });
      else {
        fs.mkdirSync(path.dirname(file), { recursive: true });
        fs.writeFileSync(file, c.text);
      }
    }
  }
  const ticketPlans = [...wanted.entries()].filter(([r]) => r.startsWith('tickets/'));
  return {
    systems: systems.length,
    tickets: ticketPlans.length,
    ticketsWithFolder: ticketPlans.filter(([, w]) => w.current).length,
    changes: changes.map(({ rel, kind }) => ({ rel, kind })),
    written: write,
  };
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const args = process.argv.slice(2);
  const check = args.includes('--check');
  const r = runConcepts({ write: !check });
  if (args.includes('--json')) console.log(JSON.stringify(r, null, 2));
  else {
    for (const c of r.changes) console.log(`  ${check ? 'would ' : ''}${c.kind} .wiki/${c.rel}`);
    console.log(
      `${r.systems} system note(s), ${r.tickets} ticket note(s) (${r.ticketsWithFolder} with a workspace folder); ` +
        `${r.changes.length} file(s) ${check ? 'would change' : 'changed'}.`
    );
  }
}
