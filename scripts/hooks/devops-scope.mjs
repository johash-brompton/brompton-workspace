// DevOps ownership for the write guard. guard-scope.mjs calls assessDevopsWrite()
// for every write tool, in every run mode including a normal IDE chat.
//
// owned  -> deny, unless the ticket's manifest names who approved it AND lists this path.
// shared -> ask in an IDE chat; a headless bot ship run cannot answer a prompt, so it
//           is allowed with an agent warning (its /implement-ticket gate already warned).
// The ticket comes from BROMPTON_TICKET, else the product repo's branch
// (feature/<TICKET>-...), read from .git/HEAD without starting git.
// If the map cannot be read, the obvious DevOps paths stay closed.

import fs from 'node:fs';
import path from 'node:path';
import {
  WORKSPACE,
  approvalCovers,
  isProvisional,
  loadOwnershipMap,
  locateProductPath,
  matchPath,
} from '../devops-ownership.mjs';

const FAIL_CLOSED = /^(terraform\/|\.github\/workflows\/|(?:.*\/)?\.npmrc$|(?:.*\/)?samconfig\.toml$)/i;
const TICKET_IN_BRANCH = /(?:^|\/)([A-Z][A-Z0-9]*-\d+)(?:[-_/]|$)/;

export function branchOf(repoRoot) {
  try {
    let gitPath = path.join(repoRoot, '.git');
    const stat = fs.statSync(gitPath);
    if (stat.isFile()) {
      const pointer = fs.readFileSync(gitPath, 'utf8').match(/^gitdir:\s*(.+)\s*$/m);
      if (!pointer) return '';
      gitPath = path.resolve(repoRoot, pointer[1].trim());
    }
    const head = fs.readFileSync(path.join(gitPath, 'HEAD'), 'utf8').trim();
    const ref = head.match(/^ref:\s*refs\/heads\/(.+)$/);
    return ref ? ref[1] : '';
  } catch {
    return '';
  }
}

export function ticketFor(repoRoot, env = process.env) {
  if (env.BROMPTON_TICKET) return String(env.BROMPTON_TICKET).trim();
  const m = branchOf(repoRoot).match(TICKET_IN_BRANCH);
  return m ? m[1] : '';
}

function readManifest(workspace, ticketId) {
  if (!/^[A-Z][A-Z0-9]*-[A-Za-z0-9-]+$/.test(ticketId)) return null;
  try {
    const raw = fs.readFileSync(path.join(workspace, '.scratch', 'work', ticketId, 'manifest.json'), 'utf8');
    return JSON.parse(raw.replace(/^﻿/, ''));
  } catch {
    return null;
  }
}

/**
 * @returns {{ permission: 'allow'|'deny'|'ask', reason?: string, warning?: string } | null}
 *   null when the path is not a product or scanner path the map covers.
 */
export function assessDevopsWrite(absPath, { mode = 'ide', env = process.env, workspace = WORKSPACE, map, home } = {}) {
  const where = locateProductPath(absPath, home === undefined ? {} : { home });
  if (!where) return null;
  let ownership = map;
  if (!ownership) {
    try {
      ownership = loadOwnershipMap();
    } catch {
      if (FAIL_CLOSED.test(where.relPath)) {
        return {
          permission: 'deny',
          reason: `The DevOps ownership map (scripts/devops-ownership.json) could not be read, so the write to ${where.repo}/${where.relPath} was blocked. Fix the map first.`,
        };
      }
      return null;
    }
  }
  const hit = matchPath(ownership, where.repo, where.relPath);
  if (!hit) return null;
  const note = isProvisional(ownership) ? ' (provisional map, not yet confirmed by DevOps)' : '';
  const page = ownership.wikiPage || '.wiki/invariants/devops-ownership.md';
  const ticket = where.repo === 'sec-baseline' ? String(env.BROMPTON_TICKET || '') : ticketFor(where.repoRoot, env);
  const manifest = ticket ? readManifest(workspace, ticket) : null;
  if (manifest && approvalCovers(manifest, where.repo, where.relPath)) {
    return { permission: 'allow' };
  }
  const label = `${where.repo}/${where.relPath}`;
  if (hit.level === 'owned') {
    const why = ticket
      ? manifest
        ? `${ticket}'s manifest has no devops.approvedBy that lists this path`
        : `no manifest was found for ${ticket}`
      : 'no ticket was found (set BROMPTON_TICKET or work on a feature/<TICKET>-* branch)';
    return {
      permission: 'deny',
      reason: `DevOps owns ${label} (${hit.area}, rule ${hit.rule})${note}. Ask DevOps before changing it: ${why}. Record who approved in manifest.devops.approvedBy. See ${page}.`,
    };
  }
  const shared = `DevOps shares ${label} (${hit.area}, rule ${hit.rule})${note}. Tell DevOps about this change and record it in manifest.devops.askedOn. See ${page}.`;
  if (mode === 'ide') return { permission: 'ask', reason: shared };
  return { permission: 'allow', warning: shared };
}

const IMPLEMENT_BRANCH = /^feature\/BS-\d+(?:-|$)/;

/**
 * An IDE chat writing product code off a feature/BS-<n>-* branch is probably a scout
 * skill drifting into Ship Mode, so it asks. Bot modes are ruled by write-scope.mjs and
 * the DevOps check; the scanner folder is not a product repo.
 * @returns {{ permission: 'ask', reason: string } | null}
 */
export function assessProductBranch(absPath, { mode = 'ide', home } = {}) {
  if (mode !== 'ide') return null;
  const where = locateProductPath(absPath, home === undefined ? {} : { home });
  if (!where || where.repo === 'sec-baseline') return null;
  if (IMPLEMENT_BRANCH.test(branchOf(where.repoRoot))) return null;
  return {
    permission: 'ask',
    reason: 'Product edit outside a feature/BS-* branch. Scout mode is read-only. Is this /implement-ticket?',
  };
}
