import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import { resolveAgentLaunch, spawnAgentProcess } from './cursor-cli.mjs';

function makeShimTree(root) {
  fs.mkdirSync(root, { recursive: true });
  fs.writeFileSync(path.join(root, 'agent.cmd'), '@echo off\r\n');
}

test('resolveAgentLaunch picks the newest versions folder', { skip: process.platform !== 'win32' }, () => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'cursor-cli-'));
  try {
    makeShimTree(root);
    const older = path.join(root, 'versions', '2026.10.19-aaaaaaa');
    const sameDayEarly = path.join(root, 'versions', '2026.10.22-01-00-00-aaaaaaa');
    const newest = path.join(root, 'versions', '2026.10.22-19-00-00-bbbbbbb');
    const ignored = path.join(root, 'versions', 'pending-launchers');
    for (const dir of [older, sameDayEarly, newest, ignored]) {
      fs.mkdirSync(dir, { recursive: true });
      fs.writeFileSync(path.join(dir, 'node.exe'), '');
      fs.writeFileSync(path.join(dir, 'index.js'), '');
    }
    const launch = resolveAgentLaunch(path.join(root, 'agent.cmd'), ['-p', 'hi']);
    assert.equal(launch.mode, 'direct');
    assert.equal(launch.command, path.join(newest, 'node.exe'));
    assert.equal(launch.args[0], path.join(newest, 'index.js'));
    assert.deepEqual(launch.args.slice(1), ['-p', 'hi']);
    assert.equal(launch.env.CURSOR_INVOKED_AS, 'agent.cmd');
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
  }
});

test('a multi-line prompt reaches index.js unchanged', { skip: process.platform !== 'win32' }, async () => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'cursor-cli-'));
  try {
    makeShimTree(root);
    const versionDir = path.join(root, 'versions', '2026.10.22-bbbbbbb');
    fs.mkdirSync(versionDir, { recursive: true });
    fs.copyFileSync(process.execPath, path.join(versionDir, 'node.exe'));
    fs.writeFileSync(
      path.join(versionDir, 'index.js'),
      'process.stdout.write(JSON.stringify({ argv: process.argv.slice(2), invokedAs: process.env.CURSOR_INVOKED_AS || null }));\n'
    );
    const prompt = 'line one "quoted" | &\nline two';
    const workspace = 'C:\\A path with spaces';
    const args = ['-p', '--workspace', workspace, prompt];
    const stdout = await new Promise((resolve, reject) => {
      const child = spawnAgentProcess(path.join(root, 'agent.cmd'), args, {
        stdio: ['ignore', 'pipe', 'pipe'],
      });
      let out = '';
      let err = '';
      child.stdout.on('data', (d) => {
        out += d;
      });
      child.stderr.on('data', (d) => {
        err += d;
      });
      child.on('error', reject);
      child.on('close', (code) => {
        if (code !== 0) reject(new Error(`exit ${code}: ${err || out}`));
        else resolve(out);
      });
    });
    const parsed = JSON.parse(stdout);
    assert.deepEqual(parsed.argv, args);
    assert.equal(parsed.invokedAs, 'agent.cmd');
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
  }
});

test('cmd fallback refuses a multi-line prompt when node.exe is missing', { skip: process.platform !== 'win32' }, () => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'cursor-cli-'));
  try {
    makeShimTree(root);
    assert.throws(
      () => resolveAgentLaunch(path.join(root, 'agent.cmd'), ['hello\nworld']),
      /node\.exe/
    );
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
  }
});
