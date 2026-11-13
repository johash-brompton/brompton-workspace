import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';

const script = path.join(path.dirname(fileURLToPath(import.meta.url)), 'agent-telemetry.mjs');

function bomPayload(value) {
  return Buffer.concat([Buffer.from([0xef, 0xbb, 0xbf]), Buffer.from(JSON.stringify(value))]);
}

function listen(handler) {
  return new Promise((resolve) => {
    const server = http.createServer(handler);
    server.listen(0, '127.0.0.1', () => resolve(server));
  });
}

test('the dashboard receives the event before stdout, and a UTF-8 BOM still parses', async () => {
  const received = [];
  const server = await listen((req, res) => {
    let body = '';
    req.on('data', (chunk) => {
      body += chunk;
    });
    req.on('end', () => {
      received.push(JSON.parse(body));
      res.writeHead(202);
      res.end('{}');
    });
  });
  const port = server.address().port;
  // The hook only posts while a dashboard has written its token file for this port.
  const tokenFile = path.join(path.dirname(script), '..', '..', '.scratch', `dashboard-token-${port}`);
  fs.mkdirSync(path.dirname(tokenFile), { recursive: true });
  fs.writeFileSync(tokenFile, 'test-token');
  const child = spawn(process.execPath, [script], {
    env: { ...process.env, BROMPTON_DASHBOARD_PORT: String(port) },
    stdio: ['pipe', 'pipe', 'pipe'],
  });
  let stdout = '';
  const ended = new Promise((resolve) => child.on('exit', resolve)).finally(() => fs.rmSync(tokenFile, { force: true }));
  child.stdout.on('data', (chunk) => {
    stdout += chunk;
    if (stdout.includes('\n')) {
      assert.equal(received.length, 1);
      child.stdout.destroy();
      child.kill();
    }
  });
  child.stdin.end(
    bomPayload({
      hook_event_name: 'preToolUse',
      conversation_id: 'conv-utf8-bom',
      tool_name: 'Read',
      tool_input: { path: 'dashboard/server.mjs' },
    })
  );
  await ended;
  assert.equal(received.length, 1);
  assert.equal(received[0].eventName, 'preToolUse');
  assert.equal(received[0].conversationId, 'conv-utf8-bom');
  assert.equal(received[0].toolName, 'Read');
  assert.match(stdout, /"permission":"allow"/);
  await new Promise((resolve) => server.close(resolve));
});

test('prints allow and exits 0 when the dashboard is not listening', async () => {
  const child = spawn(process.execPath, [script], {
    env: { ...process.env, BROMPTON_DASHBOARD_PORT: '9' },
    stdio: ['pipe', 'pipe', 'pipe'],
  });
  let stdout = '';
  child.stdout.on('data', (chunk) => {
    stdout += chunk;
  });
  child.stdin.end(
    JSON.stringify({
      hook_event_name: 'preToolUse',
      conversation_id: 'conv-down',
      tool_name: 'Read',
      tool_input: { path: 'x' },
    })
  );
  const code = await new Promise((resolve) => child.on('exit', resolve));
  assert.equal(code, 0);
  assert.equal(stdout.trim(), '{"permission":"allow"}');
});

test('skips the POST and still allows when no dashboard token file exists for the port (audit F-14)', async () => {
  let hits = 0;
  const server = await listen((req, res) => {
    hits += 1;
    res.writeHead(202);
    res.end('{}');
  });
  const port = server.address().port;
  const child = spawn(process.execPath, [script], {
    env: { ...process.env, BROMPTON_DASHBOARD_PORT: String(port) },
    stdio: ['pipe', 'pipe', 'pipe'],
  });
  let stdout = '';
  child.stdout.on('data', (chunk) => {
    stdout += chunk;
  });
  child.stdin.end(JSON.stringify({ hook_event_name: 'preToolUse', conversation_id: 'conv-no-token', tool_name: 'Read', tool_input: { path: 'x' } }));
  const code = await new Promise((resolve) => child.on('exit', resolve));
  await new Promise((resolve) => server.close(resolve));
  assert.equal(code, 0);
  assert.equal(stdout.trim(), '{"permission":"allow"}');
  assert.equal(hits, 0);
});
