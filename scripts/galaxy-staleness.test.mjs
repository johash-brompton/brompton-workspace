// Staleness in scripts/galaxy-build.mjs, against a throwaway git repo in the OS temp folder.
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';

import { addStaleness, readRepoState } from './galaxy-build.mjs';

const ENV = {
  ...process.env,
  GIT_AUTHOR_NAME: 'Fixture',
  GIT_AUTHOR_EMAIL: 'fixture@example.test',
  GIT_COMMITTER_NAME: 'Fixture',
  GIT_COMMITTER_EMAIL: 'fixture@example.test',
};

function git(dir, ...args) {
  const r = spawnSync('git', args, { cwd: dir, encoding: 'utf8', env: ENV });
  if (r.status !== 0) throw new Error(`git ${args.join(' ')} failed: ${r.stderr}`);
  return r.stdout.trim();
}

function commit(dir, files, message) {
  for (const [name, text] of Object.entries(files)) {
    fs.mkdirSync(path.dirname(path.join(dir, name)), { recursive: true });
    fs.writeFileSync(path.join(dir, name), text);
  }
  git(dir, 'add', '.');
  git(dir, 'commit', '-q', '--no-gpg-sign', '-m', message);
  return git(dir, 'rev-parse', 'HEAD');
}

/** A workspace with brompton-x (origin/dev 2 commits after c1) and brompton-y (origin/development only). */
function fixture() {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'galaxy-stale-'));
  const x = path.join(root, 'brompton-x');
  fs.mkdirSync(x);
  git(x, 'init', '-q');
  const c1 = commit(x, { 'src/a.ts': 'a1\n', 'src/b.ts': 'b1\n' }, 'start');
  commit(x, { 'src/a.ts': 'a2\n' }, 'fix a');
  const c3 = commit(x, { 'src/a.ts': 'a3\n', 'src/c.ts': 'c\n' }, 'tweak a');
  git(x, 'update-ref', 'refs/remotes/origin/dev', c3);

  const y = path.join(root, 'brompton-y');
  fs.mkdirSync(y);
  git(y, 'init', '-q');
  const y1 = commit(y, { 'main.ts': 'y\n' }, 'y start');
  git(y, 'update-ref', 'refs/remotes/origin/development', y1);
  return { root, x, y, c1, c3, y1 };
}

function galaxyFor(fx) {
  const cite = (repo, p, sha) => ({ repo, path: p, lines: '1-3', sha });
  return {
    systems: [
      { id: 'x', kind: 'repo', repo: 'brompton-x', graph: 'gx' },
      { id: 'y', kind: 'repo', repo: 'brompton-y', graph: 'gy' },
      { id: 'z', kind: 'repo', repo: 'brompton-missing', graph: 'gz' },
      { id: 'api', kind: 'external' },
    ],
    graphs: {
      x: { graph: 'gx', builtAtCommit: fx.c1, files: 2 },
      y: { graph: 'gy', builtAtCommit: fx.y1, files: 1 },
      z: { graph: 'gz', builtAtCommit: 'abc1234', files: 0 },
    },
    files: {
      'x:src/a.ts': { path: 'src/a.ts', system: 'x' },
      'x:src/b.ts': { path: 'src/b.ts', system: 'x' },
      'y:main.ts': { path: 'main.ts', system: 'y' },
    },
    edges: [
      { from: 'x', to: 'api', cite: cite('brompton-x', 'src/a.ts', fx.c1.slice(0, 8)) },
      { from: 'x', to: 'api', cite: cite('brompton-x', 'src/b.ts', fx.c1.slice(0, 8)) },
      { from: 'x', to: 'api', cite: cite('brompton-x', 'src/a.ts', fx.c3.slice(0, 8)) },
      { from: 'z', to: 'api', cite: cite('brompton-missing', 'src/a.ts', 'abc1234') },
      { from: 'x', to: 'api', cite: cite('brompton-x', 'src/a.ts', 'feedface') },
      { from: 'y', to: 'api', cite: cite('brompton-y', 'main.ts', fx.y1.slice(0, 8)) },
    ],
    warnings: [],
  };
}

const fx = fixture();
test.after(() => fs.rmSync(fx.root, { recursive: true, force: true }));

