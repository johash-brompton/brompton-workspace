#!/usr/bin/env node
// Cross-story contract drift (sibling propagation).
//
// A provider ticket owns each contract as a row in the `### Cross-story contracts` table of its
// agent-tech-spec.md. A consumer ticket records what it last read in manifest.json `consumes`
// ({ contract: "BS-3799#C2", hash, ackedAt }). This script hashes every provider row and compares it
// with each consumer's stored hash, so a change on one story flags the stories that rely on it.
// Jira cannot see these changes: the consumer's own Jira text does not move when a sibling's does.
//
// Usage:
//   node scripts/check-contracts.mjs check [BS-XXXX]   recompute and write manifest.siblingSync
//   node scripts/check-contracts.mjs report            recompute without writing (npm test); exit 1 on errors
//   node scripts/check-contracts.mjs ack BS-XXXX       store the current hashes after /sync-ticket

import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const WORKSPACE = path.resolve(path.dirname(__filename), '..');
export const DEFAULT_WORK_DIR = path.join(WORKSPACE, '.scratch', 'work');

const TICKET_DIR = /^(BS|SEC)-\d+$/;
const CONTRACT_REF = /^((?:BS|SEC)-\d+)#(C\d+)$/;
const TICKET_ID = /\b(?:BS|SEC)-\d+\b/g;
const SECTION_HEADING = /^###\s+Cross-story contracts\b/i;
const RECOMMENDED_TARGETS = ['agent-tech-spec.md', 'implementation-plan.json', 'jira-tech-analysis.md', 'brief.md'];

function stripBom(text = '') {
  return text.charCodeAt(0) === 0xfeff ? text.slice(1) : text;
}

function readJson(file) {
  return JSON.parse(stripBom(fs.readFileSync(file, 'utf8')));
}

function cells(line) {
  return line.trim().replace(/^\|/, '').replace(/\|$/, '').split('|').map((c) => c.trim());
}

