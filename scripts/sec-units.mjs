#!/usr/bin/env node
// Scan-time facts for the Security view's "Fix details" dialog.
//
//   node scripts/sec-units.mjs <repo>            print a summary of each fix unit and batch
//   node scripts/sec-units.mjs <repo> --write    also merge the facts into .scratch/work/_security/<repo>.json
//
// /security-scan runs this after it writes the index (Step 3b). For every fix unit it records how the
// vulnerable package reaches the repo (the lockfile chain up to a package.json entry), where that code
// runs (app runtime, build, dev tooling, test, CI, infrastructure), the source files that import the
// owning package, the fix mechanism, a story-point baseline, and a templated Jira draft. Units that one
// change closes together become a batch. The agent may then add its own fix paragraph, effort and Jira
// draft under `agent`; this script keeps them on a re-run of the same scan.
//
// Read-only toward product repos: it reads lockfiles, package.json and source text. It never runs a
// package manager or git, and it writes only the workspace index.

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { locateRepo, REPOS } from '../dashboard/security-baseline.mjs';

const WORKSPACE = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

// ---------------------------------------------------------------------------------------------
// Versions and ranges (just enough semver for lockfile ranges; unknown syntax returns null)

export function parseVersion(v) {
  const m = String(v || '').trim().replace(/^v/, '').match(/^(\d+)(?:\.(\d+|x|\*))?(?:\.(\d+|x|\*))?/);
  if (!m) return null;
  const n = (s) => (s === undefined || s === 'x' || s === '*' ? null : Number(s));
  return [Number(m[1]), n(m[2]), n(m[3])];
}

export function compareVersions(a, b) {
  const pa = parseVersion(a) || [0, 0, 0];
  const pb = parseVersion(b) || [0, 0, 0];
  for (let i = 0; i < 3; i += 1) {
    const d = (pa[i] ?? 0) - (pb[i] ?? 0);
    if (d) return d < 0 ? -1 : 1;
  }
  return 0;
}

function comparatorOk(version, comp) {
  const m = comp.match(/^(\^|~|>=|<=|>|<|=)?\s*(.+)$/);
  if (!m) return null;
  const [, op = '', raw] = m;
  if (raw === '*' || raw === 'x' || raw === 'latest') return true;
  const p = parseVersion(raw);
  if (!p) return null;
  const v = parseVersion(version);
  if (!v) return null;
  const [maj, min, pat] = p;
  const lower = [maj, min ?? 0, pat ?? 0].join('.');
  const cmp = compareVersions(version, lower);
  if (op === '^') {
    if (cmp < 0) return false;
    if (maj > 0 || min === null) return v[0] === maj;
    if (min > 0 || pat === null) return v[0] === 0 && v[1] === min;
    return v[0] === 0 && v[1] === 0 && v[2] === pat;
  }
  if (op === '~') return cmp >= 0 && v[0] === maj && (min === null || v[1] === min);
  if (op === '>=') return cmp >= 0;
  if (op === '>') return cmp > 0;
  if (op === '<=') return cmp <= 0;
  if (op === '<') return cmp < 0;
  if (min === null) return v[0] === maj;
  if (pat === null) return v[0] === maj && v[1] === min;
  return cmp === 0;
}

/** true / false, or null when the range uses syntax this helper does not read (git urls, tags, hyphens). */
export function satisfies(version, range) {
  const text = String(range || '').trim();
  if (!text || /^(npm:|git|https?:|file:|link:|workspace:)/.test(text) || / - /.test(text)) return null;
  let unknown = false;
  for (const alt of text.split('||')) {
    const comps = alt.trim().split(/\s+/).filter(Boolean);
    const results = comps.map((c) => comparatorOk(version, c));
    if (results.includes(null)) unknown = true;
    else if (results.every(Boolean)) return true;
  }
  return unknown ? null : false;
}

// ---------------------------------------------------------------------------------------------
// Lockfiles -> a dependency graph: { parents: name -> Set(name), ranges: name -> [{ range, version }] }

function addParent(graph, child, parent, range) {
  if (!graph.parents.has(child)) graph.parents.set(child, new Set());
  graph.parents.get(child).add(parent);
  if (!graph.dependents.has(child)) graph.dependents.set(child, []);
  graph.dependents.get(child).push({ parent, range });
}

