// Request checks for the local dashboard API.
// A web page in the same browser can send a "simple" POST (text/plain, no
// preflight) to 127.0.0.1. The token header forces a preflight, which this
// server never answers, and the Origin and Host checks stop DNS rebinding.

import crypto from 'node:crypto';

export const TOKEN_HEADER = 'x-brommie-token';
export const SHIP_GRANT_TTL_MS = 10 * 60 * 1000;
const MUTATING = new Set(['POST', 'PUT', 'PATCH', 'DELETE']);

export function createToken() {
  return crypto.randomBytes(24).toString('hex');
}

function allowedHosts(port, bindHost) {
  const hosts = new Set([`127.0.0.1:${port}`, `localhost:${port}`, `[::1]:${port}`]);
  if (bindHost && bindHost !== '0.0.0.0' && bindHost !== '::') hosts.add(`${String(bindHost).toLowerCase()}:${port}`);
  return hosts;
}

/** True for a 127.0.0.0/8 or ::1 peer, including the IPv4-mapped form Node reports on a dual-stack socket. */
export function isLoopbackPeer(address) {
  const a = String(address || '').toLowerCase().replace(/^::ffff:/, '');
  return a === '::1' || /^127\.\d{1,3}\.\d{1,3}\.\d{1,3}$/.test(a);
}

function sameToken(a, b) {
  const left = Buffer.from(String(a || ''));
  const right = Buffer.from(String(b || ''));
  return left.length > 0 && left.length === right.length && crypto.timingSafeEqual(left, right);
}

/**
 * Returns { ok: true } or { ok: false, status, error }.
 * Every request needs a loopback Host. Mutating /api/ requests also need a
 * loopback Origin (when the browser sends one), a JSON content type, and the token.
 */
export function checkRequest({ method, pathname, headers = {}, port, token, bindHost, remoteAddress }) {
  const hosts = allowedHosts(port, bindHost);
  const host = String(headers.host || '').toLowerCase();
  if (!hosts.has(host)) return { ok: false, status: 403, error: 'This dashboard only answers on 127.0.0.1 or localhost.' };
  // Chat panels run agents in the workspace, so they answer this machine only, even when HOST binds
  // the dashboard to a LAN address: the Host header is the sender's to choose (DASH-2 Phase 7 review).
  if (String(pathname || '').startsWith('/api/chats') && !isLoopbackPeer(remoteAddress)) {
    return { ok: false, status: 403, error: 'Chats answer only on this machine.' };
  }
  if (!MUTATING.has(String(method || '').toUpperCase()) || !String(pathname || '').startsWith('/api/')) {
    return { ok: true };
  }
  const origin = headers.origin ? String(headers.origin).toLowerCase() : '';
  if (origin) {
    let originHost = '';
    try {
      originHost = new URL(origin).host;
    } catch {
      originHost = '';
    }
    if (!hosts.has(originHost)) return { ok: false, status: 403, error: 'Requests from other websites are blocked.' };
  }
  const type = String(headers['content-type'] || '').toLowerCase();
  if (!type.startsWith('application/json')) {
    return { ok: false, status: 415, error: 'Send JSON with Content-Type: application/json.' };
  }
  if (!sameToken(headers[TOKEN_HEADER], token)) {
    return { ok: false, status: 403, error: 'The dashboard token is missing or stale. Reload the page.' };
  }
  return { ok: true };
}

export const SHIP_SECRET_HEADER = 'x-brommie-ship-secret';

/**
 * Extra check for POST /api/runs/authorise. The dashboard token sits in a file that hooks read,
 * so it cannot be the human gate on its own. The ship secret lives only in the served page (never
 * on disk), and a browser always sends a loopback Origin with the page's fetch.
 */
export function checkShipAuthorisation({ headers = {}, port, bindHost, shipSecret }) {
  const origin = String(headers.origin || '').toLowerCase();
  let originHost = '';
  try {
    originHost = origin ? new URL(origin).host : '';
  } catch {
    originHost = '';
  }
  if (!allowedHosts(port, bindHost).has(originHost)) {
    return { ok: false, status: 403, error: 'Authorise code changes from the dashboard page.' };
  }
  if (!sameToken(headers[SHIP_SECRET_HEADER], shipSecret)) {
    return { ok: false, status: 403, error: 'The ship authorisation secret is missing or stale. Reload the dashboard page.' };
  }
  return { ok: true };
}

/** Single-use, ticket-scoped authorisation for ship (/implement-ticket) runs. */
export function createShipGrants({ ttlMs = SHIP_GRANT_TTL_MS } = {}) {
  const grants = new Map();

  function prune(now) {
    for (const [id, grant] of grants) if (grant.expiresAt <= now) grants.delete(id);
  }

  return {
    issue(ticketId, now = Date.now()) {
      prune(now);
      const id = crypto.randomBytes(16).toString('hex');
      const grant = { id, ticketId: String(ticketId || '').toUpperCase(), issuedAt: now, expiresAt: now + ttlMs };
      grants.set(id, grant);
      return grant;
    },
    /** Uses up the grant. Returns { ok, error }. */
    consume(id, ticketId, now = Date.now()) {
      prune(now);
      const grant = grants.get(String(id || ''));
      if (!grant) return { ok: false, error: 'Authorise code changes again. The authorisation is missing or expired.' };
      if (grant.ticketId !== String(ticketId || '').toUpperCase()) {
        return { ok: false, error: `That authorisation was for ${grant.ticketId}, not ${ticketId}.` };
      }
      grants.delete(grant.id);
      return { ok: true, grant };
    },
  };
}
