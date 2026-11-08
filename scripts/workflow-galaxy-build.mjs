#!/usr/bin/env node
// Builds the Workflow galaxy: the Galaxy tab's second map, which shows how this workspace's own
// workflow fits together instead of the Brompton platform.
//
// Most of it is derived from the Layer 3 files themselves, so a new skill or step appears without
// anyone redrawing the map:
//   - skills (.cursor/skills/*/SKILL.md), subagents (.cursor/agents/*.md), templates
//     (.scratch/work/_templates), always-on rules (AGENTS.md, .cursor/rules/*.mdc) and wiki pages;
//   - each skill's checklist steps (`- [ ] Step N ...`) as moons, each subagent's numbered checks;
//   - delegations (a subagent named in backticks inside a step), artifact and wiki writes (a write
//     verb in the same sentence as an artifact name), humanizer passes, Jira reads and code reads,
//     each cited to the exact line that states it.
// The thin hand-written layer, .wiki/workflow.json, adds the stage of each skill, the layout, and
// the edges no single line states (hand-offs, guardrails, what starts a run). Its cites name a
// file and a piece of text; the build finds the line, and marks the edge stale when the text is gone.
//
// The dashboard calls buildWorkflowGalaxy() on every GET /api/galaxy/workflow, so the map is
// always the working tree. Read-only: it reads files and runs `git rev-parse` for the commit.
//
//   node scripts/workflow-galaxy-build.mjs           print a summary
//   node scripts/workflow-galaxy-build.mjs --check   exit 1 on any problem (used by npm test)

import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { WORKFLOW_EDGE_KINDS, WORKFLOW_LAYERS, WORKFLOW_STEP_KINDS, WORKSPACE_REPO, tint } from '../dashboard/public/galaxy-model.js';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
export const WORKFLOW_MAP = '.wiki/workflow.json';
export const WORKFLOW_TOURS = '.wiki/tours/workflow';

const STAGE_RADIUS = 30;
const STATION_RADIUS = 22;
const STAGE_MODES = ['scout', 'ship'];
const STEP_COLOR = Object.fromEntries(WORKFLOW_STEP_KINDS.map((k) => [k.kind, k.color]));
const EDGE_KIND = Object.fromEntries(WORKFLOW_EDGE_KINDS.map((k) => [k.kind, k]));

// A write verb in the same sentence as an artifact name means the step writes it.
const WRITE_VERB = /\b(write|writes|writing|generate|generates|create|creates|update|updates|produce|produces|draft|drafts|append|appends|fill|fills|regenerate|file back|file-back|files back)\b/i;
const GATE_WORDS = /\b(gate|checkpoint|approval|confirm with|stop and)\b/i;
// A read verb at most three words before the word Jira. Case-sensitive, so jira-tech-analysis.md does not count.
const JIRA_READ = /\b([Rr]eads?|[Ff]etch(?:es)?|[Pp]ulls?)\b(?:\s+[\w-]+){0,3}\s+Jira\b(?![-.\w])/;
const CODE_READ = /origin\/dev|Repo Freshness|git fetch|git diff|graphify/i;
const WIKI_PAGES = [
  ['wiki.index', /\.wiki\/INDEX\.md|\bINDEX\.md\b/],
  ['wiki.log', /\.wiki\/LOG\.md|\bLOG\.md\b/],
  ['wiki.invariants', /\.wiki\/invariants|\binvariants\//],
  ['wiki.decisions', /\.wiki\/decisions|\bADRs?\b/],
  ['wiki.domain', /\.wiki\/domain|GLOSSARY\.md/],
  ['wiki.architecture', /\.wiki\/architecture/],
];

// ---------------------------------------------------------------------------
// Small readers
// ---------------------------------------------------------------------------

const rel = (root, p) => path.relative(root, p).replace(/\\/g, '/');
const readText = (root, p) => fs.readFileSync(path.join(root, p), 'utf8').replace(/^﻿/, '');
const exists = (root, p) => fs.existsSync(path.join(root, p));

/** `name:` and `description:` from a markdown file's front matter. */
export function frontMatter(text) {
  const m = /^---\r?\n([\s\S]*?)\r?\n---/.exec(text);
  const out = {};
  if (!m) return out;
  for (const line of m[1].split(/\r?\n/)) {
    const kv = /^([a-zA-Z]+):\s*(.*)$/.exec(line);
    if (kv) out[kv[1]] = kv[2].trim();
  }
  return out;
}

/** The tier and operating mode from a skill's Model Fit Banner. */
export function bannerOf(text) {
  const tier = /Tier (Fast|Standard|Deep)/.exec(text)?.[1] || null;
  const mode = /Operating Mode:\s*([^`|\n]+)/.exec(text)?.[1]?.trim() || null;
  return { tier, mode };
}

/**
 * A skill's checklist steps. Each step is its `- [ ] Step N` line plus the lines indented under
 * it, so sub-bullets (like the two reviewers of /senior-review Step 2) belong to the step.
 * Returns [{ key, title, text, line, lines: [{ no, text }] }]; key is `step-6b`, or `step-3-2`
 * when a second checklist repeats a number.
 */
export function parseSteps(text) {
  const lines = text.split(/\r?\n/);
  const steps = [];
  const seen = new Map();
  let cur = null;
  lines.forEach((raw, i) => {
    const m = /^(\s*)- \[[ x]\] (Step\s+(\d+[a-z]?)(?:\s*\([^)]*\))?)\s*[:—-]?\s*(.*)$/.exec(raw);
    if (m) {
      const n = m[3].toLowerCase();
      const count = (seen.get(n) || 0) + 1;
      seen.set(n, count);
      cur = { key: count > 1 ? `step-${n}-${count}` : `step-${n}`, title: m[2].trim(), text: m[4].trim(), line: i + 1, indent: m[1].length, lines: [{ no: i + 1, text: raw }] };
      steps.push(cur);
      return;
    }
    if (!cur) return;
    const indent = /^(\s*)/.exec(raw)[1].length;
    if (raw.trim() && indent > cur.indent && !/^\s*```/.test(raw)) cur.lines.push({ no: i + 1, text: raw });
    else cur = null;
  });
  return steps.map(({ indent, ...s }) => s);
}