function nameFromSpec(spec) {
  const s = spec.trim().replace(/^"|"$/g, '');
  const at = s.indexOf('@', 1);
  return at > 0 ? s.slice(0, at) : s;
}

export function parseYarnLock(text) {
  const graph = { parents: new Map(), dependents: new Map(), versions: new Map() };
  for (const block of String(text).replace(/\r/g, '').split(/\n\n+/)) {
    const lines = block.split('\n');
    const head = lines.find((l) => /^\S.*:$/.test(l) && !l.startsWith('#'));
    if (!head) continue;
    const specs = head.slice(0, -1).split(/,\s*/);
    const name = nameFromSpec(specs[0]);
    const version = (lines.find((l) => /^ {2}version /.test(l)) || '').replace(/^ {2}version\s+"?([^"]+)"?$/, '$1');
    if (!graph.versions.has(name)) graph.versions.set(name, new Set());
    if (version) graph.versions.get(name).add(version);
    let inDeps = false;
    for (const l of lines) {
      if (/^ {2}(dependencies|optionalDependencies):/.test(l)) {
        inDeps = true;
        continue;
      }
      if (/^ {2}\S/.test(l)) inDeps = false;
      if (!inDeps) continue;
      const m = l.match(/^ {4}"?(@?[^\s"]+?)"?\s+"?([^"]*)"?$/);
      if (m) addParent(graph, m[1], name, m[2]);
    }
  }
  return graph;
}

export function parsePackageLock(json) {
  const graph = { parents: new Map(), dependents: new Map(), versions: new Map() };
  const packages = json?.packages || {};
  for (const [key, entry] of Object.entries(packages)) {
    if (!key) continue;
    const name = key.slice(key.lastIndexOf('node_modules/') + 'node_modules/'.length);
    if (!graph.versions.has(name)) graph.versions.set(name, new Set());
    if (entry.version) graph.versions.get(name).add(entry.version);
    for (const field of ['dependencies', 'optionalDependencies']) {
      for (const [dep, range] of Object.entries(entry[field] || {})) addParent(graph, dep, name, range);
    }
  }
  return graph;
}

export function directDeps(pkg = {}) {
  const out = new Map();
  for (const [section, label] of [
    ['devDependencies', 'devDependencies'],
    ['optionalDependencies', 'optionalDependencies'],
    ['dependencies', 'dependencies'],
  ]) {
    for (const name of Object.keys(pkg[section] || {})) out.set(name, label);
  }
  return out;
}

/** Top-level package.json entries that pull `name` in, each with one shortest chain (owner first). */
export function ownersOf(name, graph, direct, limit = 8) {
  if (direct.has(name)) return [{ owner: name, section: direct.get(name), chain: [name] }];
  const prev = new Map([[name, null]]);
  const queue = [name];
  const owners = [];
  while (queue.length && owners.length < limit) {
    const cur = queue.shift();
    for (const parent of graph.parents.get(cur) || []) {
      if (prev.has(parent)) continue;
      prev.set(parent, cur);
      if (direct.has(parent)) {
        const chain = [parent];
        for (let at = cur; at; at = prev.get(at)) chain.push(at);
        owners.push({ owner: parent, section: direct.get(parent), chain });
        if (owners.length >= limit) break;
      } else queue.push(parent);
    }
  }
  return owners;
}

// ---------------------------------------------------------------------------------------------
// Where the code runs

const TEST_OWNER = /^(jest|jest-.+|@jest\/.+|vue-jest|@vue\/vue2-jest|@vue\/test-utils|ts-jest|babel-jest|@testing-library\/.+|@playwright\/test|playwright|cypress|jsdom|@faker-js\/faker|vitest|mocha|chai|sinon|nock|msw)$/;
const CI_OWNER = /^(@lhci\/cli|lighthouse|semantic-release|@semantic-release\/.+)$/;
const DEV_TOOL = /^(launch-editor|concurrently|nodemon|webpack-dev-server|webpack-dev-middleware|webpack-hot-middleware|eslint|eslint-.+|@typescript-eslint\/.+|prettier|stylelint|husky|lint-staged|@commitlint\/.+|serverless-offline|@vue\/cli-service)$/;
const BUILD_NODE = /^(webpack|@nuxt\/webpack|@nuxt\/builder|@nuxt\/babel-preset-app|node-libs-browser|crypto-browserify|cacache|terser-webpack-plugin|babel-loader|@babel\/core|postcss|postcss-loader|css-loader|sass|sass-loader|vite|rollup|esbuild|svgo|sharp|@nuxt\/image|html-minifier|html-webpack-plugin|browserslist)$/;

