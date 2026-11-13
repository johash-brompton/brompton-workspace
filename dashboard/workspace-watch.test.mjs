import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { createWorkspaceChangeFilter, isKnownWorkspacePath } from './workspace-watch.mjs';

function makeWorkspace() {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'workspace-watch-'));
  const filter = createWorkspaceChangeFilter({ resolve: (rel) => path.join(root, rel) });
  const write = (rel, text = 'x') => {
    fs.mkdirSync(path.dirname(path.join(root, rel)), { recursive: true });
    fs.writeFileSync(path.join(root, rel), text);
  };
  return { root, filter, write, cleanup: () => fs.rmSync(root, { recursive: true, force: true }) };
}

test('a fresh write passes, and a repeat event with an unchanged mtime is dropped', async () => {
  const ws = makeWorkspace();
  try {
    ws.write('.scratch/work/BS-1/notes.txt');
    assert.equal(await ws.filter.check('.scratch/work/BS-1/notes.txt'), 'write');
    assert.equal(await ws.filter.check('.scratch/work/BS-1/notes.txt'), null);
  } finally {
    ws.cleanup();
  }
});

test('a write event for an old file is dropped', async () => {
  const ws = makeWorkspace();
  try {
    ws.write('.wiki/old.md');
    const past = new Date(Date.now() - 60_000);
    fs.utimesSync(path.join(ws.root, '.wiki/old.md'), past, past);
    assert.equal(await ws.filter.check('.wiki/old.md'), null);
  } finally {
    ws.cleanup();
  }
});

test('deleting a file the filter saw reports a delete and drops its cache entry', async () => {
  const ws = makeWorkspace();
  try {
    ws.write('.scratch/work/BS-1/notes.txt');
    await ws.filter.check('.scratch/work/BS-1/notes.txt');
    fs.rmSync(path.join(ws.root, '.scratch/work/BS-1/notes.txt'));
    assert.equal(await ws.filter.check('.scratch/work/BS-1/notes.txt'), 'delete');
    assert.equal(ws.filter.mtimeCache.has('.scratch/work/BS-1/notes.txt'), false);
  } finally {
    ws.cleanup();
  }
});

test('deleting a folder reports a delete and drops every cached file under it', async () => {
  const ws = makeWorkspace();
  try {
    ws.write('.scratch/work/TMP/a.txt');
    ws.write('.scratch/work/TMP/b.txt');
    await ws.filter.check('.scratch/work/TMP/a.txt');
    await ws.filter.check('.scratch/work/TMP/b.txt');
    fs.rmSync(path.join(ws.root, '.scratch/work/TMP'), { recursive: true });
    assert.equal(await ws.filter.check('.scratch/work/TMP'), 'delete');
    assert.equal(ws.filter.mtimeCache.size, 0);
  } finally {
    ws.cleanup();
  }
});

test('deleting a ticket folder, manifest, or wiki page counts even when never seen', async () => {
  const ws = makeWorkspace();
  try {
    assert.equal(await ws.filter.check('.scratch/work/DASH-9'), 'delete');
    assert.equal(await ws.filter.check('.scratch/work/BS-3800/manifest.json'), 'delete');
    assert.equal(await ws.filter.check('.wiki/domain/gone.md'), 'delete');
  } finally {
    ws.cleanup();
  }
});

test('a missing path the filter never saw and that is not a known shape is ignored', async () => {
  const ws = makeWorkspace();
  try {
    assert.equal(await ws.filter.check('.scratch/work/BS-1/manifest.json.tmp'), null);
    assert.equal(await ws.filter.check('.cursor/rules/gone.mdc'), null);
  } finally {
    ws.cleanup();
  }
});

test('an unsafe path is ignored', async () => {
  const filter = createWorkspaceChangeFilter({ resolve: () => null });
  assert.equal(await filter.check('../outside.md'), null);
});

test('isKnownWorkspacePath matches ticket folders, manifests, and wiki pages', () => {
  assert.equal(isKnownWorkspacePath('.scratch/work/SEC-2'), true);
  assert.equal(isKnownWorkspacePath('.scratch/work/bs-3800/manifest.json'), true);
  assert.equal(isKnownWorkspacePath('.wiki\\INDEX.md'), true);
  assert.equal(isKnownWorkspacePath('.scratch/work/_templates'), false);
  assert.equal(isKnownWorkspacePath('.scratch/work/BS-1/brief.md'), false);
});
