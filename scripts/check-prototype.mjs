#!/usr/bin/env node
// Prototype drift (an external baseline the Jira check cannot see).
//
// An epic links a clickable HTML prototype in its Feature Descriptions. /refine-story reads the version the
// epic names as current once per epic, writes `.scratch/work/<EPIC-ID>/design-inventory-v<version>.md`, and
// stores what it read in each child's manifest.json `prototype` block ({ url, version, contentHash, inventory }).
// This script compares that baseline with two live facts and writes manifest.prototypeSync:
//   1. the prototype URL the epic links now (jiraSync.epicPrototypeUrls, kept by dashboard/jira-sync.mjs), and
//   2. a fresh hash of the prototype file at the stored URL (a file edited in place keeps its URL).
// Jira text hashes never move when Product publishes a new prototype at a new or the same URL (BS-3798, v1.8).
// The prototype is indicative, not a requirement (.cursor/rules/02-ba-triage-discipline.mdc), so prototypeSync is a
// heads-up: it does not stop /refine-story, /technical-analysis or /implement-ticket. It prompts a design pass and a
// developer grill on the changed screens, and `ack` refuses until the inventory records the new hash.
//
// Usage:
//   node scripts/check-prototype.mjs hash <url>          print the version and content hash of one prototype file
//   node scripts/check-prototype.mjs check [BS-XXXX]     recompute and write manifest.prototypeSync
//   node scripts/check-prototype.mjs report              recompute without writing; prints the stale tickets
//   node scripts/check-prototype.mjs ack BS-XXXX         store the current URL and hash after the design pass

import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const WORKSPACE = path.resolve(path.dirname(__filename), '..');
export const DEFAULT_WORK_DIR = path.join(WORKSPACE, '.scratch', 'work');

const TICKET_DIR = /^BS-\d+$/;
const FETCH_TIMEOUT_MS = 20_000;
export const RECOMMENDED_TARGETS = ['brief.md', 'po-questions.md', 'agent-tech-spec.md', 'jira-tech-analysis.md'];

function stripBom(text = '') {
  return text.charCodeAt(0) === 0xfeff ? text.slice(1) : text;
}

function readJson(file) {
  return JSON.parse(stripBom(fs.readFileSync(file, 'utf8')));
}

// ---------------------------------------------------------------------------
// Pure helpers
// ---------------------------------------------------------------------------

/** A link counts as a prototype when its host or path says so; plain Jira, Confluence or repo links do not. */
const PROTOTYPE_HINT = /(mockup|prototype|figma\.com|\.github\.io\/)/i;

