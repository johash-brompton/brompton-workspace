// Galaxy Workflow map, phase W3: each .scratch/work/<ID>/manifest.json as a ticket comet.
// Read-only. The server passes in its own recommended-action rule, so the comet card and the ticket
// card always name the same next command.

import fs from 'node:fs/promises';
import path from 'node:path';
import { TICKET_ARTIFACT_FILES, stripBom } from './ticket-artifacts.mjs';

/** Folder files that prove a stage happened. manifest.json is left out: every ticket has one. */
export const EVIDENCE_FILES = Object.values(TICKET_ARTIFACT_FILES);

/**
 * One comet per ticket folder that has a readable manifest.json.
 * `recommend(manifest, { brief })` returns the dashboard's next action for that ticket.
 * Returns { tickets: [...], problems: [{ id, error }] }, sorted by ticket id.
 */
export async function listWorkflowComets({ workDir, recommend }) {
  let entries = [];
  try {
    entries = await fs.readdir(workDir, { withFileTypes: true });
  } catch (err) {
    if (err.code === 'ENOENT') return { tickets: [], problems: [] };
    throw err;
  }
  const tickets = [];
  const problems = [];
  for (const e of entries) {
    if (!e.isDirectory() || e.name.startsWith('_') || e.name.startsWith('.')) continue;
    const dir = path.join(workDir, e.name);
    let raw;
    try {
      raw = await fs.readFile(path.join(dir, 'manifest.json'), 'utf8');
    } catch {
      continue; // a folder without a manifest is not a ticket yet
    }
    let manifest;
    try {
      manifest = JSON.parse(stripBom(raw));
    } catch (err) {
      problems.push({ id: e.name, error: `manifest.json is not valid JSON (${err.message}).` });
      continue;
    }
    const names = new Set(await fs.readdir(dir).catch(() => []));
    const brief = names.has('brief.md') ? stripBom(await fs.readFile(path.join(dir, 'brief.md'), 'utf8').catch(() => '')) : '';
    const next = recommend ? await recommend(manifest, { brief }) : null;
    tickets.push(cometFromManifest(manifest, { id: e.name, files: EVIDENCE_FILES.filter((f) => names.has(f)), next }));
  }
  tickets.sort((a, b) => a.id.localeCompare(b.id, 'en', { numeric: true }));
  return { tickets, problems };
}

/** The fields the map needs, and nothing else from the manifest. */
export function cometFromManifest(m, { id, files = [], next = null } = {}) {
  return {
    id: m.ticketId || id,
    title: m.title || '',
    ticketType: m.ticketType || 'STORY',
    workflowStage: m.workflowStage || '',
    openPoQuestions: Number(m.openPoQuestionsCount) || 0,
    workingFallback: Boolean(m.workingFallbackAvailable),
    wikiStowed: Boolean(m.wikiStowed),
    shipped: Boolean(m.shippedTo),
    reviewVerdict: m.seniorReview?.verdict || null,
    jiraStale: m.jiraSync?.stale === true,
    siblingStale: m.siblingSync?.stale === true,
    lastUpdated: m.lastUpdated || null,
    closed: m.closed ? { on: m.closed.on || null, by: m.closed.by || null, reason: m.closed.reason || '' } : null,
    // A ticket built in phases (BS-3813) keeps its stage until the last phase is built.
    phases: Object.entries(m.implementationPhases || {}).map(([key, p]) => ({ key, status: p?.status || '', waitingOn: p?.waitingOn || [] })),
    files,
    next: next
      ? { command: next.slashCommand || null, secondary: next.secondaryCommand || null, label: next.label || '', guidance: next.guidance || '' }
      : null,
  };
}
