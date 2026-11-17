// Repository limit for a `ship` run (DASH-3 Phase 4, decision D3). A ship run may edit a product
// repository only when the ticket in BROMPTON_TICKET lists it in manifest.json `targetRepositories`.
// guard-scope.mjs calls assessShipWrite() after the mode rules, so the bot runner and a dashboard
// chat get the same wall. A path outside every product repository is not this guard's business.

import fs from 'node:fs';
import path from 'node:path';
import { WORKSPACE, locateProductPath } from '../devops-ownership.mjs';

const TICKET = /^[A-Z][A-Z0-9]*-\d+$/;

/** The repositories a ticket may change, or null when its manifest cannot be read or lists none. */
export function targetRepositoriesOf(ticketId, workspace = WORKSPACE) {
  const id = String(ticketId || '').trim();
  if (!TICKET.test(id)) return null;
  try {
    const raw = fs.readFileSync(path.join(workspace, '.scratch', 'work', id, 'manifest.json'), 'utf8');
    const list = JSON.parse(raw.replace(/^﻿/, '')).targetRepositories;
    const repos = Array.isArray(list) ? list.filter((r) => typeof r === 'string' && r.trim()).map((r) => r.trim()) : [];
    return repos.length ? repos : null;
  } catch {
    return null;
  }
}

/**
 * @returns {{ allowed: boolean, reason?: string } | null} null when the path is not in a product repository.
 */
export function assessShipWrite(absPath, { env = process.env, workspace = WORKSPACE } = {}) {
  const where = locateProductPath(absPath, { home: '' });
  if (!where) return null;
  const ticket = String(env.BROMPTON_TICKET || '').trim();
  if (!ticket) {
    return { allowed: false, reason: `A ship run needs its ticket (BROMPTON_TICKET) before it can write to ${where.repo}, so the write was blocked.` };
  }
  const repos = targetRepositoriesOf(ticket, workspace);
  if (!repos) {
    return { allowed: false, reason: `${ticket}'s manifest.json could not be read or lists no targetRepositories, so the write to ${where.repo} was blocked.` };
  }
  if (!repos.includes(where.repo)) {
    return { allowed: false, reason: `${ticket} targets ${repos.join(', ')}, not ${where.repo}, so the write was blocked.` };
  }
  return { allowed: true };
}