export const RUNS_IN = {
  runtime: 'App runtime',
  build: 'Build toolchain',
  'dev-tooling': 'Local dev tooling',
  test: 'Tests only',
  ci: 'CI only',
  infrastructure: 'Infrastructure / deploy',
};

export function classifyChain({ owner, section, chain }) {
  if (TEST_OWNER.test(owner)) return { runsIn: 'test' };
  if (CI_OWNER.test(owner)) return { runsIn: 'ci' };
  const inner = chain.slice(0, -1);
  if (inner.some((n) => BUILD_NODE.test(n)) || BUILD_NODE.test(owner)) {
    const shim = chain.includes('node-libs-browser') || chain.includes('crypto-browserify');
    return {
      runsIn: 'build',
      note: shim
        ? 'Reaches the project through the webpack browser shims for Node core modules, so it is bundled into browser JavaScript only where app code imports a Node core module such as crypto. Not proven either way by this check.'
        : null,
    };
  }
  if (DEV_TOOL.test(owner) || inner.some((n) => DEV_TOOL.test(n))) return { runsIn: 'dev-tooling' };
  if (section === 'devDependencies') return { runsIn: 'dev-tooling' };
  return { runsIn: 'runtime' };
}

const RUNS_IN_ORDER = ['runtime', 'infrastructure', 'build', 'ci', 'dev-tooling', 'test'];

export function widestRunsIn(list) {
  for (const r of RUNS_IN_ORDER) if (list.includes(r)) return r;
  return list[0] || 'runtime';
}

