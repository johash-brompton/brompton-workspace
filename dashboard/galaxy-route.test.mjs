import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import { GALAXY_MISSING_MESSAGE, loadGalaxy } from './galaxy-route.mjs';
import { checkRequest } from './request-guard.mjs';

const here = path.dirname(fileURLToPath(import.meta.url));

function tempDir() {
  return fs.mkdtempSync(path.join(os.tmpdir(), 'galaxy-route-'));
}

test('GET /api/galaxy returns the built map', async () => {
  const dir = tempDir();
  const file = path.join(dir, 'galaxy.json');
  const map = { schema: 'brompton-galaxy/galaxy@1', systems: [{ id: 'vsf' }], domains: [], edges: [], files: {}, fileLinks: [] };
  fs.writeFileSync(file, `﻿${JSON.stringify(map)}`);
  const result = await loadGalaxy(file);
  assert.equal(result.status, 200);
  assert.deepEqual(result.body, map);
  fs.rmSync(dir, { recursive: true, force: true });
});

test('GET /api/galaxy says to run npm run galaxy when the file is missing', async () => {
  const dir = tempDir();
  const result = await loadGalaxy(path.join(dir, 'galaxy.json'));
  assert.equal(result.status, 404);
  assert.equal(result.body.missing, true);
  assert.equal(result.body.error, GALAXY_MISSING_MESSAGE);
  assert.match(result.body.error, /npm run galaxy/);
  fs.rmSync(dir, { recursive: true, force: true });
});

test('GET /api/galaxy reports a corrupt or wrong-shaped file as a 500 with the fix', async () => {
  const dir = tempDir();
  const file = path.join(dir, 'galaxy.json');
  fs.writeFileSync(file, '{ not json');
  let result = await loadGalaxy(file);
  assert.equal(result.status, 500);
  assert.match(result.body.error, /npm run galaxy/);
  fs.writeFileSync(file, JSON.stringify({ systems: 'nope' }));
  result = await loadGalaxy(file);
  assert.equal(result.status, 500);
  fs.rmSync(dir, { recursive: true, force: true });
});

test('GET /api/galaxy passes the request guard without a token but still needs a loopback host', () => {
  const base = { method: 'GET', pathname: '/api/galaxy', port: 4545, token: 'secret' };
  assert.equal(checkRequest({ ...base, headers: { host: '127.0.0.1:4545' } }).ok, true);
  assert.equal(checkRequest({ ...base, headers: { host: 'evil.example:4545' } }).ok, false);
});

test('server.mjs wires /api/galaxy to .scratch/galaxy/galaxy.json and the page loads the Galaxy tab', () => {
  const server = fs.readFileSync(path.join(here, 'server.mjs'), 'utf8');
  assert.match(server, /path\.join\(WORKSPACE_ROOT, '\.scratch', 'galaxy', 'galaxy\.json'\)/);
  assert.match(server, /pathname === '\/api\/galaxy'[\s\S]{0,120}loadGalaxy\(GALAXY_PATH\)/);
  const html = fs.readFileSync(path.join(here, 'public', 'index.html'), 'utf8');
  assert.match(html, /data-view="galaxy"/);
  assert.match(html, /id="view-galaxy"/);
  assert.match(html, /src="\/galaxy-view\.js"/);
  const view = fs.readFileSync(path.join(here, 'public', 'galaxy-view.js'), 'utf8');
  assert.match(view, /from 'three'/);
  assert.match(view, /from 'three\/addons\/controls\/OrbitControls\.js'/);
  assert.doesNotMatch(view, /https?:\/\/(cdn|unpkg)/);
});