test('readRepoState finds origin/dev, falls back to origin/development, and survives a missing checkout', () => {
  const x = readRepoState(fx.x);
  assert.equal(x.present, true);
  assert.equal(x.ref, 'origin/dev');
  assert.equal(x.sha, fx.c3);
  assert.equal(x.fetchedAt, null); // never fetched
  assert.deepEqual(readRepoState(fx.y), { present: true, ref: 'origin/development', sha: fx.y1, fetchedAt: null });
  assert.deepEqual(readRepoState(path.join(fx.root, 'nope')), { present: false, ref: null, sha: null, fetchedAt: null });
});

test('an edge is stale when its cited file changed between cite.sha and origin/dev, with the commits that touched it', () => {
  const g = addStaleness(galaxyFor(fx), { workspaceRoot: fx.root });
  const [aOld, bOld, aNew] = g.edges;
  assert.equal(aOld.stale, true);
  assert.equal(aOld.staleness.status, 'stale');
  assert.equal(aOld.staleness.originDev, fx.c3.slice(0, 8));
  assert.deepEqual(aOld.staleness.commits.map((c) => c.subject), ['tweak a', 'fix a']);
  assert.equal(aOld.staleness.commits[0].sha, fx.c3.slice(0, 8));
  // b.ts did not change after c1, and a.ts did not change after c3.
  assert.equal(bOld.stale, false);
  assert.equal(bOld.staleness.status, 'fresh');
  assert.equal(aNew.stale, false);
  assert.equal(aNew.staleness.status, 'fresh');
});

test('a cite that cannot be checked is marked unknown, not stale', () => {
  const g = addStaleness(galaxyFor(fx), { workspaceRoot: fx.root });
  const missingRepo = g.edges[3];
  const missingSha = g.edges[4];
  assert.equal(missingRepo.stale, false);
  assert.equal(missingRepo.staleness.status, 'unknown');
  assert.match(missingRepo.staleness.reason, /brompton-missing checkout is missing/);
  assert.equal(missingSha.staleness.status, 'unknown');
  assert.match(missingSha.staleness.reason, /feedface is not in the local brompton-x clone/);
  assert.equal(g.edges[5].staleness.status, 'fresh'); // origin/development repo
});

test('a graph is stale when built_at_commit differs from origin/dev, and its changed files are flagged', () => {
  const g = addStaleness(galaxyFor(fx), { workspaceRoot: fx.root });
  assert.equal(g.graphs.x.stale, true);
  assert.equal(g.graphs.x.behind, 2);
  assert.deepEqual(g.graphs.x.originDev, { ref: 'origin/dev', sha: fx.c3.slice(0, 8) });
  assert.equal(g.graphs.x.changedFiles, 1);
  assert.equal(g.files['x:src/a.ts'].changedSinceGraph, true);
  assert.equal(g.files['x:src/b.ts'].changedSinceGraph, undefined);
  assert.equal(g.graphs.y.stale, false);
  assert.deepEqual(g.graphs.y.originDev, { ref: 'origin/development', sha: fx.y1.slice(0, 8) });
});

test('a missing checkout keeps the build going with a warning', () => {
  const g = addStaleness(galaxyFor(fx), { workspaceRoot: fx.root });
  assert.equal(g.graphs.z.checkout, false);
  assert.equal(g.graphs.z.stale, null);
  assert.ok(g.warnings.some((w) => w.includes('No brompton-missing checkout')));
});

test('an old or missing fetch is reported, a recent one is not', () => {
  const never = addStaleness(galaxyFor(fx), { workspaceRoot: fx.root });
  assert.equal(never.graphs.x.fetchOld, true);
  assert.ok(never.warnings.some((w) => /brompton-x was last fetched never, so origin\/dev may be behind GitHub/.test(w)));

  fs.writeFileSync(path.join(fx.x, '.git', 'FETCH_HEAD'), '');
  const fetched = Date.parse(readRepoState(fx.x).fetchedAt);
  const fresh = addStaleness(galaxyFor(fx), { workspaceRoot: fx.root, now: fetched + 3600e3 });
  assert.equal(fresh.graphs.x.fetchOld, false);
  assert.ok(!fresh.warnings.some((w) => w.startsWith('brompton-x was last fetched')));
  const old = addStaleness(galaxyFor(fx), { workspaceRoot: fx.root, now: fetched + 3 * 864e5 });
  assert.ok(old.warnings.some((w) => w.includes('brompton-x was last fetched 3 day(s) ago')));
});