export function classifyFile(relPath = '') {
  const p = relPath.replace(/\\/g, '/');
  if (/(^|\/)(Dockerfile|[^/]*\.Dockerfile|docker-compose[^/]*\.ya?ml)$/i.test(p) || /\.tf$/.test(p) || /(^|\/)template\.ya?ml$/.test(p)) return 'infrastructure';
  if (/^\.github\/workflows\//.test(p)) return 'ci';
  if (/(\.(spec|test)\.[jt]sx?$|(^|\/)(__tests__|tests?|e2e)\/)/.test(p)) return 'test';
  return 'runtime';
}

// ---------------------------------------------------------------------------------------------
// Source files that import a package

const SKIP_DIRS = new Set(['node_modules', '.git', '.nuxt', '.output', 'dist', 'build', 'coverage', '.sec-baseline', '.aws-sam', '.serverless', '.cache']);
const SOURCE_EXT = /\.(m?[jt]sx?|cjs|vue)$/;

export function listSourceFiles(dir, root = dir, out = []) {
  let entries = [];
  try {
    entries = fs.readdirSync(dir, { withFileTypes: true });
  } catch {
    return out;
  }
  for (const e of entries) {
    if (e.isDirectory()) {
      if (!SKIP_DIRS.has(e.name) && !e.name.startsWith('.')) listSourceFiles(path.join(dir, e.name), root, out);
    } else if (SOURCE_EXT.test(e.name)) {
      const rel = path.relative(root, path.join(dir, e.name)).split(path.sep).join('/');
      if (classifyFile(rel) !== 'test') out.push(rel);
    }
  }
  return out;
}

function escapeRe(s) {
  return s.replace(/[.*+?^${}()|[\]\\/]/g, '\\$&');
}

export function importersOf(owners, files, readFile) {
  if (!owners.length) return {};
  const res = owners.map((o) => [o, new RegExp(`(?:from\\s+|require\\(\\s*|import\\(\\s*|import\\s+)['"]${escapeRe(o)}(?:/[^'"]*)?['"]`)]);
  const out = Object.fromEntries(owners.map((o) => [o, []]));
  for (const f of files) {
    const text = readFile(f);
    if (!text) continue;
    for (const [o, re] of res) if (re.test(text)) out[o].push(f);
  }
  return out;
}

// ---------------------------------------------------------------------------------------------
// Fix mechanism, effort, batches

export function targetVersion(unit, findings) {
  const fromTitle = String(unit.title || '').match(/\bto\s+v?(\d+\.\d+\.\d+)/);
  if (fromTitle) return fromTitle[1];
  let best = null;
  for (const f of findings) {
    const fixed = (f.fixed || []).filter((v) => parseVersion(v));
    if (!fixed.length) continue;
    const cur = parseVersion(f.version);
    const same = fixed.filter((v) => cur && parseVersion(v)[0] === cur[0]).sort(compareVersions);
    const pick = same[0] || fixed.sort(compareVersions)[0];
    if (!best || compareVersions(pick, best) > 0) best = pick;
  }
  return best;
}

/**
 * refresh: the fixed version already fits every range that resolves to the vulnerable one, so a lockfile
 *          refresh of that one package closes it. pin: a resolutions/overrides entry on the same major.
 * major:   the fix needs a new major of the package. direct-*: the package is in package.json itself.
 * replace: no fixed version exists.
 */
export function fixMechanism({ name, current, target, direct, graph }) {
  if (!target) return 'replace';
  const curMajor = parseVersion(current)?.[0];
  const sameMajor = curMajor !== undefined && parseVersion(target)?.[0] === curMajor;
  if (direct) return sameMajor ? 'direct-minor' : 'direct-major';
  if (!sameMajor) return 'major';
  const ranges = (graph.dependents.get(name) || []).map((d) => d.range).filter((r) => current && satisfies(current, r) === true);
  if (ranges.length && ranges.every((r) => satisfies(target, r) === true)) return 'refresh';
  return 'pin';
}

export const MECHANISM_TEXT = {
  refresh: 'Refresh the lockfile entry: every range that resolves to the vulnerable version already allows the fixed one.',
  pin: 'Pin the fixed version with a package-manager override (yarn `resolutions`, npm `overrides`), because a parent range still holds the old version.',
  major: 'Needs a new major version of the package. A pin may break its parent, so upgrading the owning package is usually the safer route.',
  'direct-minor': 'Bump the version in package.json within the same major.',
  'direct-major': 'Bump the version in package.json to a new major, then read its changelog for breaking changes.',
  replace: 'No fixed version exists. Replace or remove the package, or accept the risk with a written reason.',
  code: 'Change the flagged code, then confirm the rule no longer matches.',
  config: 'Change the flagged configuration, then confirm the rule no longer matches.',
  secret: 'Remove the secret from the file and history, rotate it with its owner, and load it from the environment or a secret store.',
  runtime: 'Move the deployed runtime to a supported version and confirm the build and deploy pipelines use it.',
};

const BASE_SP = {
  refresh: [0.5, 1],
  pin: [1, 1.5],
  'direct-minor': [1, 1.5],
  major: [2, 3],
  'direct-major': [2, 3],
  replace: [2, 3],
  code: [1, 1],
  config: [1, 1],
  secret: [2, 2],
  runtime: [3, 3],
};

export function effortBaseline(mechanism, runsIn) {
  const [low, high] = BASE_SP[mechanism] || [1, 1];
  const exposed = runsIn === 'runtime' || runsIn === 'infrastructure';
  const sp = exposed ? high : low;
  const why = exposed
    ? `${sp} SP: ${mechanism} on code that runs in ${RUNS_IN[runsIn].toLowerCase()}, so it needs a build plus a storefront or service smoke test.`
    : `${sp} SP: ${mechanism} on ${RUNS_IN[runsIn]?.toLowerCase() || runsIn} code, so a build and the unit tests are enough to prove it.`;
  return { sp, reason: why };
}

export function roundHalf(n) {
  return Math.round(n * 2) / 2;
}

/** The package nearest to the vulnerable ones that every member's chains pass through, or null. */
export function sharedParent(members) {
  const sets = members.map((m) => {
    const f = m.assessment.facts;
    return new Set(f.owners.flatMap((o) => o.chain).filter((n) => n !== f.package));
  });
  const common = [...sets[0]].filter((n) => sets.every((s) => s.has(n)));
  if (!common.length) return null;
  const firstChain = members[0].assessment.facts.owners[0].chain;
  for (let i = firstChain.length - 1; i >= 0; i -= 1) if (common.includes(firstChain[i])) return firstChain[i];
  return common[0];
}

/** Dependency units sharing a lockfile, the same owner set, and a non-major mechanism become one batch. */
export function buildBatches(units) {
  const groups = new Map();
  for (const u of units) {
    const f = u.assessment?.facts;
    if (!f || u.assessment.kind !== 'dependency') continue;
    if (!['refresh', 'pin'].includes(f.mechanism) || !f.owners.length) continue;
    const key = `${f.lockfile}|${f.owners.map((o) => o.owner).sort().join(',')}`;
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key).push(u);
  }
  const batches = [];
  for (const [key, members] of groups) {
    if (members.length < 2) continue;
    const owners = members[0].assessment.facts.owners.map((o) => o.owner);
    const via = sharedParent(members);
    const sps = members.map((m) => m.assessment.baseline.effort.sp);
    const alone = sps.reduce((a, b) => a + b, 0);
    const sp = Math.min(alone, roundHalf(Math.max(...sps) + 0.5 * (members.length - 1)));
    const tierRank = (t) => ['P0', 'P1', 'P2', 'P3'].indexOf(t);
    const tier = members.map((m) => m.tier).sort((a, b) => tierRank(a) - tierRank(b))[0];
    batches.push({
      key: `batch:${key.split('|')[0]}:${owners.sort().join('+')}`,
      title: `Upgrade ${members.map((m) => m.assessment.facts.package).join(', ')} under ${via || owners.slice(0, 2).join(' / ')}`,
      tier,
      unitKeys: members.map((m) => m.key),
      owners,
      via,
      lockfile: members[0].assessment.facts.lockfile,
      runsIn: widestRunsIn(members.map((m) => m.assessment.facts.runsIn)),
      effort: {
        sp,
        reason:
          sp < alone
            ? `${sp} SP: one lockfile change and one build cover all ${members.length} upgrades, instead of ${alone} SP done one by one.`
            : `${sp} SP, the same as doing them one by one, but in one lockfile change, one build and one PR.`,
      },
    });
  }
  return batches.sort((a, b) => a.tier.localeCompare(b.tier) || b.unitKeys.length - a.unitKeys.length);
}