/** A subagent's top-level numbered checks (`1. **Name**: ...`). Keys are `check-1`, `check-1-2`, ... */
export function parseChecks(text) {
  const lines = text.split(/\r?\n/);
  const out = [];
  const seen = new Map();
  let cur = null;
  lines.forEach((raw, i) => {
    const m = /^(\d+)\.\s+(.*)$/.exec(raw);
    if (m) {
      const count = (seen.get(m[1]) || 0) + 1;
      seen.set(m[1], count);
      const bold = /\*\*([^*]+)\*\*/.exec(m[2])?.[1];
      const title = (bold || m[2].split(/[.:]/)[0]).replace(/[`*]/g, '').trim().slice(0, 70);
      cur = { key: count > 1 ? `check-${m[1]}-${count}` : `check-${m[1]}`, title: `${m[1]}. ${title}`, text: m[2].trim(), line: i + 1, lines: [{ no: i + 1, text: raw }] };
      out.push(cur);
      return;
    }
    if (cur && raw.trim() && /^\s+/.test(raw)) cur.lines.push({ no: i + 1, text: raw });
    else cur = null;
  });
  return out;
}

/** `## ` headings as moons, for rules, templates and the humanizer. */
export function parseSections(text) {
  const out = [];
  let fence = false;
  text.split(/\r?\n/).forEach((raw, i) => {
    if (/^\s*```/.test(raw)) fence = !fence;
    const m = !fence && /^##\s+(.+)$/.exec(raw);
    if (m) out.push({ key: `sec-${out.length + 1}`, title: m[1].replace(/[`*]/g, '').trim().slice(0, 80), text: '', line: i + 1, lines: [{ no: i + 1, text: raw }] });
  });
  return out;
}

/** The 1-based line in `text` that contains `match`, or null. */
export function findLine(text, match) {
  if (!match) return null;
  const i = text.split(/\r?\n/).findIndex((l) => l.includes(match));
  return i === -1 ? null : i + 1;
}

/** Splits a line into sentences, so a write verb only counts next to its own artifact. */
// Commas and dashes split clauses too, so "record both SHAs, and re-read any .wiki/ citation" is not a wiki write.
const sentences = (line) => line.split(/(?<=[.;,])\s+|\s+\+\s+|\s+—\s+/);

/** The artifact file name a template produces: brief.template.md → brief.md, manifest.schema.json → manifest.json. */
export function artifactName(templateFile) {
  return templateFile.replace(/\.template\.md$/, '.md').replace(/\.schema\.json$/, '.json');
}

/**
 * Derived edges from one block of lines (a step or a check). `owner` is the domain the edges leave.
 * Returns [{ kind, to, toDomain, line, label }] with at most one edge per (kind, target).
 */
export function deriveBlockEdges(block, ctx) {
  const out = [];
  const add = (e) => {
    if (!out.some((x) => x.kind === e.kind && x.to === e.to && (x.toDomain || '') === (e.toDomain || ''))) out.push(e);
  };
  for (const { no, text } of block.lines) {
    for (const agent of ctx.agents) {
      if (agent !== ctx.self && text.includes(`\`${agent}\``)) {
        add({ kind: 'delegates', to: 'subagents', toDomain: `agent.${agent}`, line: no, label: `${block.title} delegates to ${agent}` });
      }
    }
    for (const s of sentences(text)) {
      if (WRITE_VERB.test(s)) {
        for (const [file, tpl] of ctx.artifacts) {
          const re = new RegExp(`(^|[^\\w.-])${file.replace(/[.]/g, '\\.')}\\b`);
          if (re.test(s)) {
            add({ kind: 'writes', to: 'artifacts', toDomain: ctx.override?.[file] ? `tpl.${ctx.override[file]}` : tpl, artifact: file, line: no, label: `${block.title} writes ${file}` });
          }
        }
        if (/\.wiki\b|INDEX\.md|LOG\.md|\bADRs?\b|GLOSSARY\.md/.test(s)) {
          const page = WIKI_PAGES.find(([, re]) => re.test(s));
          add({ kind: 'writes', to: 'wiki', toDomain: page ? page[0] : null, line: no, label: `${block.title} writes to ${page ? page[0].replace('wiki.', '.wiki/') : '.wiki'}` });
        }
      }
      if (/humanizer/i.test(s) && ctx.self !== 'humanizer') {
        add({ kind: 'uses', to: 'rules', toDomain: 'skill.humanizer', line: no, label: `${block.title} runs the humanizer writing pass` });
      }
      if (JIRA_READ.test(s) && !/\bnever\b/i.test(s)) add({ kind: 'reads', to: 'jira', toDomain: null, line: no, label: `${block.title} reads Jira` });
      if (CODE_READ.test(s)) add({ kind: 'reads', to: 'repos', toDomain: null, line: no, label: `${block.title} reads product code at origin/dev` });
    }
  }
  return out;
}

/** What kind of moon a step is, by what its block does. */
export function stepKind(block, edges) {
  if (edges.some((e) => e.kind === 'delegates')) return 'delegate';
  if (GATE_WORDS.test(block.title) || GATE_WORDS.test(block.text.slice(0, 120))) return 'gate';
  if (edges.some((e) => e.kind === 'writes')) return 'write';
  return 'step';
}

function git(root, args) {
  const r = spawnSync('git', ['-C', root, ...args], { encoding: 'utf8', windowsHide: true });
  return r.status === 0 ? r.stdout.trim() : null;
}

// ---------------------------------------------------------------------------
// Build
// ---------------------------------------------------------------------------

/**
 * Builds the workflow galaxy in the same shape as galaxy.json (systems, domains, files, edges,
 * tours), plus `mode: 'workflow'`. `errors` are problems --check fails on; the dashboard still
 * draws the map and lists them, so a half-finished Layer 3 edit never blanks the tab.
 */
export function buildWorkflowGalaxy({ root = ROOT, sha } = {}) {
  const errors = [];
  const warnings = [];
  const head = sha || (git(root, ['rev-parse', '--short=8', 'HEAD']) ?? 'working-tree');
  const map = JSON.parse(readText(root, WORKFLOW_MAP));
  const cite = (p, line, extra = {}) => ({ repo: WORKSPACE_REPO, path: p, lines: line ? String(line) : '', sha: head, ...extra });

  const systems = [];
  const sysColor = new Map();
  for (const s of map.stages || []) {
    // command, produces and mode are the caption under the star on the overview.
    if (s.mode && !STAGE_MODES.includes(s.mode)) errors.push(`Stage "${s.id}" has mode "${s.mode}"; use ${STAGE_MODES.join(' or ')}.`);
    for (const cmd of String(s.command || '').split(/\s+/).filter(Boolean)) {
      const skill = cmd.replace(/^\//, '');
      if (map.skillStages?.[skill] !== s.id) errors.push(`Stage "${s.id}" captions ${cmd}, but skillStages does not put that skill in this stage.`);
    }
    systems.push({
      id: s.id, name: s.name, kind: 'stage', color: s.color, radius: STAGE_RADIUS, layout: s.layout, about: s.about, order: systems.length + 1,
      ...(s.command ? { command: s.command } : {}), ...(s.produces ? { produces: s.produces } : {}), ...(s.mode ? { mode: s.mode } : {}),
    });
    sysColor.set(s.id, s.color);
  }
  for (const s of map.stations || []) {
    if (s.fence && (!s.fence.title || !s.fence.detail)) errors.push(`Station "${s.id}" has a fence without a title and detail.`);
    systems.push({ id: s.id, name: s.name, kind: s.kind || 'station', color: s.color, radius: STATION_RADIUS, layout: s.layout, about: s.about, ...(s.fence ? { fence: s.fence } : {}) });
    sysColor.set(s.id, s.color);
  }
  const lanes = [];
  for (const [i, l] of (map.lanes || []).entries()) {
    if (!l.name || !Array.isArray(l.z) || l.z.length !== 2 || !(l.z[0] < l.z[1])) errors.push(`${WORKFLOW_MAP} lane ${i + 1} needs a name and z: [top, bottom] with top < bottom.`);
    else lanes.push({ name: l.name, z: l.z });
  }
  const systemIds = new Set(systems.map((s) => s.id));
  const domains = [];
  const files = {};
  const fileLinks = [];
  const edges = [];
  const domainById = new Map();

  function addDomain(d) {
    if (domainById.has(d.id)) { errors.push(`Two parts share the id "${d.id}".`); return null; }
    if (!systemIds.has(d.system)) { errors.push(`"${d.id}" sits in unknown star "${d.system}".`); return null; }
    const dom = { files: [], color: tint(sysColor.get(d.system), 0.3), ...d };
    domains.push(dom);
    domainById.set(dom.id, dom);
    return dom;
  }

  /** Adds blocks as moons of a domain, chained step to step, and returns their ids. */
  function addMoons(dom, blocks, kindOf, sourcePath) {
    let prev = null;
    for (const b of blocks) {
      const id = `${dom.id}#${b.key}`;
      const kind = kindOf(b);
      files[id] = {
        path: sourcePath, name: b.title, text: b.text, line: b.line, system: dom.system, domain: dom.id,
        stepKind: kind, color: STEP_COLOR[kind], size: kind === 'step' || kind === 'section' ? 3 : 6, functions: [],
      };
      dom.files.push(id);
      if (prev && kind !== 'page') fileLinks.push({ from: prev, to: id, weight: 1 });
      prev = id;
    }
  }

  // ---- inventory ----
  const agentFiles = fs.existsSync(path.join(root, '.cursor/agents'))
    ? fs.readdirSync(path.join(root, '.cursor/agents')).filter((n) => n.endsWith('.md')).sort()
    : [];
  const agents = agentFiles.map((n) => ({ id: n.replace(/\.md$/, ''), path: `.cursor/agents/${n}` }));
  for (const x of map.extraAgents || []) {
    if (!exists(root, x.path)) errors.push(`Extra subagent "${x.id}" points at missing ${x.path}.`);
    else agents.push({ id: x.id, path: x.path, about: x.about });
  }
  const agentIds = agents.map((a) => a.id);

  const tplDir = '.scratch/work/_templates';
  const templates = exists(root, tplDir) ? fs.readdirSync(path.join(root, tplDir)).filter((n) => /\.(template\.md|schema\.json)$/.test(n)).sort() : [];
  const artifacts = new Map();
  for (const t of templates) {
    const base = t.replace(/\.(template\.md|schema\.json)$/, '');
    const out = artifactName(t);
    if (!artifacts.has(out)) artifacts.set(out, `tpl.${base}`);
  }

  // ---- skills ----
  const skillDirs = exists(root, '.cursor/skills')
    ? fs.readdirSync(path.join(root, '.cursor/skills')).filter((n) => exists(root, `.cursor/skills/${n}/SKILL.md`)).sort()
    : [];
  const derived = [];
  for (const name of skillDirs) {
    const p = `.cursor/skills/${name}/SKILL.md`;
    const text = readText(root, p);
    const stage = map.skillStages?.[name];
    if (!stage) { errors.push(`Skill "${name}" has no stage. Add it to skillStages in ${WORKFLOW_MAP}.`); continue; }
    const fm = frontMatter(text);
    const banner = bannerOf(text);
    const dom = addDomain({
      id: `skill.${name}`, system: stage, kind: 'skill', name: `/${name}`, slash: `/${name}`, about: fm.description || '',
      source: p, tier: banner.tier, runMode: banner.mode, lines: text.split(/\r?\n/).length,
    });
    if (!dom) continue;
    const steps = parseSteps(text);
    const blocks = steps.length ? steps : parseSections(text);
    const ctx = { agents: agentIds, artifacts, override: map.artifactOverrides?.[name], self: name };
    const blockEdges = new Map(blocks.map((b) => [b.key, steps.length ? deriveBlockEdges(b, ctx) : []]));
    addMoons(dom, blocks, (b) => (steps.length ? stepKind(b, blockEdges.get(b.key)) : 'section'), p);
    if (!steps.length && name !== 'humanizer') warnings.push(`Skill "${name}" has no "- [ ] Step" checklist, so its moons are its sections.`);
    for (const b of blocks) for (const e of blockEdges.get(b.key)) derived.push({ ...e, from: stage, fromDomain: dom.id, fromFile: `${dom.id}#${b.key}`, path: p });
  }
  for (const name of Object.keys(map.skillStages || {})) {
    if (!skillDirs.includes(name)) errors.push(`skillStages names "${name}", but .cursor/skills/${name}/SKILL.md does not exist.`);
  }

  // ---- subagents ----
  for (const a of agents) {
    const text = readText(root, a.path);
    const fm = frontMatter(text);
    const dom = addDomain({ id: `agent.${a.id}`, system: 'subagents', kind: 'agent', name: a.id, about: a.about || fm.description || '', source: a.path, lines: text.split(/\r?\n/).length, readonly: fm.readonly === 'true' });
    if (!dom) continue;
    const checks = parseChecks(text);
    const blocks = checks.length ? checks : parseSections(text);
    const ctx = { agents: agentIds, artifacts, self: a.id };
    const blockEdges = new Map(blocks.map((b) => [b.key, deriveBlockEdges(b, ctx).filter((e) => e.kind !== 'delegates')]));
    addMoons(dom, blocks, (b) => (checks.length ? stepKind(b, blockEdges.get(b.key)) : 'section'), a.path);
    for (const b of blocks) for (const e of blockEdges.get(b.key)) derived.push({ ...e, from: 'subagents', fromDomain: dom.id, fromFile: `${dom.id}#${b.key}`, path: a.path });
  }

  // ---- templates ----
  for (const t of templates) {
    const p = `${tplDir}/${t}`;
    const text = readText(root, p);
    const base = t.replace(/\.(template\.md|schema\.json)$/, '');
    const out = artifactName(t);
    const dom = addDomain({ id: `tpl.${base}`, system: 'artifacts', kind: 'template', name: out, about: `Template for .scratch/work/<TICKET-ID>/${out}.`, source: p, lines: text.split(/\r?\n/).length });
    if (dom && t.endsWith('.md')) addMoons(dom, parseSections(text), () => 'section', p);
  }

  // ---- always-on rules ----
  const ruleFiles = ['AGENTS.md', ...(exists(root, '.cursor/rules') ? fs.readdirSync(path.join(root, '.cursor/rules')).filter((n) => n.endsWith('.mdc')).sort().map((n) => `.cursor/rules/${n}`) : [])];
  for (const p of ruleFiles) {
    if (!exists(root, p)) continue;
    const text = readText(root, p);
    const lines = text.split(/\r?\n/).length;
    const name = path.basename(p);
    const budget = p.endsWith('.mdc') ? 75 : null;
    const dom = addDomain({ id: `rule.${name.replace(/\.(md|mdc)$/, '')}`, system: 'rules', kind: 'rule', name, about: p === 'AGENTS.md' ? 'The master contract every agent tool reads: persona, Karpathy rules, the 7-rung ladder, the wiki schema and the hard safety guardrails.' : frontMatter(text).description || '', source: p, lines, budget });
    if (dom) addMoons(dom, parseSections(text), () => 'section', p);
    if (budget && lines > budget) errors.push(`${p} has ${lines} lines, over the ${budget}-line cap.`);
  }

  // ---- hooks, repos, dashboard services ----
  const hookWiring = ['scripts/hooks/hooks.json', '.claude/settings.json'].map((p) => [p, exists(root, p) ? readText(root, p) : '']);
  for (const h of map.hooks || []) {
    if (!exists(root, h.path)) { errors.push(`Hook "${h.id}" points at missing ${h.path}.`); continue; }
    const file = path.basename(h.path);
    const wiredIn = hookWiring.filter(([, t]) => t.includes(file)).map(([p]) => (p.startsWith('.claude') ? 'Claude Code' : 'Cursor'));
    addDomain({ id: `hook.${h.id}`, system: 'guardrails', kind: 'hook', name: h.id, about: h.about, source: h.path, wiredIn, lines: readText(root, h.path).split(/\r?\n/).length });
  }
  for (const r of map.repos || []) addDomain({ id: `repo.${r.id}`, system: 'repos', kind: 'repo', name: r.name, about: r.about });
  for (const s of map.services || []) {
    if (!exists(root, s.path)) { errors.push(`Service "${s.id}" points at missing ${s.path}.`); continue; }
    addDomain({ id: `service.${s.id}`, system: 'dashboard', kind: 'service', name: s.name, about: s.about, source: s.path });
  }

  // ---- wiki ----
  const wikiParts = [
    ['wiki.index', 'INDEX.md', '.wiki/INDEX.md', 'Where every skill starts looking: one line per page, so the agent locates before it opens.'],
    ['wiki.log', 'LOG.md', '.wiki/LOG.md', 'Append-only history of extractions, stows, lints and workflow evolutions.'],
    ['wiki.architecture', 'architecture/', '.wiki/architecture', 'Repository maps from /extract-architecture Tier A.'],
    ['wiki.domain', 'domain/', '.wiki/domain', 'Feature slices and the glossary, from Tier B extraction and file-back.'],
    ['wiki.invariants', 'invariants/', '.wiki/invariants', 'Cross-system contracts: the traps that span repositories.'],
    ['wiki.decisions', 'decisions/', '.wiki/decisions', 'Architecture Decision Records.'],
    ['wiki.tours', 'tours/', '.wiki/tours', 'The guided tours of both galaxies.'],
    ['wiki.raw', 'raw/', '.wiki/raw', 'Layer 1: immutable source documents. Never edited after creation.'],
  ];
  for (const [id, name, p, about] of wikiParts) {
    if (!exists(root, p)) continue;
    const dir = fs.statSync(path.join(root, p)).isDirectory();
    const dom = addDomain({ id, system: 'wiki', kind: 'wiki', name, about, source: p });
    if (!dom || !dir) continue;
    const pages = fs.readdirSync(path.join(root, p)).filter((n) => /\.(md|json)$/.test(n)).sort().slice(0, 40);
    addMoons(dom, pages.map((n, i) => ({ key: `page-${i + 1}`, title: n, text: '', line: 1, page: `${p}/${n}` })), () => 'page', p);
    for (const fid of dom.files) files[fid].path = `${p}/${files[fid].name}`;
  }

  // ---- edges: derived, deduped per (from part, kind, target) ----
  const seen = new Set();
  for (const e of derived) {
    if (e.toDomain && !domainById.has(e.toDomain)) { warnings.push(`${e.label}: target ${e.toDomain} is not on the map.`); e.toDomain = null; }
    const key = `${e.fromDomain}|${e.kind}|${e.to}|${e.toDomain || ''}`;
    if (seen.has(key)) continue;
    seen.add(key);
    edges.push({
      from: e.from, to: e.to, fromDomain: e.fromDomain, ...(e.toDomain ? { toDomain: e.toDomain } : {}), fromFile: e.fromFile,
      kind: e.kind, ...(e.artifact ? { artifact: e.artifact } : {}), label: e.label, flow: EDGE_KIND[e.kind].flow, color: EDGE_KIND[e.kind].color, verified: true, derived: true,
      cite: cite(e.path, e.line), stale: false, staleness: { status: 'fresh', commits: [] },
    });
  }

  // ---- edges: hand-written, found by text ----
  const ends = (id) => (systemIds.has(id) ? { sys: id, dom: null } : domainById.has(id) ? { sys: domainById.get(id).system, dom: id } : null);
  const textCache = new Map();
  const resolveCite = (c, where) => {
    if (!c?.path || !c?.match) { errors.push(`${where}: cite needs path and match.`); return { cite: cite(c?.path || '', null), stale: true, reason: 'This cite has no path or text to find.' }; }
    if (!exists(root, c.path)) { errors.push(`${where}: cited file ${c.path} does not exist.`); return { cite: cite(c.path, null), stale: true, reason: `${c.path} no longer exists.` }; }
    if (!textCache.has(c.path)) textCache.set(c.path, readText(root, c.path));
    const line = findLine(textCache.get(c.path), c.match);
    if (!line) {
      errors.push(`${where}: "${c.match}" is no longer in ${c.path}.`);
      return { cite: cite(c.path, null, { match: c.match }), stale: true, reason: `The cited text is no longer in ${c.path}, so this line may be out of date.` };
    }
    return { cite: cite(c.path, line, { match: c.match }), stale: false };
  };
  (map.edges || []).forEach((e, i) => {
    const where = `${WORKFLOW_MAP} edge ${i + 1} (${e.from} → ${e.to})`;
    const a = ends(e.from);
    const b = ends(e.to);
    const k = EDGE_KIND[e.kind];
    if (!a) errors.push(`${where}: unknown "from".`);
    if (!b) errors.push(`${where}: unknown "to".`);
    if (!k) errors.push(`${where}: unknown kind "${e.kind}".`);
    if (!e.label) errors.push(`${where}: missing label.`);
    if (e.layer && !WORKFLOW_LAYERS.some((l) => l.id === e.layer)) errors.push(`${where}: unknown layer "${e.layer}".`);
    if (!a || !b || !k) return;
    const r = resolveCite(e.cite, where);
    edges.push({
      from: a.sys, to: b.sys, ...(a.dom ? { fromDomain: a.dom } : {}), ...(b.dom ? { toDomain: b.dom } : {}),
      kind: e.kind, label: e.label, flow: k.flow, color: k.color, verified: true, cite: r.cite, stale: r.stale,
      staleness: r.stale ? { status: 'stale', commits: [], reason: r.reason, next: `Update the cite in ${WORKFLOW_MAP}.` } : { status: 'fresh', commits: [] },
      ...(e.layer ? { layer: e.layer } : {}),
      // A short form for the overview, where a loop's label sits on the map itself.
      ...(e.short ? { short: e.short } : {}),
    });
  });

  // ---- the road: the stages in order, each stretch cited to what moves the ticket on ----
  const stageIds = (map.stages || []).map((s) => s.id);
  const road = [];
  (map.road || []).forEach((s, i) => {
    const where = `${WORKFLOW_MAP} road ${i + 1} (${s.from} → ${s.to})`;
    if (!stageIds.includes(s.from) || !stageIds.includes(s.to)) { errors.push(`${where}: both ends must be stages.`); return; }
    if (!s.label) errors.push(`${where}: missing label.`);
    const r = resolveCite(s.cite, where);
    road.push({
      from: s.from, to: s.to, label: s.label || '', cite: r.cite, stale: r.stale,
      staleness: r.stale ? { status: 'stale', commits: [], reason: r.reason, next: `Update the cite in ${WORKFLOW_MAP}.` } : { status: 'fresh', commits: [] },
    });
  });
  if (map.road) {
    stageIds.slice(1).forEach((id, i) => {
      if (!road.some((s) => s.from === stageIds[i] && s.to === id)) errors.push(`The road has no stretch from "${stageIds[i]}" to "${id}". Add one with a cite to ${WORKFLOW_MAP}.`);
    });
  }
  // A hand-off that runs along a road stretch is drawn as the road on the overview, not as its own arc.
  for (const e of edges) if (e.kind === 'handoff' && road.some((s) => s.from === e.from && s.to === e.to)) e.onRoad = true;

  // ---- coverage checks ----
  for (const a of agents) {
    if (!edges.some((e) => e.toDomain === `agent.${a.id}`)) warnings.push(`Subagent "${a.id}" is not named in any skill step, so no line leads to it.`);
  }

  // ---- tours ----
  const tours = loadWorkflowTours(root, { systemIds, domainById, files, edges, resolveCite, ends, errors });

  return {
    schema: 'brompton-galaxy/workflow@1',
    mode: 'workflow',
    generatedAt: new Date().toISOString(),
    builtAtCommit: head,
    workspaceRoot: root,
    home: map.home || [0, 0],
    homeDistance: map.homeDistance || null,
    homeTilt: map.homeTilt ?? null,
    about: map.about,
    lanes,
    road,
    systems,
    domains,
    files,
    fileLinks,
    edges,
    tours,
    graphs: {},
    errors,
    warnings,
  };
}

/**
 * Reads .wiki/tours/workflow/*.json. A stop names a star, a part (`skill.refine-story`) or a step
 * (`skill.refine-story#step-3`); an optional edge names its two ends the same way and must be an
 * edge on the map. Its cite is { path, match } like the hand-written edges.
 */
export function loadWorkflowTours(root, ctx) {
  const dir = path.join(root, WORKFLOW_TOURS);
  if (!fs.existsSync(dir)) return [];
  const out = [];
  const ids = new Set();
  for (const name of fs.readdirSync(dir).filter((n) => n.endsWith('.json')).sort()) {
    let t;
    try {
      t = JSON.parse(fs.readFileSync(path.join(dir, name), 'utf8').replace(/^﻿/, ''));
    } catch (err) {
      ctx.errors.push(`Tour file ${WORKFLOW_TOURS}/${name} is not valid JSON (${err.message}).`);
      continue;
    }
    const tn = `Workflow tour "${t.id || name}"`;
    for (const k of ['id', 'title', 'summary']) if (!t[k]) ctx.errors.push(`${tn}: missing ${k}.`);
    if (ids.has(t.id)) ctx.errors.push(`${tn}: the id is used by another tour.`);
    ids.add(t.id);
    if (!Array.isArray(t.stops) || !t.stops.length) { ctx.errors.push(`${tn}: has no stops.`); continue; }
    const stops = t.stops.map((s, i) => {
      const where = `${tn} stop ${i + 1}`;
      for (const k of ['node', 'title', 'caption']) if (!s[k]) ctx.errors.push(`${where}: missing ${k}.`);
      const known = ctx.systemIds.has(s.node) || ctx.domainById.has(s.node) || Boolean(ctx.files[s.node]);
      if (!known) ctx.errors.push(`${where}: unknown node "${s.node}".`);
      const stop = { node: s.node, title: s.title, caption: s.caption };
      if (!known) {
        const part = String(s.node).split('#')[0];
        if (ctx.domainById.has(part)) stop.fallback = part;
      }
      if (s.edge) {
        const a = ctx.ends(s.edge.from);
        const b = ctx.ends(s.edge.to);
        const hit = a && b && ctx.edges.find((e) => e.from === a.sys && e.to === b.sys && (!a.dom || e.fromDomain === a.dom) && (!b.dom || e.toDomain === b.dom) && (!s.edge.kind || e.kind === s.edge.kind));
        if (!hit) ctx.errors.push(`${where}: no edge ${s.edge.from} → ${s.edge.to} on the map.`);
        else stop.edge = { from: a.sys, to: b.sys, ...(a.dom ? { fromDomain: a.dom } : {}), ...(b.dom ? { toDomain: b.dom } : {}), ...(s.edge.kind ? { kind: s.edge.kind } : {}) };
      }
      const r = ctx.resolveCite(s.cite, where);
      stop.cite = r.cite;
      stop.stale = r.stale;
      stop.staleness = r.stale ? { status: 'stale', commits: [], reason: r.reason, next: `Update the stop in ${WORKFLOW_TOURS}/${name}.` } : { status: 'fresh', commits: [] };
      return stop;
    });
    out.push({ id: t.id, title: t.title, summary: t.summary, stops });
  }
  return out;
}

function main(argv) {
  const g = buildWorkflowGalaxy();
  const steps = Object.values(g.files).filter((f) => f.stepKind !== 'section' && f.stepKind !== 'page').length;
  const byKind = (k) => g.edges.filter((e) => e.kind === k).length;
  console.log(`Workflow galaxy @ ${g.builtAtCommit}: ${g.systems.length} stars, ${g.domains.length} parts, ${steps} steps and checks, ${g.edges.length} lines`);
  console.log(`  ${WORKFLOW_EDGE_KINDS.map((k) => `${byKind(k.kind)} ${k.kind}`).join(', ')}`);
  console.log(`  road: ${g.road.length} stretches across ${g.systems.filter((s) => s.kind === 'stage').length} stages`);
  console.log(`  ${g.tours.length} tours, ${g.tours.reduce((a, t) => a + t.stops.length, 0)} stops`);
  if (g.warnings.length) {
    console.log(`  ${g.warnings.length} warning(s):`);
    g.warnings.forEach((w) => console.log(`    - ${w}`));
  }
  if (g.errors.length) {
    console.error(`  ${g.errors.length} problem(s):`);
    g.errors.forEach((e) => console.error(`    - ${e}`));
    return argv.includes('--check') ? 1 : 0;
  }
  return 0;
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  process.exitCode = main(process.argv.slice(2));
}
