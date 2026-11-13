import assert from 'node:assert/strict';
import test from 'node:test';
import { checkRequest, checkShipAuthorisation, createShipGrants } from './request-guard.mjs';

const base = { port: 4321, token: 'secret-token', bindHost: '127.0.0.1' };
const json = { host: '127.0.0.1:4321', 'content-type': 'application/json', 'x-brommie-token': 'secret-token' };

test('a signed same-origin POST passes, and GETs need only a loopback host', () => {
  assert.equal(checkRequest({ ...base, method: 'POST', pathname: '/api/runs', headers: { ...json, origin: 'http://127.0.0.1:4321' } }).ok, true);
  assert.equal(checkRequest({ ...base, method: 'GET', pathname: '/api/agents', headers: { host: 'localhost:4321' } }).ok, true);
});

test('a cross-site text/plain POST, a missing token, and a rebinding host are refused', () => {
  const crossSite = checkRequest({
    ...base,
    method: 'POST',
    pathname: '/api/runs',
    headers: { host: '127.0.0.1:4321', origin: 'https://evil.example', 'content-type': 'text/plain' },
  });
  assert.equal(crossSite.status, 403);
  const plain = checkRequest({ ...base, method: 'POST', pathname: '/api/runs', headers: { host: '127.0.0.1:4321', 'content-type': 'text/plain' } });
  assert.equal(plain.status, 415);
  const unsigned = checkRequest({ ...base, method: 'DELETE', pathname: '/api/runs/x', headers: { ...json, 'x-brommie-token': 'wrong-token!' } });
  assert.equal(unsigned.status, 403);
  const rebinding = checkRequest({ ...base, method: 'GET', pathname: '/api/agents', headers: { host: 'evil.example:4321' } });
  assert.equal(rebinding.status, 403);
});

test('a ship grant is single use, scoped to its ticket, and expires', () => {
  const grants = createShipGrants({ ttlMs: 1000 });
  const grant = grants.issue('bs-3810', 0);
  assert.equal(grants.consume(grant.id, 'BS-3811', 10).ok, false);
  assert.equal(grants.consume(grant.id, 'BS-3810', 10).ok, true);
  assert.equal(grants.consume(grant.id, 'BS-3810', 20).ok, false);
  const stale = grants.issue('BS-3810', 0);
  assert.equal(grants.consume(stale.id, 'BS-3810', 5000).ok, false);
});

test('a ship authorisation needs the page-only secret and a loopback Origin, not just the token', () => {
  const ship = { port: 4321, bindHost: '127.0.0.1', shipSecret: 'page-secret' };
  const page = { ...json, origin: 'http://127.0.0.1:4321', 'x-brommie-ship-secret': 'page-secret' };
  assert.equal(checkShipAuthorisation({ ...ship, headers: page }).ok, true);
  assert.equal(checkShipAuthorisation({ ...ship, headers: { ...json } }).ok, false);
  assert.equal(checkShipAuthorisation({ ...ship, headers: { ...page, 'x-brommie-ship-secret': 'secret-token' } }).ok, false);
  const noOrigin = { ...page };
  delete noOrigin.origin;
  assert.equal(checkShipAuthorisation({ ...ship, headers: noOrigin }).ok, false);
  assert.equal(checkShipAuthorisation({ ...ship, headers: { ...page, origin: 'https://evil.example' } }).ok, false);
});