function normalize(text = '') {
  return text.replace(/`/g, '').replace(/\s+/g, ' ').trim();
}

// The Consumers cell is left out of the hash, so naming a new consumer does not flag the existing ones.
export function hashContract(provides, contract) {
  return crypto.createHash('sha256').update(`${normalize(provides)}\n${normalize(contract)}`).digest('hex').slice(0, 12);
}

/** Rows of the `### Cross-story contracts` table, or [] when the spec has none. */
export function parseContracts(specText = '') {
  const lines = stripBom(specText).replace(/\r\n/g, '\n').split('\n');
  const start = lines.findIndex((l) => SECTION_HEADING.test(l));
  if (start < 0) return { rows: [], errors: [] };
  const errors = [];
  const table = [];
  for (const line of lines.slice(start + 1)) {
    if (/^#{1,3}\s/.test(line)) break;
    if (line.trim().startsWith('|')) table.push(cells(line));
  }
  if (table.length < 2) return { rows: [], errors: ['The Cross-story contracts heading has no table.'] };
  const header = table[0].map((h) => h.toLowerCase());
  const col = (name) => header.indexOf(name);
  const missing = ['id', 'provides', 'consumers', 'contract'].filter((name) => col(name) < 0);
  if (missing.length) return { rows: [], errors: [`The Cross-story contracts table is missing columns: ${missing.join(', ')}.`] };

  const rows = [];
  for (const row of table.slice(1)) {
    if (row.every((c) => /^:?-+:?$/.test(c) || c === '')) continue;
    const id = normalize(row[col('id')]);
    if (!/^C\d+$/.test(id)) {
      errors.push(`Contract ID "${id}" must look like C1.`);
      continue;
    }
    if (rows.some((r) => r.id === id)) {
      errors.push(`Contract ID ${id} appears twice.`);
      continue;
    }
    const provides = row[col('provides')] || '';
    const contract = row[col('contract')] || '';
    rows.push({
      id,
      provides: normalize(provides),
      consumers: [...new Set((row[col('consumers')] || '').match(TICKET_ID) || [])],
      contract: normalize(contract),
      hash: hashContract(provides, contract),
    });
  }
  return { rows, errors };
}

function shorten(text, max = 90) {
  return text.length > max ? `${text.slice(0, max - 1).trimEnd()}…` : text;
}

function loadTickets(workDir) {
  const tickets = new Map();
  if (!fs.existsSync(workDir)) return tickets;
  for (const entry of fs.readdirSync(workDir, { withFileTypes: true })) {
    if (!entry.isDirectory() || !TICKET_DIR.test(entry.name)) continue;
    const dir = path.join(workDir, entry.name);
    const manifestPath = path.join(dir, 'manifest.json');
    let manifest = null;
    try {
      manifest = readJson(manifestPath);
    } catch {
      continue; // check 4 of npm test reports unreadable manifests
    }
    const specPath = path.join(dir, 'agent-tech-spec.md');
    const spec = fs.existsSync(specPath) ? parseContracts(fs.readFileSync(specPath, 'utf8')) : { rows: [], errors: [] };
    tickets.set(entry.name, { manifestPath, manifest, spec, hasSpec: fs.existsSync(specPath) });
  }
  return tickets;
}

/**
 * Derives, for every ticket, the contracts it provides, the consumers that rely on them, and the
 * pending sibling changes it has not acknowledged. Pure read: nothing is written.
 */
export function computeContractState(workDir = DEFAULT_WORK_DIR) {
  const tickets = loadTickets(workDir);
  const errors = [];
  const warnings = [];
  const state = new Map();
  const entryFor = (id) => {
    if (!state.has(id)) state.set(id, { provides: [], consumedBy: [], pendingChanges: [] });
    return state.get(id);
  };

  for (const [id, t] of tickets) {
    for (const message of t.spec.errors) errors.push({ ticketId: id, code: 'BAD_TABLE', message });
    entryFor(id).provides = t.spec.rows;
    for (const row of t.spec.rows) {
      for (const consumer of row.consumers) {
        if (consumer === id) continue;
        entryFor(id).consumedBy.push({ contract: `${id}#${row.id}`, consumer });
        if (!tickets.has(consumer)) {
          warnings.push({ ticketId: id, code: 'UNKNOWN_CONSUMER', message: `${row.id} names ${consumer}, which has no ticket folder yet.` });
        }
      }
    }
  }

  for (const [id, t] of tickets) {
    const consumes = Array.isArray(t.manifest.consumes) ? t.manifest.consumes : [];
    const seen = new Set();
    for (const entry of consumes) {
      const match = CONTRACT_REF.exec(entry?.contract || '');
      if (!match) {
        errors.push({ ticketId: id, code: 'BAD_REFERENCE', message: `consumes entry "${entry?.contract}" must look like BS-3799#C1.` });
        continue;
      }
      const [, providerId, contractId] = match;
      seen.add(entry.contract);
      const provider = tickets.get(providerId);
      if (!provider || !provider.hasSpec) {
        errors.push({ ticketId: id, code: 'BAD_REFERENCE', message: `${entry.contract}: ${providerId} has no agent-tech-spec.md.` });
        continue;
      }
      const row = provider.spec.rows.find((r) => r.id === contractId);
      const timestamp = provider.manifest.lastUpdated || null;
      if (!row) {
        entryFor(id).pendingChanges.push({
          type: 'SIBLING_CONTRACT_REMOVED',
          from: providerId,
          contract: contractId,
          timestamp,
          summary: `${providerId} no longer lists contract ${contractId}. Check what this story still relies on.`,
          recommendedTargets: RECOMMENDED_TARGETS,
        });
        continue;
      }
      if (!row.consumers.includes(id)) {
        warnings.push({ ticketId: id, code: 'CONSUMER_NOT_LISTED', message: `${entry.contract} does not name ${id} in its Consumers cell.` });
      }
      if (entry.hash !== row.hash) {
        entryFor(id).pendingChanges.push({
          type: 'SIBLING_CONTRACT_CHANGED',
          from: providerId,
          contract: contractId,
          timestamp,
          summary: entry.hash
            ? `${providerId} changed contract ${contractId}: ${shorten(row.provides)}.`
            : `${providerId} contract ${contractId} has not been read on this story yet: ${shorten(row.provides)}.`,
          recommendedTargets: RECOMMENDED_TARGETS,
        });
      }
    }
    // A provider row that names this ticket, with no consumes entry yet, is new to this ticket.
    for (const [providerId, provider] of tickets) {
      if (providerId === id) continue;
      for (const row of provider.spec.rows) {
        const ref = `${providerId}#${row.id}`;
        if (!row.consumers.includes(id) || seen.has(ref)) continue;
        entryFor(id).pendingChanges.push({
          type: 'SIBLING_CONTRACT_ADDED',
          from: providerId,
          contract: row.id,
          timestamp: provider.manifest.lastUpdated || null,
          summary: `${providerId} now lists this story as a consumer of ${row.id}: ${shorten(row.provides)}.`,
          recommendedTargets: RECOMMENDED_TARGETS,
        });
      }
    }
  }

  for (const id of tickets.keys()) entryFor(id);
  return { tickets, state, errors, warnings };
}

/** The `siblingSync` block a manifest should hold for this ticket. */
export function siblingSyncFor(contractState, ticketId) {
  const pendingChanges = contractState.state.get(ticketId)?.pendingChanges || [];
  return { stale: pendingChanges.length > 0, pendingChanges };
}

function writeJson(file, data) {
  fs.writeFileSync(file, JSON.stringify(data, null, 2) + '\n', 'utf8');
}

/** Writes manifest.siblingSync where it differs from the computed state. Returns the ids written. */
export function writeSiblingSync(workDir = DEFAULT_WORK_DIR) {
  const contractState = computeContractState(workDir);
  const written = [];
  for (const [id, t] of contractState.tickets) {
    const next = siblingSyncFor(contractState, id);
    const current = t.manifest.siblingSync;
    if (!current && !next.stale) continue;
    if (JSON.stringify(current) === JSON.stringify(next)) continue;
    t.manifest.siblingSync = next;
    writeJson(t.manifestPath, t.manifest);
    written.push(id);
  }
  return { ...contractState, written };
}

/**
 * Records that the consumer has read every contract it relies on: refreshes each hash, adds rows
 * that name it, drops removed rows, and clears siblingSync. Bad references stay and are returned.
 */
export function ackTicket(ticketId, workDir = DEFAULT_WORK_DIR, today = new Date().toISOString().slice(0, 10)) {
  const contractState = computeContractState(workDir);
  const t = contractState.tickets.get(ticketId);
  if (!t) throw new Error(`${ticketId} has no manifest under ${workDir}.`);
  const errors = contractState.errors.filter((e) => e.ticketId === ticketId && e.code === 'BAD_REFERENCE');
  const next = [];
  const summary = { refreshed: [], added: [], removed: [] };
  const rowOf = (ref) => {
    const match = CONTRACT_REF.exec(ref || '');
    if (!match) return undefined;
    const provider = contractState.tickets.get(match[1]);
    if (!provider || !provider.hasSpec) return undefined;
    return provider.spec.rows.find((r) => r.id === match[2]) || null;
  };
  for (const entry of Array.isArray(t.manifest.consumes) ? t.manifest.consumes : []) {
    const row = rowOf(entry?.contract);
    if (row === undefined) {
      next.push(entry);
    } else if (row === null) {
      summary.removed.push(entry.contract);
    } else {
      if (entry.hash !== row.hash) summary.refreshed.push(entry.contract);
      next.push({ contract: entry.contract, hash: row.hash, ackedAt: entry.hash === row.hash ? entry.ackedAt || today : today });
    }
  }
  for (const [providerId, provider] of contractState.tickets) {
    if (providerId === ticketId) continue;
    for (const row of provider.spec.rows) {
      const ref = `${providerId}#${row.id}`;
      if (!row.consumers.includes(ticketId) || next.some((e) => e.contract === ref)) continue;
      next.push({ contract: ref, hash: row.hash, ackedAt: today });
      summary.added.push(ref);
    }
  }
  next.sort((a, b) => String(a.contract).localeCompare(String(b.contract), undefined, { numeric: true }));
  if (next.length) t.manifest.consumes = next;
  else delete t.manifest.consumes;
  t.manifest.siblingSync = { stale: false, pendingChanges: [] };
  writeJson(t.manifestPath, t.manifest);
  return { ...summary, errors };
}

function printIssues(list, label) {
  for (const issue of list) console.log(`  ${label} ${issue.ticketId} ${issue.code}: ${issue.message}`);
}

function runCli(argv) {
  const [command = 'report', ticketArg] = argv;
  const workDir = process.env.BROMPTON_TEST_SCRATCH_DIR || DEFAULT_WORK_DIR;
  const ticketId = ticketArg ? ticketArg.toUpperCase() : null;

  if (command === 'ack') {
    if (!ticketId) {
      console.error('Usage: node scripts/check-contracts.mjs ack BS-XXXX');
      return 2;
    }
    const result = ackTicket(ticketId, workDir);
    console.log(`${ticketId}: refreshed ${result.refreshed.length}, added ${result.added.length}, removed ${result.removed.length}.`);
    for (const ref of [...result.refreshed, ...result.added]) console.log(`  read ${ref}`);
    for (const ref of result.removed) console.log(`  dropped ${ref}`);
    printIssues(result.errors, 'ERROR');
    return result.errors.length ? 1 : 0;
  }

  if (command !== 'check' && command !== 'report') {
    console.error(`Unknown command "${command}". Use check, report, or ack.`);
    return 2;
  }
  const result = command === 'check' ? writeSiblingSync(workDir) : computeContractState(workDir);
  const ids = ticketId ? [ticketId] : [...result.tickets.keys()].sort((a, b) => a.localeCompare(b, undefined, { numeric: true }));
  let staleCount = 0;
  for (const id of ids) {
    const s = result.state.get(id);
    if (!s) {
      console.log(`${id}: no manifest found.`);
      continue;
    }
    if (ticketId && s.provides.length) {
      for (const row of s.provides) console.log(`${id} provides ${row.id} (${row.hash}) to ${row.consumers.join(', ') || 'nobody yet'}: ${shorten(row.provides)}`);
    }
    if (s.pendingChanges.length) {
      staleCount += 1;
      console.log(`${id}: ${s.pendingChanges.length} sibling change(s). Run /sync-ticket ${id}.`);
      for (const c of s.pendingChanges) console.log(`  ${c.type} ${c.from}#${c.contract}: ${c.summary}`);
    }
  }
  const scope = (list) => (ticketId ? list.filter((e) => e.ticketId === ticketId) : list);
  printIssues(scope(result.errors), 'ERROR');
  printIssues(scope(result.warnings), 'WARN');
  if (result.written?.length) console.log(`Wrote siblingSync to ${result.written.join(', ')}.`);
  const contracts = [...result.state.values()].reduce((n, s) => n + s.provides.length, 0);
  console.log(`${contracts} contract(s), ${staleCount} ticket(s) with sibling changes, ${scope(result.errors).length} error(s).`);
  return scope(result.errors).length ? 1 : 0;
}

if (process.argv[1] && path.resolve(process.argv[1]) === __filename) {
  process.exitCode = runCli(process.argv.slice(2));
}
