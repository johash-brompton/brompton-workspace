#!/usr/bin/env node
// DevOps ownership: reads scripts/devops-ownership.json and answers whether a
// product path is owned by DevOps (approve first), shared (tell DevOps), or
// neither. The write guard, the dashboard, and the scout skills all call this
// module, so the globs are matched in exactly one place.
//
// CLI (from the workspace root):
//   node scripts/devops-ownership.mjs check <repo> <path>...   -> JSON matches + manifest-ready summary
//   node scripts/devops-ownership.mjs areas <repo>             -> the owned and shared areas a repo contains
//   node scripts/devops-ownership.mjs status                   -> whether the map is confirmed by DevOps

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url));
export const WORKSPACE = path.resolve(HERE, '..');
export const MAP_FILE = path.join(HERE, 'devops-ownership.json');
export const PRODUCT_REPO_SEGMENT = /^brompton-(vsf|cornerstone|integrations)(?:$|[-_.])/;

export function loadOwnershipMap(file = MAP_FILE) {
  return JSON.parse(fs.readFileSync(file, 'utf8').replace(/^﻿/, ''));
}

export function isProvisional(map) {
  return !(map?.confirmedBy && map?.confirmedOn);
}

// Glob subset: `**/` is zero or more folders, `**` anything, `*` and `?` stay inside one segment.
export function globToRegExp(glob) {
  let re = '';
  const g = String(glob);
  for (let i = 0; i < g.length; i += 1) {
    const c = g[i];
    if (c === '*' && g[i + 1] === '*') {
      if (g[i + 2] === '/') {
        re += '(?:.*/)?';
        i += 2;
      } else {
        re += '.*';
        i += 1;
      }
    } else if (c === '*') re += '[^/]*';
    else if (c === '?') re += '[^/]';
    else re += c.replace(/[.+^${}()|[\]\\]/g, '\\$&');
  }
  return new RegExp(`^${re}$`, 'i');
}