// ---------------------------------------------------------------------------------------------
// Templated Jira draft (the agent may replace it with a humanized one under `agent.jira`)

function advisoriesOf(findings) {
  return [...new Set(findings.flatMap((f) => f.ids || []))];
}

export function jiraDraftForUnit({ repo, index, unit, findings, assessment }) {
  const f = assessment.facts;
  const shortHead = String(index.scanned?.head || '').slice(0, 8);
  const ids = advisoriesOf(findings);
  const owners = (f.owners || []).map((o) => `\`${o.owner}\` (${o.chain.join(' → ')})`);
  const summary = `[Security][${repo}] ${unit.title} (${unit.tier})`;
  const lines = [
    '## Problem',
    `The company security scan of ${repo} (run ${index.run}, ${index.scanned?.branch || 'HEAD'} @ ${shortHead}) reports ${findings.length} ${unit.tier} finding${findings.length === 1 ? '' : 's'} for this fix unit.`,
    '',
  ];
  if (ids.length) lines.push(`- **Advisories:** ${ids.slice(0, 8).join(', ')}${ids.length > 8 ? ` and ${ids.length - 8} more` : ''}`);
  if (f.package) lines.push(`- **Package:** \`${f.package}\` ${f.current || ''}${f.target ? ` → ${f.target}` : ''} in \`${f.lockfile}\``);
  if (f.path) lines.push(`- **File:** \`${f.path}\`${f.line ? ` line ${f.line}` : ''}`);
  if (owners.length) lines.push(`- **Pulled in by:** ${owners.join('; ')}`);
  lines.push(`- **Where it runs:** ${RUNS_IN[f.runsIn] || f.runsIn}${f.note ? `. ${f.note}` : ''}`);
  lines.push('', '## Proposed fix', assessment.baseline.fix, '');
  lines.push('## Acceptance criteria');
  lines.push(`- \`sec-baseline scan --only ${[...new Set(findings.flatMap((x) => x.sources || []))].join(',') || '<scanner>'} --target ${repo}\` lists ${unit.findingIds.slice(0, 3).join(', ')}${unit.findingIds.length > 3 ? ` and ${unit.findingIds.length - 3} more` : ''} as fixed.`);
  lines.push(`- The ${repo} build and unit tests pass.`);
  if (f.runsIn === 'runtime') lines.push('- A smoke test of the affected pages or endpoints shows no change in behaviour.');
  lines.push('', `**Estimate:** ${assessment.baseline.effort.reason}`);
  return { summary, description: lines.join('\n'), labels: ['security', 'sec-baseline', unit.tier] };
}

