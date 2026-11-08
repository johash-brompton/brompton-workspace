import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import crypto from 'node:crypto';
import {
  blobHashes,
  compareToRelease,
  describe,
  exitCodeFor,
  getStatus,
  hashInstalled,
  isShipped,
  updateCommand,
} from './sec-baseline.mjs';

const gitSha = (text) => {
  const buf = Buffer.from(text);
  return crypto.createHash('sha1').update(`blob ${buf.length}\0`).update(buf).digest('hex');
};

const RELEASE_TEXT = {
  'SKILL.md': '---\nname: sec-baseline\n---\nbody\n',
  'REFERENCE.md': '# ref\n',
  'bin/sec-baseline': '#!/bin/sh\necho hi\n',
  'core-py/sec_baseline/__init__.py': 'VERSION = "0.1.0"\n',
};
const RELEASE = {
  tag: 'v0.1.0',
  publishedAt: '2026-11-05T10:29:24Z',
  url: 'https://example.invalid/release',
  files: {
    ...Object.fromEntries(Object.entries(RELEASE_TEXT).map(([p, t]) => [p, gitSha(t)])),
    'README.md': gitSha('not shipped\n'),
    'installer/cli.js': gitSha('not shipped either\n'),
  },
};

function tmp() {
  return fs.mkdtempSync(path.join(os.tmpdir(), 'sb-fresh-'));
}

function writeSkill(dir, files) {
  for (const [rel, text] of Object.entries(files)) {
    const abs = path.join(dir, ...rel.split('/'));
    fs.mkdirSync(path.dirname(abs), { recursive: true });
    fs.writeFileSync(abs, text);
  }
}

const crlf = (files) => Object.fromEntries(Object.entries(files).map(([p, t]) => [p, t.replace(/\n/g, '\r\n')]));

test('shipped files are the skill payload only, never caches or the installer', () => {
  assert.equal(isShipped('SKILL.md'), true);
  assert.equal(isShipped('core-node/src/cli.js'), true);
  assert.equal(isShipped('README.md'), false);
  assert.equal(isShipped('installer/cli.js'), false);
  assert.equal(isShipped('VERSION'), false);
  assert.equal(isShipped('core-py/sec_baseline/__pycache__/x.cpython-313.pyc'), false);
});

test('a CRLF copy hashes the same as the LF blob git stores', () => {
  assert.ok(blobHashes(Buffer.from('a\r\nb\r\n')).has(gitSha('a\nb\n')));
  assert.ok(blobHashes(Buffer.from('a\nb\n')).has(gitSha('a\nb\n')));
});

test('an exact copy (LF or CRLF) of the release is current', () => {
  for (const files of [RELEASE_TEXT, crlf(RELEASE_TEXT)]) {
    const dir = tmp();
    writeSkill(dir, { ...files, VERSION: '0.1.0\n' });
    writeSkill(dir, { 'core-py/sec_baseline/__pycache__/x.pyc': 'bytecode' });
    assert.equal(compareToRelease(hashInstalled(dir), RELEASE.files).verdict, 'current');
  }
});

test('the same VERSION with different contents is outdated, and names the files', () => {
  const dir = tmp();
  const { 'REFERENCE.md': _missing, ...rest } = RELEASE_TEXT;
  writeSkill(dir, {
    ...rest,
    'SKILL.md': '---\nname: sec-baseline\n---\nolder body\n',
    'waves/old-wave.json': '{}',
    VERSION: '0.1.0\n',
  });
  const r = compareToRelease(hashInstalled(dir), RELEASE.files);
  assert.equal(r.verdict, 'outdated');
  assert.deepEqual(r.changed, ['SKILL.md']);
  assert.deepEqual(r.missingFiles, ['REFERENCE.md']);
  assert.deepEqual(r.extraFiles, ['waves/old-wave.json']);
});

test('a leftover file the release no longer ships is enough to be outdated', () => {
  const dir = tmp();
  writeSkill(dir, { ...RELEASE_TEXT, 'core-node/src/removed.js': 'old\n' });
  const r = compareToRelease(hashInstalled(dir), RELEASE.files);
  assert.equal(r.verdict, 'outdated');
  assert.deepEqual(r.extraFiles, ['core-node/src/removed.js']);
});

test('no SKILL.md means missing, exit 1', async () => {
  const dir = tmp();
  const status = await getStatus({
    skillDir: path.join(dir, 'nope'),
    cacheFile: path.join(dir, 'cache.json'),
    fetchRelease: async () => RELEASE,
  });
  assert.equal(status.verdict, 'missing');
  assert.equal(exitCodeFor(status.verdict), 1);
  assert.match(describe(status), /MISSING/);
  assert.match(describe(status), /#v0\.1\.0 setup/);
});

test('GitHub down with no cache is unknown (exit 2), never current', async () => {
  const dir = tmp();
  writeSkill(dir, RELEASE_TEXT);
  const status = await getStatus({
    skillDir: dir,
    cacheFile: path.join(dir, 'cache.json'),
    fetchRelease: async () => {
      throw new Error('could not resolve host');
    },
  });
  assert.equal(status.verdict, 'unknown');
  assert.equal(exitCodeFor('unknown'), 2);
  assert.match(describe(status), /UNKNOWN.*could not resolve host/);
});

test('the release lookup is cached for 6 hours; --refresh and expiry fetch again', async () => {
  const dir = tmp();
  const skillDir = path.join(dir, 'skill');
  writeSkill(skillDir, RELEASE_TEXT);
  const cacheFile = path.join(dir, 'cache.json');
  let calls = 0;
  const fetchRelease = async () => {
    calls += 1;
    return RELEASE;
  };
  const t0 = Date.parse('2026-11-08T09:00:00Z');
  await getStatus({ skillDir, cacheFile, fetchRelease, now: t0 });
  await getStatus({ skillDir, cacheFile, fetchRelease, now: t0 + 60 * 60 * 1000 });
  assert.equal(calls, 1);
  await getStatus({ skillDir, cacheFile, fetchRelease, now: t0 + 60 * 60 * 1000, refresh: true });
  assert.equal(calls, 2);
  await getStatus({ skillDir, cacheFile, fetchRelease, now: t0 + 8 * 60 * 60 * 1000 });
  assert.equal(calls, 3);
});

test('an update is seen at once even while the release lookup is cached', async () => {
  const dir = tmp();
  const skillDir = path.join(dir, 'skill');
  writeSkill(skillDir, { ...RELEASE_TEXT, 'SKILL.md': 'old\n' });
  const cacheFile = path.join(dir, 'cache.json');
  const opts = { skillDir, cacheFile, fetchRelease: async () => RELEASE };
  assert.equal((await getStatus(opts)).verdict, 'outdated');
  writeSkill(skillDir, RELEASE_TEXT);
  const after = await getStatus({ ...opts, fetchRelease: async () => assert.fail('should use the cache') });
  assert.equal(after.verdict, 'current');
  const cached = JSON.parse(fs.readFileSync(cacheFile, 'utf8'));
  assert.equal(cached.verdict, 'current');
  assert.equal(cached.latestTag, 'v0.1.0');
});

test('the update command pins the release tag and installs for Claude Code at user scope', () => {
  assert.equal(
    updateCommand('v0.2.0'),
    'npx github:Brompton-Bicycle/brompton-sec-baseline#v0.2.0 setup --agents claude --scope user --yes --no-prefetch'
  );
});
