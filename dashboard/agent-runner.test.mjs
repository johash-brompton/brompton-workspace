import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import { createAgentRunner, explainStderr, parseModelList } from './agent-runner.mjs';
import { createLiveState, projectAgents } from './session-model.mjs';

const here = path.dirname(fileURLToPath(import.meta.url));
const FIXTURE = path.join(here, 'fixtures', 'cli-stream-grok.jsonl');

/**
 * Builds a fake Cursor CLI install: `agent.cmd` next to `node.exe` and an
 * `index.js` that prints the fixture without a trailing newline. On other
 * platforms the shim is a shell script that runs the same index.js.
 */
function fakeCli({ exitCode = 0, stderr = '' } = {}) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'brommie-cli-'));
  const script = [
    `const fs = require('fs');`,
    `fs.writeFileSync(${JSON.stringify(path.join(dir, 'args.json'))}, JSON.stringify(process.argv.slice(2)));`,
    `process.stdout.write(fs.readFileSync(${JSON.stringify(FIXTURE)}, 'utf8'));`,
    stderr ? `process.stderr.write(${JSON.stringify(stderr)});` : '',
    `process.exitCode = ${exitCode};`,
  ].join('\n');
  fs.writeFileSync(path.join(dir, 'index.js'), script);
  if (process.platform === 'win32') {
    try {
      fs.linkSync(process.execPath, path.join(dir, 'node.exe'));
    } catch {
      fs.copyFileSync(process.execPath, path.join(dir, 'node.exe'));
    }
    fs.writeFileSync(path.join(dir, 'agent.cmd'), '@echo off\r\n');
    return { dir, bin: path.join(dir, 'agent.cmd') };
  }
  const bin = path.join(dir, 'agent');
  fs.writeFileSync(bin, `#!/bin/sh\nexec "${process.execPath}" "${path.join(dir, 'index.js')}" "$@"\n`);
  fs.chmodSync(bin, 0o755);
  return { dir, bin };
}

function runOnce(cli, startFields) {
  const state = createLiveState();
  const workspaceRoot = fs.mkdtempSync(path.join(os.tmpdir(), 'brommie-ws-'));
  return new Promise((resolve) => {
    const runner = createAgentRunner({
      workspaceRoot,
      getState: () => state,
      onChange: () => {
        const session = state.sessions[0];
        if (session && session.runStatus !== 'running' && !runner.isActive(session.id)) resolve({ state, session, runner });
      },
      resolveAgentBin: () => cli.bin,
      resolveDefaultModel: () => 'grok-4.7-medium-fast',
    });
    const model = runner.resolveModel(startFields.model);
    runner.start({ id: 'run-test', skillId: 'bearings', slashCommand: '/bearings', runMode: 'scout', ...startFields, model: model.model });
  });
}

test('a partial-output stream becomes one reply, the last line still counts, and the question waits', async () => {
  const cli = fakeCli();
  const { session, state } = await runOnce(cli, {});
  const replies = session.messages.filter((message) => message.role === 'assistant');
  assert.equal(replies.length, 1, JSON.stringify(replies.map((m) => m.text)));
  assert.equal(replies[0].text, 'Folding bikes collapse so you can carry them on a train.');
  assert.equal(session.runStatus, 'waiting');
  assert.equal(session.pendingQuestion.question, 'Pick one');
  assert.deepEqual(session.pendingQuestion.options.map((opt) => opt.label), ['A', 'B']);
  assert.ok(session.timeline.some((step) => step.label === 'Reconnecting'));
  const args = JSON.parse(fs.readFileSync(path.join(cli.dir, 'args.json'), 'utf8'));
  assert.deepEqual(args.slice(args.indexOf('--model'), args.indexOf('--model') + 2), ['--model', 'grok-4.7-medium-fast']);
  const publicAgent = projectAgents(state).find((agent) => agent.id === 'run-test');
  assert.equal(publicAgent.model, 'grok-4.7-medium-fast');
});

test('a bad model name is refused before the CLI starts', () => {
  const runner = createAgentRunner({
    workspaceRoot: os.tmpdir(),
    getState: createLiveState,
    onChange: () => {},
    resolveAgentBin: () => '',
  });
  assert.ok(runner.resolveModel('grok; rm -rf /').error);
  assert.equal(runner.resolveModel('').model, null);
});

test('model list parsing and stderr explanations', () => {
  const models = parseModelList('Available\ngrok-4.7-low-fast - Grok 4.7  Low Fast\u200b\u200b\ncursor-grok-4.6-high - Grok 4.6\n');
  assert.deepEqual(models.map((m) => m.id), ['grok-4.7-low-fast', 'cursor-grok-4.6-high']);
  assert.equal(models[0].label, 'Grok 4.7  Low Fast');
  const reason = explainStderr(
    'node.exe : RetriableError: WritableIterable is closed\nAt C:\\agent.ps1:71 char:1\n+ & "$nodePath"\n    + CategoryInfo          : NotSpecified\n'
  );
  assert.equal(reason, 'node.exe : RetriableError: WritableIterable is closed');
});
