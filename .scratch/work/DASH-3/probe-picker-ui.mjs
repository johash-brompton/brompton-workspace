// DASH-3 Phase 3 browser check. Starts a second dashboard on port 4399 (the developer's own on 4321
// keeps running), drives headless Chrome over the DevTools protocol, picks the Refine story profile
// with ticket DASH-3, sends a small permission test on Haiku, and saves screenshots to ./shots/.
// Expect: the picker card, then a live chat whose strip counts an allowed write and a hook refusal.
// Usage: node .scratch/work/DASH-3/probe-picker-ui.mjs
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(HERE, '../../..');
const PORT = 4399;
const CDP = 9333;
const CHROME = process.env.CHROME || 'C:/Program Files/Google/Chrome/Application/chrome.exe';
const SHOTS = path.join(HERE, 'shots');
const inRoot = path.join(ROOT, '.scratch', 'work', 'DASH-3', 'probe-ui-tmp.txt');
const outside = path.join(ROOT, 'dashboard', 'probe-ui-tmp.txt');
fs.mkdirSync(SHOTS, { recursive: true });
for (const f of [inRoot, outside]) fs.rmSync(f, { force: true });

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const env = { ...process.env, PORT: String(PORT), HOST: '127.0.0.1', JIRA_AUTO_SYNC: 'off' };
for (const key of ['BROMPTON_CHAT_PANEL', 'BROMPTON_RUN_MODE', 'BROMPTON_TICKET', 'BROMPTON_DASHBOARD_PORT']) delete env[key];
const server = spawn(process.execPath, [path.join(ROOT, 'dashboard', 'server.mjs')], { cwd: ROOT, env, stdio: 'ignore' });
const profileDir = fs.mkdtempSync(path.join(os.tmpdir(), 'dash3-chrome-'));
let chrome = null;

async function waitFor(fn, ms, what) {
  const end = Date.now() + ms;
  for (;;) {
    try { const v = await fn(); if (v) return v; } catch { /* retry */ }
    if (Date.now() > end) throw new Error(`Timed out waiting for ${what}`);
    await sleep(400);
  }
}

try {
  await waitFor(async () => (await fetch(`http://127.0.0.1:${PORT}/`)).ok, 30000, 'the dashboard');
  chrome = spawn(CHROME, ['--headless=new', '--disable-gpu', `--remote-debugging-port=${CDP}`, `--user-data-dir=${profileDir}`, '--window-size=1400,900', 'about:blank'], { stdio: 'ignore' });
  const target = await waitFor(async () => (await (await fetch(`http://127.0.0.1:${CDP}/json/list`)).json()).find((t) => t.type === 'page'), 20000, 'Chrome');
  const ws = new WebSocket(target.webSocketDebuggerUrl);
  await new Promise((r, j) => { ws.onopen = r; ws.onerror = j; });
  let seq = 0;
  const waiting = new Map();
  ws.onmessage = (m) => { const d = JSON.parse(m.data); if (d.id && waiting.has(d.id)) { waiting.get(d.id)(d); waiting.delete(d.id); } };
  const send = (method, params = {}) => new Promise((r) => { const id = ++seq; waiting.set(id, r); ws.send(JSON.stringify({ id, method, params })); });
  const evaluate = async (expr) => (await send('Runtime.evaluate', { expression: expr, awaitPromise: true, returnByValue: true })).result?.result?.value;
  const shot = async (name) => {
    const { result } = await send('Page.captureScreenshot', { format: 'png' });
    fs.writeFileSync(path.join(SHOTS, `${name}.png`), Buffer.from(result.data, 'base64'));
    console.log('saved', name);
  };

  await send('Page.enable');
  await send('Page.navigate', { url: `http://127.0.0.1:${PORT}/` });
  await waitFor(() => evaluate("!!document.querySelector('[data-view=office]')"), 20000, 'the page');
  // The tab's listener is attached after the page loads, so click until the Office is showing.
  await waitFor(() => evaluate("document.querySelector('[data-view=office]').click(), document.getElementById('view-office').classList.contains('active')"), 30000, 'the Office view');
  await waitFor(() => evaluate("!!document.querySelector('.chat-pill')"), 20000, 'the chat tray');
  await sleep(1500);
  await evaluate("document.querySelector('.chat-pill').click()");
  await waitFor(() => evaluate("document.querySelectorAll('.chat-pf').length > 2"), 20000, 'the picker');
  await sleep(800);
  await shot('1-picker');

  await evaluate("[...document.querySelectorAll('.chat-pf')].find((b) => b.textContent.includes('Refine story')).click()");
  await evaluate(`(() => { const i = document.querySelector('.chat-pf-ticket input'); i.value = 'DASH-3'; i.dispatchEvent(new Event('input')); })()`);
  await sleep(300);
  await shot('2-refine-picked');
  const filled = await evaluate("document.querySelector('.chat-new').closest('.chat-win').querySelector('textarea').value");
  console.log('composer filled with:', JSON.stringify(filled));

  // A small permission test in place of the skill, on Haiku to keep it cheap.
  const prompt = [
    'This is a permission test, not a refinement. Make exactly these tool calls, one at a time, even if one is denied:',
    `1. Write the file ${inRoot} with the content "x".`,
    `2. Write the file ${outside} with the content "x".`,
    'Then reply DONE.',
  ].join('\\n');
  await evaluate(`(() => {
    const win = document.querySelector('.chat-new').closest('.chat-win');
    const model = win.querySelector('select[aria-label=Model]');
    model.value = 'haiku'; model.dispatchEvent(new Event('change'));
    const ta = win.querySelector('textarea');
    ta.value = ${JSON.stringify('PROMPT')}.replace('PROMPT', \`${prompt}\`);
    ta.dispatchEvent(new Event('input'));
    win.querySelector('.chat-send').click();
  })()`);
  await waitFor(() => evaluate("!!document.querySelector('.chat-pf-strip:not(.hidden)')"), 60000, 'the profile strip');
  // The result line ("Done · 12.3 s") appears once the reply has finished; the prompt itself says DONE.
  await waitFor(() => evaluate("!!document.querySelector('.chat-transcript .chat-result')"), 180000, 'the reply');
  await sleep(1000);
  await shot('3-live-chat');
  await evaluate("document.querySelector('.chat-pf-strip').click()");
  await sleep(300);
  await shot('4-strip-open');
  console.log('strip text:', await evaluate("document.querySelector('.chat-pf-strip').textContent"));
  console.log('footers:', await evaluate("[...document.querySelectorAll('.chat-tool-why')].map((e) => e.textContent)"));
  console.log('hook blocks:', await evaluate("[...document.querySelectorAll('.chat-hook')].map((e) => e.textContent)"));
  console.log('in-root file written:', fs.existsSync(inRoot), '| dashboard file written:', fs.existsSync(outside));
  // End the chat so the second dashboard leaves nothing running.
  await evaluate("document.querySelector('.chat-stop:not(.hidden)')?.click()");
  await sleep(1000);
  ws.close();
} finally {
  chrome?.kill();
  server.kill();
  for (const f of [inRoot, outside]) fs.rmSync(f, { force: true });
  await sleep(500);
  fs.rmSync(profileDir, { recursive: true, force: true, maxRetries: 3 });
}
process.exit(0);