function normalizeRel(relPath) {
  return String(relPath || '').replace(/\\/g, '/').replace(/^\.\//, '').replace(/^\/+/, '');
}

/** First matching rule for a repo-relative path, or null. */
export function matchPath(map, repo, relPath) {
  const rel = normalizeRel(relPath);
  if (!rel) return null;
  if (repo === 'sec-baseline') {
    const ext = (map?.external || []).find((e) => e.id === 'sec-baseline');
    return ext ? { repo, path: rel, rule: `~/${ext.homePath}**`, level: ext.level, area: ext.area } : null;
  }
  for (const rule of map?.repos?.[repo] || []) {
    if (globToRegExp(rule.glob).test(rel)) {
      const hit = { repo, path: rel, rule: rule.glob, level: rule.level, area: rule.area };
      if (rule.contentRule) hit.contentRule = rule.contentRule;
      return hit;
    }
  }
  return null;
}

/** Content rules that apply to a path even when no path rule matched (for example nuxt.config.js). */
export function contentWatchFor(map, repo, relPath) {
  const rel = normalizeRel(relPath);
  return (map?.contentWatch?.[repo] || []).filter((w) => globToRegExp(w.glob).test(rel)).map((w) => w.contentRule);
}

/**
 * Places an absolute (or workspace-relative) file path: a product repository and
 * its repo-relative path, the installed sec-baseline scanner, or null.
 */
export function locateProductPath(filePath, { home = process.env.USERPROFILE || process.env.HOME || '' } = {}) {
  const abs = path.resolve(String(filePath || '')).replace(/\\/g, '/');
  if (home) {
    const scanner = `${path.resolve(home).replace(/\\/g, '/')}/.claude/skills/sec-baseline/`;
    if (abs.toLowerCase().startsWith(scanner.toLowerCase())) {
      return { repo: 'sec-baseline', repoRoot: scanner.slice(0, -1), relPath: abs.slice(scanner.length) };
    }
  }
  const parts = abs.split('/');
  const idx = parts.findIndex((p) => PRODUCT_REPO_SEGMENT.test(p));
  if (idx < 0 || idx === parts.length - 1) return null;
  const repo = `brompton-${parts[idx].match(PRODUCT_REPO_SEGMENT)[1]}`;
  return { repo, repoRoot: parts.slice(0, idx + 1).join('/'), relPath: parts.slice(idx + 1).join('/') };
}

/** Checks planned paths and returns the matches plus the manifest `devops` block they imply (or null). */
export function checkPaths(map, repo, relPaths) {
  const paths = [...new Set((relPaths || []).map(normalizeRel).filter(Boolean))];
  const matches = [];
  const contentRules = [];
  for (const p of paths) {
    const hit = matchPath(map, repo, p);
    if (hit) matches.push(hit);
    for (const rule of contentWatchFor(map, repo, p)) contentRules.push({ repo, path: p, contentRule: rule });
  }
  return { matches, contentRules, devops: devopsBlockFor(map, matches, paths.length) };
}

/**
 * The manifest block for a set of matches. handoff is true only when every
 * planned path is owned, which is the "DevOps does this one" case (SEC-4).
 */
export function devopsBlockFor(map, matches, plannedCount = matches.length) {
  if (!matches.length) return null;
  const anyOwned = matches.some((m) => m.level === 'owned');
  const ownedCount = matches.filter((m) => m.level === 'owned').length;
  return {
    owned: anyOwned ? true : 'shared',
    handoff: anyOwned && ownedCount === plannedCount,
    paths: matches.map(({ repo, path: p, rule, level }) => ({ repo, path: p, rule, level })),
    reason: '',
    mapConfirmed: !isProvisional(map),
    askedOn: null,
    approvedBy: null,
    approvedOn: null,
  };
}

/** True when this manifest approves a write to that repo path. */
export function approvalCovers(manifest, repo, relPath) {
  const d = manifest?.devops;
  if (!d || typeof d.approvedBy !== 'string' || !d.approvedBy.trim()) return false;
  const rel = normalizeRel(relPath).toLowerCase();
  return (d.paths || []).some((p) => {
    if (p?.repo !== repo) return false;
    const listed = normalizeRel(p.path).toLowerCase();
    return listed === rel || (listed.endsWith('/') && rel.startsWith(listed));
  });
}

/**
 * Dashboard status for a manifest: 'ask' (owned, no approval), 'tell' (shared,
 * DevOps not told yet), 'approved', 'told', or null when the ticket touches nothing DevOps owns.
 */
export function devopsStatus(manifest) {
  const d = manifest?.devops;
  if (!d || !Array.isArray(d.paths) || !d.paths.length) return null;
  if (manifest.workflowStage === 'CLOSED') return null;
  const approved = typeof d.approvedBy === 'string' && d.approvedBy.trim() !== '';
  if (d.owned === true) return approved ? 'approved' : 'ask';
  if (approved) return 'approved';
  return d.askedOn ? 'told' : 'tell';
}

/**
 * The dashboard's recommended action while DevOps has not signed off an owned
 * change, or null to fall through to the normal stage action. Before triage has
 * written devops-handoff.md (or a spec), the stage action is what writes it.
 */
export function devopsAction(manifest) {
  if (devopsStatus(manifest) !== 'ask') return null;
  const id = manifest.ticketId;
  const written = Boolean(manifest.artifacts?.devopsHandoff || manifest.artifacts?.agentTechSpec);
  if (!written && ['REFINING', 'BLOCKED_ON_PO'].includes(manifest.workflowStage)) return null;
  const paths = (manifest.devops.paths || []).filter((p) => p.level === 'owned').map((p) => `${p.repo}/${p.path}`);
  return {
    slashCommand: null,
    secondaryCommand: `/teach-me ${id}`,
    model: manifest.recommendedModel || 'Tier Standard',
    label: 'Needs DevOps sign-off',
    guidance: `DevOps owns ${paths.join(', ') || 'a file this ticket changes'}. ${
      manifest.artifacts?.devopsHandoff ? 'Send them the message in devops-handoff.md' : 'Ask DevOps before anyone changes it'
    }, then record who approved in manifest.json devops.approvedBy. /implement-ticket and the write guard refuse until then.`,
  };
}

/** The product files a /security-scan fix unit changes: the lockfile for a dependency, the flagged files otherwise. */
export function secUnitPaths(unit) {
  const facts = unit?.assessment?.facts || {};
  if (unit?.assessment?.kind === 'dependency' || String(unit?.key || '').startsWith('dep:')) {
    return [facts.lockfile, facts.manifestFile].filter(Boolean);
  }
  if (Array.isArray(facts.files) && facts.files.length) return facts.files;
  const fromKey = String(unit?.key || '').match(/^[a-z]+:(.+\/.+|[^:]+\.[A-Za-z0-9]+)$/);
  return fromKey ? [fromKey[1]] : [];
}

/** Chip data for a Security view fix unit, or null when it touches nothing DevOps owns. */
export function secUnitDevops(map, repo, unit) {
  const { matches } = checkPaths(map, repo, secUnitPaths(unit));
  if (!matches.length) return null;
  return {
    level: matches.some((m) => m.level === 'owned') ? 'owned' : 'shared',
    paths: matches.map((m) => m.path),
    areas: [...new Set(matches.map((m) => m.area))],
    provisional: isProvisional(map),
  };
}

/** Schema rules for manifest.devops that JSON Schema alone cannot state. Returns a list of problems. */
export function validateDevopsBlock(devops) {
  if (devops === undefined || devops === null) return [];
  const errors = [];
  const isDate = (v) => v === null || v === undefined || /^\d{4}-\d{2}-\d{2}$/.test(String(v));
  if (devops.owned !== true && devops.owned !== 'shared') errors.push('devops.owned must be true or "shared"');
  if (typeof devops.handoff !== 'boolean') errors.push('devops.handoff must be a boolean');
  if (devops.handoff === true && devops.owned !== true) errors.push('devops.handoff needs devops.owned true');
  if (!Array.isArray(devops.paths) || devops.paths.length === 0) errors.push('devops.paths must list at least one path');
  for (const p of devops.paths || []) {
    if (!p?.repo || !p?.path || !p?.rule || !['owned', 'shared'].includes(p?.level)) {
      errors.push(`devops.paths entry ${JSON.stringify(p)} needs repo, path, rule and level owned|shared`);
    }
  }
  const levels = new Set((devops.paths || []).map((p) => p?.level));
  if (devops.owned === true && !levels.has('owned')) errors.push('devops.owned is true but no path is owned');
  if (devops.owned === 'shared' && levels.has('owned')) errors.push('devops.owned is "shared" but a path is owned');
  if (devops.handoff === true && levels.has('shared')) errors.push('devops.handoff is true but a path is only shared');
  if (typeof devops.reason !== 'string' || !devops.reason.trim()) errors.push('devops.reason must say what changes and why');
  for (const k of ['askedOn', 'approvedBy']) if (!(k in devops)) errors.push(`devops.${k} is required (null until set)`);
  if (!isDate(devops.askedOn)) errors.push('devops.askedOn must be YYYY-MM-DD or null');
  if (!isDate(devops.approvedOn)) errors.push('devops.approvedOn must be YYYY-MM-DD or null');
  if (devops.approvedOn && !(typeof devops.approvedBy === 'string' && devops.approvedBy.trim())) {
    errors.push('devops.approvedOn needs devops.approvedBy');
  }
  return errors;
}

/** The distinct owned and shared areas a repo's map lists, for the /security-scan notice gate. */
export function repoAreas(map, repo) {
  const seen = new Map();
  for (const r of map?.repos?.[repo] || []) {
    const key = `${r.level}:${r.area}`;
    if (!seen.has(key)) seen.set(key, { level: r.level, area: r.area, globs: [] });
    seen.get(key).globs.push(r.glob);
  }
  return [...seen.values()];
}

function main(argv) {
  const [cmd, repo, ...rest] = argv;
  const map = loadOwnershipMap();
  const provisional = isProvisional(map);
  if (cmd === 'status') {
    console.log(JSON.stringify({ provisional, confirmedBy: map.confirmedBy, confirmedOn: map.confirmedOn, wikiPage: map.wikiPage }, null, 2));
    return 0;
  }
  if (cmd === 'areas' && repo) {
    console.log(JSON.stringify({ repo, provisional, areas: repoAreas(map, repo) }, null, 2));
    return 0;
  }
  if (cmd === 'check' && repo && rest.length) {
    console.log(JSON.stringify({ repo, provisional, ...checkPaths(map, repo, rest) }, null, 2));
    return 0;
  }
  console.error('Usage: node scripts/devops-ownership.mjs check <repo> <path>... | areas <repo> | status');
  return 2;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  process.exit(main(process.argv.slice(2)));
}