export function jiraDraftForBatch({ repo, index, batch, members }) {
  const summary = `[Security][${repo}] ${batch.title} (${batch.tier})`;
  const lines = [
    '## Problem',
    `The company security scan of ${repo} (run ${index.run}) reports vulnerable versions of ${members.length} packages that all reach the project through ${batch.owners.map((o) => `\`${o}\``).join(' and ')}. One lockfile change closes all of them.`,
    '',
    ...members.map((m) => `- \`${m.assessment.facts.package}\` ${m.assessment.facts.current} → ${m.assessment.facts.target} (${m.tier}, ${m.findingIds.length} finding${m.findingIds.length === 1 ? '' : 's'})`),
    '',
    '## Proposed fix',
    `Change \`${batch.lockfile}\` once for all ${members.length} packages: refresh the entries whose parent ranges already allow the fixed version, and pin the rest with a package-manager override. Then build and run the unit tests once.`,
    '',
    '## Acceptance criteria',
    `- \`sec-baseline scan --target ${repo}\` lists every finding of ${members.map((m) => m.key).join(', ')} as fixed.`,
    `- The ${repo} build and unit tests pass.`,
    '',
    `**Estimate:** ${batch.effort.reason}`,
  ];
  return { summary, description: lines.join('\n'), labels: ['security', 'sec-baseline', batch.tier] };
}

// ---------------------------------------------------------------------------------------------
// Assessment of one repo

function readJson(file) {
  try {
    return JSON.parse(fs.readFileSync(file, 'utf8').replace(/^﻿/, ''));
  } catch {
    return null;
  }
}

function unitKind(unit, findings) {
  const prefix = String(unit.key).split(':')[0];
  if (['dep', 'dependency'].includes(prefix)) return 'dependency';
  if (['config', 'code', 'sast', 'secret', 'runtime'].includes(prefix)) return prefix === 'sast' ? 'code' : prefix;
  return findings[0]?.category || 'code';
}

/** Loads a lockfile graph once per lockfile path. */
function lockLoader(repoPath) {
  const cache = new Map();
  return (lockRel) => {
    if (cache.has(lockRel)) return cache.get(lockRel);
    const abs = path.join(repoPath, lockRel);
    let graph = null;
    if (fs.existsSync(abs)) {
      graph = lockRel.endsWith('yarn.lock') ? parseYarnLock(fs.readFileSync(abs, 'utf8')) : parsePackageLock(readJson(abs));
    }
    const pkg = readJson(path.join(path.dirname(abs), 'package.json')) || {};
    const value = { graph, direct: directDeps(pkg), dir: path.dirname(lockRel) };
    cache.set(lockRel, value);
    return value;
  };
}

function pickLockfile(repoPath, findings) {
  const named = findings.map((f) => f.path).find((p) => p && /(yarn\.lock|package-lock\.json|npm-shrinkwrap\.json)$/.test(p));
  if (named) return named.replace(/\\/g, '/');
  for (const c of ['yarn.lock', 'package-lock.json']) if (fs.existsSync(path.join(repoPath, c))) return c;
  return null;
}