/** The URL without its #fragment or trailing punctuation, so `…1.8.html#future/testride` and `…1.8.html` match. */
export function normalizePrototypeUrl(url = '') {
  return String(url)
    .trim()
    .replace(/[)\].,;:'"!?>]+$/, '')
    .replace(/#.*$/, '');
}

/** Every prototype link in a block of Jira text, normalised, deduplicated, in the order they appear. */
export function extractPrototypeLinks(text) {
  if (typeof text !== 'string' || !text) return [];
  const found = [];
  for (const m of text.matchAll(/https?:\/\/[^\s<>"'|\]]+/gi)) {
    const url = normalizePrototypeUrl(m[0]);
    if (PROTOTYPE_HINT.test(url) && !found.includes(url)) found.push(url);
  }
  return found;
}

/** `online-booking-1.8.html` → `1.8`; null when the file name carries no version. */
export function prototypeVersion(url = '') {
  const m = normalizePrototypeUrl(url).match(/[-_v](\d+(?:\.\d+)+)\.html?$/i);
  return m ? m[1] : null;
}

function compareVersions(a, b) {
  const pa = a.split('.').map(Number);
  const pb = b.split('.').map(Number);
  for (let i = 0; i < Math.max(pa.length, pb.length); i++) {
    const d = (pa[i] || 0) - (pb[i] || 0);
    if (d) return d;
  }
  return 0;
}

/**
 * The link the epic names as current: the highest version when the links carry versions (an older one is
 * normally marked "DO NOT USE"), otherwise the last link in the text.
 */
export function currentPrototypeUrl(links = []) {
  if (!links.length) return null;
  const versioned = links.filter((u) => prototypeVersion(u));
  if (!versioned.length) return links[links.length - 1];
  return versioned.reduce((best, u) => (compareVersions(prototypeVersion(u), prototypeVersion(best)) > 0 ? u : best));
}

export function hashPrototypeContent(content) {
  return crypto.createHash('sha256').update(content).digest('hex').slice(0, 16);
}

/** The epic's current prototype link for a ticket: the latest Jira read wins, then the epic's own manifest. */
export function epicPrototypeUrlFor(manifest, epicManifest = null) {
  const sync = manifest?.jiraSync || {};
  const links = sync.pendingLive?.epicPrototypeUrls || sync.epicPrototypeUrls;
  if (Array.isArray(links) && links.length) return currentPrototypeUrl(links);
  if (epicManifest?.prototype?.url) return normalizePrototypeUrl(epicManifest.prototype.url);
  return null;
}

/**
 * Changes between what the ticket was refined against (`baseline`, manifest.prototype) and what is live now.
 * live = { epicUrl, contentHash, error }. A fetch error is reported apart and never counts as a change.
 */
export function diffPrototype(baseline, live, nowIso = new Date().toISOString()) {
  const changes = [];
  const push = (type, summary) =>
    changes.push({ type, timestamp: nowIso, summary, recommendedTargets: RECOMMENDED_TARGETS });
  const baseUrl = baseline?.url ? normalizePrototypeUrl(baseline.url) : null;
  const epicUrl = live?.epicUrl ? normalizePrototypeUrl(live.epicUrl) : null;

  if (!baseUrl) {
    if (epicUrl) {
      push(
        'PROTOTYPE_NOT_READ',
        `The epic links prototype ${prototypeVersion(epicUrl) ? `v${prototypeVersion(epicUrl)}` : epicUrl}, and this story has no design inventory for it. Run the design pass before trusting its field list.`
      );
    }
    return changes;
  }
  if (epicUrl && epicUrl !== baseUrl) {
    const from = prototypeVersion(baseUrl) ? `v${prototypeVersion(baseUrl)}` : baseUrl;
    const to = prototypeVersion(epicUrl) ? `v${prototypeVersion(epicUrl)}` : epicUrl;
    push('PROTOTYPE_LINK_CHANGED', `The epic now links prototype ${to}; this story was refined against ${from}.`);
    return changes;
  }
  if (live?.contentHash && baseline.contentHash && live.contentHash !== baseline.contentHash) {
    push(
      'PROTOTYPE_CONTENT_CHANGED',
      `The prototype file at ${baseUrl} changed since this story read it (hash ${baseline.contentHash} → ${live.contentHash}).`
    );
  }
  return changes;
}

/** The prototypeSync block to store, keeping earlier unacknowledged changes and dropping exact repeats. */
export function mergePrototypeSync(existing, changes, { nowIso = new Date().toISOString(), error = null } = {}) {
  const key = (c) => `${c.type}|${c.summary}`;
  const seen = new Set((existing?.pendingChanges || []).map(key));
  const pendingChanges = [...(existing?.pendingChanges || []), ...changes.filter((c) => !seen.has(key(c)))];
  const next = { stale: pendingChanges.length > 0, checkedAt: nowIso, pendingChanges };
  if (error) next.lastError = error;
  return next;
}

// ---------------------------------------------------------------------------
// I/O
// ---------------------------------------------------------------------------

export async function fetchPrototype(url, fetchImpl = globalThis.fetch) {
  const res = await fetchImpl(normalizePrototypeUrl(url), { signal: AbortSignal.timeout(FETCH_TIMEOUT_MS) });
  if (!res.ok) throw new Error(`HTTP ${res.status} for ${url}`);
  const body = Buffer.from(await res.arrayBuffer());
  return { url: normalizePrototypeUrl(url), version: prototypeVersion(url), contentHash: hashPrototypeContent(body) };
}

function listTickets(workDir, ids) {
  const out = [];
  const names = ids?.length ? ids : fs.existsSync(workDir) ? fs.readdirSync(workDir) : [];
  for (const id of names) {
    if (!TICKET_DIR.test(id)) continue;
    const file = path.join(workDir, id, 'manifest.json');
    if (!fs.existsSync(file)) continue;
    try {
      out.push({ id, file, manifest: readJson(file) });
    } catch {
      // an unreadable manifest is reported by other checks
    }
  }
  return out;
}

function readEpicManifest(workDir, epicId) {
  if (!epicId) return null;
  const file = path.join(workDir, epicId, 'manifest.json');
  try {
    return fs.existsSync(file) ? readJson(file) : null;
  } catch {
    return null;
  }
}

/**
 * Recomputes prototypeSync for every unshipped story (or `ids`). Each distinct URL is fetched once.
 * Shipped tickets are skipped, as in the Jira check. Returns { stale: [ids], errors: [{ ticketId, error }] }.
 */
export async function checkPrototypes({ workDir = DEFAULT_WORK_DIR, ids = null, write = true, fetchImpl, now } = {}) {
  const nowIso = now || new Date().toISOString();
  const hashes = new Map();
  const hashFor = async (url) => {
    const key = normalizePrototypeUrl(url);
    if (!hashes.has(key)) {
      hashes.set(
        key,
        fetchPrototype(key, fetchImpl).then(
          (r) => ({ contentHash: r.contentHash }),
          (err) => ({ error: err.message })
        )
      );
    }
    return hashes.get(key);
  };

  const stale = [];
  const errors = [];
  for (const t of listTickets(workDir, ids)) {
    const m = t.manifest;
    if (m.shippedTo || m.ticketType === 'EPIC') continue;
    const epicUrl = epicPrototypeUrlFor(m, readEpicManifest(workDir, m.parentEpicId));
    if (!m.prototype?.url && !epicUrl && !m.prototypeSync) continue;
    const live = { epicUrl };
    if (m.prototype?.url && (!epicUrl || normalizePrototypeUrl(epicUrl) === normalizePrototypeUrl(m.prototype.url))) {
      const r = await hashFor(m.prototype.url);
      live.contentHash = r.contentHash || null;
      if (r.error) errors.push({ ticketId: t.id, error: r.error });
    }
    const changes = diffPrototype(m.prototype, live, nowIso);
    const error = errors.find((e) => e.ticketId === t.id)?.error || null;
    const next = mergePrototypeSync(m.prototypeSync, changes, { nowIso, error });
    if (next.stale) stale.push(t.id);
    // Write only when the alert itself moved, so a clean check never churns a tracked manifest.
    const same = (a, b) => JSON.stringify([a?.stale, a?.pendingChanges, a?.lastError]) === JSON.stringify([b?.stale, b?.pendingChanges, b?.lastError]);
    if (write && !same(m.prototypeSync, next) && (m.prototypeSync || next.stale || next.lastError)) {
      m.prototypeSync = next;
      fs.writeFileSync(t.file, JSON.stringify(m, null, 2) + '\n', 'utf8');
    }
  }
  return { stale, errors };
}

/**
 * Stores the current prototype as this ticket's baseline and clears prototypeSync. Refuses until the
 * design inventory for that version exists and records the same content hash, so an ack cannot skip the pass.
 */
export async function ackPrototype(ticketId, { workDir = DEFAULT_WORK_DIR, fetchImpl, now } = {}) {
  const file = path.join(workDir, ticketId, 'manifest.json');
  const m = readJson(file);
  const url = epicPrototypeUrlFor(m, readEpicManifest(workDir, m.parentEpicId)) || m.prototype?.url;
  if (!url) throw new Error(`${ticketId} has no prototype link to baseline (no epic link and no manifest.prototype.url).`);
  const live = await fetchPrototype(url, fetchImpl);
  const inventory = m.prototype?.inventory;
  const inventoryPath = inventory ? path.resolve(workDir, '..', '..', inventory) : null;
  const inventoryText = inventoryPath && fs.existsSync(inventoryPath) ? fs.readFileSync(inventoryPath, 'utf8') : '';
  if (!inventoryText.includes(live.contentHash)) {
    throw new Error(
      `${ticketId}: no design inventory records prototype ${live.version ? `v${live.version}` : live.url} with hash ${live.contentHash}. ` +
        'Run the /refine-story design pass (Step 1b), set manifest.prototype.inventory to its path, then ack again.'
    );
  }
  m.prototype = { ...m.prototype, url: live.url, version: live.version, contentHash: live.contentHash, ackedAt: now || new Date().toISOString() };
  m.prototypeSync = { stale: false, checkedAt: m.prototype.ackedAt, pendingChanges: [] };
  fs.writeFileSync(file, JSON.stringify(m, null, 2) + '\n', 'utf8');
  return { ticketId, acknowledged: true, prototype: m.prototype };
}

// ---------------------------------------------------------------------------
// CLI
// ---------------------------------------------------------------------------

if (process.argv[1] && path.resolve(process.argv[1]) === __filename) {
  const [cmd, arg] = process.argv.slice(2);
  const id = arg && /^BS-\d+$/i.test(arg) ? arg.toUpperCase() : null;
  try {
    let out;
    if (cmd === 'hash' && arg) out = await fetchPrototype(arg);
    else if (cmd === 'check') out = await checkPrototypes({ ids: id ? [id] : null });
    else if (cmd === 'report') out = await checkPrototypes({ write: false });
    else if (cmd === 'ack' && id) out = await ackPrototype(id);
    else {
      console.error('Usage: node scripts/check-prototype.mjs hash <url> | check [BS-XXXX] | report | ack BS-XXXX');
      process.exit(2);
    }
    console.log(JSON.stringify(out, null, 2));
  } catch (err) {
    console.error(`check-prototype failed: ${err.message}`);
    process.exit(1);
  }
}
