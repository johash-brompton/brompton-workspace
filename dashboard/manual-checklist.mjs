// Manual test checklist (.scratch/work/<ID>/manual-test-checklist.json): the developer's ticks.
// /implement-ticket Step 6a writes the file and every item's `smoke`. This module is the only
// dashboard path that writes it, and it changes nothing except one item's `verified`.
// Unticked items block no stage, no DONE, and no /stow-knowledge.

import fs from 'node:fs';
import fsp from 'node:fs/promises';
import path from 'node:path';

import { stripBom } from './ticket-artifacts.mjs';

export const MANUAL_CHECKLIST_FILE = 'manual-test-checklist.json';
export const NOTE_MAX_LENGTH = 500;

const ALLOWED_KEYS = new Set(['ticket', 'id', 'checked', 'note']);
// Ticket folders are BS-3800, DASH-3, SEC-1, SEC-CVE-2026-111497 and the like: capitals, digits and
// hyphens only, so no dot or slash can reach the path. Underscore folders (_templates) never match.
const TICKET_ID_RE = /^(?=.{3,64}$)[A-Z][A-Z0-9]*(?:-[A-Z0-9]+)*-\d+$/;
const ITEM_ID_RE = /^[A-Za-z0-9][A-Za-z0-9._-]{0,79}$/;

/**
 * Checks the PUT /api/manual-checklist body: exactly {ticket, id, checked, note?}, nothing else.
 * Returns { ok: true, value } or { ok: false, error }.
 */
export function parseVerifyRequest(body) {
  if (!body || typeof body !== 'object' || Array.isArray(body)) return { ok: false, error: 'Send a JSON object.' };
  const extra = Object.keys(body).filter((key) => !ALLOWED_KEYS.has(key));
  if (extra.length) return { ok: false, error: `Only ticket, id, checked and note can be sent. Refused: ${extra.join(', ')}.` };
  const { ticket, id, checked } = body;
  const note = body.note === undefined ? '' : body.note;
  if (typeof ticket !== 'string' || !TICKET_ID_RE.test(ticket)) return { ok: false, error: 'ticket must be a ticket folder name such as BS-3800.' };
  if (typeof id !== 'string' || !ITEM_ID_RE.test(id)) return { ok: false, error: 'id must be a checklist item id.' };
  if (typeof checked !== 'boolean') return { ok: false, error: 'checked must be true or false.' };
  if (typeof note !== 'string' || note.length > NOTE_MAX_LENGTH) {
    return { ok: false, error: `note must be text of at most ${NOTE_MAX_LENGTH} characters.` };
  }
  return { ok: true, value: { ticket, id, checked, note } };
}

/**
 * Resolves .scratch/work/<ticket>/manual-test-checklist.json and returns its full path, or null when
 * the result would leave that ticket folder.
 */
export function checklistPathFor(workDir, ticket) {
  if (typeof ticket !== 'string' || !TICKET_ID_RE.test(ticket)) return null;
  const root = path.resolve(workDir);
  const fullPath = path.resolve(root, ticket, MANUAL_CHECKLIST_FILE);
  const rel = path.relative(root, fullPath).split(path.sep).join('/');
  if (rel !== `${ticket}/${MANUAL_CHECKLIST_FILE}`) return null;
  return fullPath;
}

/**
 * Returns a copy of the checklist with one item's `verified` replaced. Every other field, including
 * `smoke`, is carried over unchanged. Returns null when no item has that id.
 */
export function applyVerification(checklist, { id, checked, note }, { by, on }) {
  const items = Array.isArray(checklist?.items) ? checklist.items : [];
  if (!items.some((item) => item && item.id === id)) return null;
  return {
    ...checklist,
    items: items.map((item) =>
      item && item.id === id
        ? { ...item, verified: { checked, by: checked ? by : null, on: checked ? on : null, note } }
        : item
    ),
  };
}

/**
 * Handles one tick from the dashboard. Returns { status, body } for the server to send.
 * `by` is the git user and `on` is today's date (YYYY-MM-DD); the server supplies both.
 */
export async function writeVerification({ workDir, body, by, on }) {
  const parsed = parseVerifyRequest(body);
  if (!parsed.ok) return { status: 400, body: { error: parsed.error } };
  const { ticket } = parsed.value;
  const fullPath = checklistPathFor(workDir, ticket);
  if (!fullPath) return { status: 403, body: { error: 'That path is outside the ticket folder.' } };

  let stat;
  try {
    stat = fs.lstatSync(fullPath);
  } catch {
    return { status: 404, body: { error: `${ticket} has no ${MANUAL_CHECKLIST_FILE}.` } };
  }
  if (!stat.isFile()) return { status: 403, body: { error: `${MANUAL_CHECKLIST_FILE} must be a plain file.` } };

  let checklist;
  try {
    checklist = JSON.parse(stripBom(await fsp.readFile(fullPath, 'utf8')));
  } catch {
    return { status: 422, body: { error: `${MANUAL_CHECKLIST_FILE} is not valid JSON, so nothing was written.` } };
  }
  const next = applyVerification(checklist, parsed.value, { by, on });
  if (!next) return { status: 404, body: { error: `No checklist item has id ${parsed.value.id}.` } };

  await fsp.writeFile(fullPath, JSON.stringify(next, null, 2) + '\n', 'utf8');
  return { status: 200, body: { ok: true, ticket, relPath: `.scratch/work/${ticket}/${MANUAL_CHECKLIST_FILE}` } };
}