export function assessRepo({ repo, repoPath, index, report }) {
  const byId = new Map((report.findings || []).map((f) => [f.id, f]));
  const loadLock = lockLoader(repoPath);
  const sourceCache = new Map();
  const sourcesOf = (dirRel) => {
    if (!sourceCache.has(dirRel)) sourceCache.set(dirRel, listSourceFiles(path.join(repoPath, dirRel)));
    return sourceCache.get(dirRel);
  };
  const textCache = new Map();
  const readSource = (dirRel) => (rel) => {
    const key = `${dirRel}/${rel}`;
    if (!textCache.has(key)) {
      try {
        textCache.set(key, fs.readFileSync(path.join(repoPath, dirRel, rel), 'utf8'));
      } catch {
        textCache.set(key, '');
      }
    }
    return textCache.get(key);
  };

  const units = (index.units || []).map((unit) => {
    const findings = (unit.findingIds || []).map((id) => byId.get(id)).filter(Boolean);
    const kind = unitKind(unit, findings);
    const ids = advisoriesOf(findings);
    const common = {
      findings: findings.length,
      missingFindings: (unit.findingIds || []).length - findings.length,
      advisories: ids.slice(0, 12),
      exploited: findings.some((f) => f.exploited),
      levels: [...new Set(findings.map((f) => f.verification?.level).filter(Boolean))],
      scanners: [...new Set(findings.flatMap((f) => f.sources || []))],
    };
    let facts;
    if (kind === 'dependency') {
      const name = findings[0]?.package || String(unit.key).split(':')[1];
      const lockfile = pickLockfile(repoPath, findings);
      const { graph, direct, dir } = lockfile ? loadLock(lockfile) : { graph: null, direct: new Map(), dir: '.' };
      const current = [...new Set(findings.map((f) => f.version).filter(Boolean))].join(' / ') || null;
      const target = targetVersion(unit, findings);
      const owners = graph ? ownersOf(name, graph, direct) : [];
      const classified = owners.map((o) => ({ ...o, ...classifyChain(o) }));
      const scannerDev = findings.length > 0 && findings.every((f) => f.dev === true);
      let runsIn = classified.length ? widestRunsIn(classified.map((c) => c.runsIn)) : scannerDev ? 'dev-tooling' : 'runtime';
      const note = classified.find((c) => c.note)?.note || null;
      const firstCurrent = findings[0]?.version || null;
      const mechanism = graph ? fixMechanism({ name, current: firstCurrent, target, direct: direct.has(name), graph }) : target ? 'pin' : 'replace';
      const runtimeOwners = classified.filter((c) => c.runsIn === 'runtime').map((c) => c.owner);
      const importers = importersOf(runtimeOwners, sourcesOf(dir), readSource(dir));
      const prefix = dir === '.' ? '' : `${dir}/`;
      const affectedFiles = [...new Set(Object.values(importers).flat())].sort().slice(0, 40).map((f) => prefix + f);
      const scope =
        runsIn === 'runtime'
          ? affectedFiles.length
            ? 'files'
            : 'indirect'
          : runsIn === 'build'
            ? 'whole-build'
            : 'tooling';
      if (!graph) runsIn = scannerDev ? 'dev-tooling' : runsIn;
      facts = {
        package: name,
        current,
        target,
        lockfile,
        lockfileRead: Boolean(graph),
        direct: direct.has(name),
        owners: classified.map(({ owner, section, chain, runsIn: r }) => ({ owner, section, chain, runsIn: r })),
        runsIn,
        note,
        mechanism,
        scope,
        affectedFiles,
        affectedFilesTruncated: Object.values(importers).flat().length > 40,
        importersByOwner: Object.fromEntries(Object.entries(importers).map(([o, list]) => [o, list.length])),
      };
    } else {
      const f0 = findings[0] || {};
      const relPath = f0.path || String(unit.key).split(':').slice(1).join(':') || null;
      const runsIn = kind === 'runtime' ? 'infrastructure' : classifyFile(relPath || '');
      facts = {
        path: relPath,
        line: f0.line ?? null,
        rule: f0.rule || null,
        runsIn,
        note: null,
        mechanism: kind,
        scope: relPath ? 'files' : 'indirect',
        affectedFiles: relPath ? [relPath] : [],
        affectedFilesTruncated: false,
        owners: [],
      };
    }
    const effort = effortBaseline(facts.mechanism, facts.runsIn);
    const fixText =
      kind === 'dependency'
        ? `${facts.target ? `Move \`${facts.package}\` from ${facts.current} to ${facts.target}` : `Replace or remove \`${facts.package}\``}${facts.lockfile ? ` in \`${facts.lockfile}\`` : ''}. ${MECHANISM_TEXT[facts.mechanism]}`
        : MECHANISM_TEXT[facts.mechanism] || MECHANISM_TEXT.code;
    const assessment = { kind, facts: { ...facts, ...common }, baseline: { fix: fixText, effort } };
    const prior = unit.assessment?.agent;
    if (prior && prior.run === index.run) assessment.agent = prior;
    const out = { ...unit, assessment };
    out.assessment.baseline.jira = jiraDraftForUnit({ repo, index, unit, findings, assessment: out.assessment });
    return out;
  });

  const batches = buildBatches(units).map((b) => {
    const members = units.filter((u) => b.unitKeys.includes(u.key));
    const priorBatch = (index.batches || []).find((x) => x.key === b.key)?.agent;
    return {
      ...b,
      jira: jiraDraftForBatch({ repo, index, batch: b, members }),
      ...(priorBatch && priorBatch.run === index.run ? { agent: priorBatch } : {}),
    };
  });
  for (const b of batches) for (const u of units) if (b.unitKeys.includes(u.key)) u.batch = b.key;
  return { units, batches };
}

// ---------------------------------------------------------------------------------------------
// CLI

function main(argv) {
  const repo = argv.find((a) => !a.startsWith('--'));
  if (!REPOS.includes(repo)) {
    console.error(`Usage: node scripts/sec-units.mjs <${REPOS.join('|')}> [--write]`);
    return 2;
  }
  const indexPath = path.join(WORKSPACE, '.scratch', 'work', '_security', `${repo}.json`);
  const index = readJson(indexPath);
  if (!index) {
    console.error(`No index at ${path.relative(WORKSPACE, indexPath)}. Run /security-scan ${repo} first.`);
    return 1;
  }
  const repoPath = locateRepo(WORKSPACE, repo);
  if (!repoPath) {
    console.error(`${repo} is not cloned at ./${repo} or ../${repo}.`);
    return 1;
  }
  const runDir = path.resolve(repoPath, '.sec-baseline', String(index.runDir || `runs/${index.run}`));
  if (!runDir.startsWith(path.join(repoPath, '.sec-baseline') + path.sep)) {
    console.error('The index runDir points outside <repo>/.sec-baseline/.');
    return 1;
  }
  const report = readJson(path.join(runDir, 'report.json'));
  if (!report) {
    console.error(`Could not read ${path.relative(repoPath, runDir)}/report.json in ${repo}.`);
    return 1;
  }
  const { units, batches } = assessRepo({ repo, repoPath, index, report });
  for (const u of units) {
    const f = u.assessment.facts;
    const what = f.package ? `${f.package} ${f.current || '?'} -> ${f.target || 'none'} via ${f.owners.map((o) => o.owner).join(',') || '?'}` : f.path;
    console.log(`${u.tier}  ${String(u.assessment.baseline.effort.sp).padStart(3)} SP  ${f.runsIn.padEnd(14)} ${f.mechanism.padEnd(12)} ${what}${u.batch ? `  [${u.batch}]` : ''}`);
  }
  for (const b of batches) console.log(`batch ${b.tier} ${b.effort.sp} SP  ${b.unitKeys.length} units  ${b.title}`);
  const warnings = units.filter((u) => u.assessment.kind === 'dependency' && !u.assessment.facts.lockfileRead);
  if (warnings.length) console.warn(`Lockfile not read for ${warnings.map((u) => u.key).join(', ')}: their chain and mechanism are guesses.`);
  if (argv.includes('--write')) {
    const next = { ...index, units, batches, assessedAt: new Date().toISOString() };
    fs.writeFileSync(indexPath, `${JSON.stringify(next, null, 2)}\n`);
    console.log(`Wrote ${units.length} unit assessments and ${batches.length} batches to ${path.relative(WORKSPACE, indexPath)}.`);
  }
  return 0;
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  process.exitCode = main(process.argv.slice(2));
}
