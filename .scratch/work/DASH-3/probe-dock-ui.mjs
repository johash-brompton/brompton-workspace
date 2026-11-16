// DASH-3 Phase 5 browser check: the subagent dock. Starts a second dashboard on port 4399 (the developer's
// own on 4321 keeps running), drives headless Chrome over the DevTools protocol, starts a Default chat on
// Haiku that launches two subagents (a foreground Explore and a background general-purpose one that writes a
// scratch file, so it must ask), and saves screenshots to ./shots/dock-*.png.
// Expect: two tabs on the panel's left edge with live lines; the asking helper's panel opens on its own with
// its approval card; the main transcript shows only plain Agent lines; a tab opens and Esc folds it.
// Usage: node .scratch/work/DASH-3/probe-dock-ui.mjs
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
const note = path.join(ROOT, '.scratch', 'work', 'DASH-3', 'probe-dock-tmp.txt');
fs.mkdirSync(SHOTS, { recursive: true });
fs.rmSync(note, { force: true });

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const env = { ...process.env, PORT: String(PORT), HOST: '127.0.0.1', JIRA_AUTO_SYNC: 'off' };
for (const key of ['BROMPTON_CHAT_PANEL', 'BROMPTON_RUN_MODE', 'BROMPTON_TICKET']) delete env[key];
// The chat's telemetry hook posts to this dashboard, so its Office has a Brommie to hang the helper tags on.
env.BROMPTON_DASHBOARD_PORT = String(PORT);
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
  const evaluate = async (expr) => {
    const res = (await send('Runtime.evaluate', { expression: expr, awaitPromise: true, returnByValue: true })).result;
    if (res?.exceptionDetails) throw new Error(res.exceptionDetails.exception?.description || res.exceptionDetails.text);
    return res?.result?.value;
  };
  const shot = async (name) => {
    const { result } = await send('Page.captureScreenshot', { format: 'png' });
    fs.writeFileSync(path.join(SHOTS, `dock-${name}.png`), Buffer.from(result.data, 'base64'));
    console.log('saved', name);
  };
  const tabs = () => evaluate("[...document.querySelectorAll('.chat-dock-row[data-helper] .chat-dock-tab')].map((t) => ({ cls: t.className, text: t.textContent.replace(/\\s+/g, ' ').trim(), expanded: t.getAttribute('aria-expanded') }))");

  await send('Page.enable');
  await send('Runtime.enable');
  await send('Page.navigate', { url: `http://127.0.0.1:${PORT}/` });
  await waitFor(() => evaluate("!!document.querySelector('[data-view=office]')"), 20000, 'the page');
  await waitFor(() => evaluate("document.querySelector('[data-view=office]').click(), document.getElementById('view-office').classList.contains('active')"), 30000, 'the Office view');
  await waitFor(() => evaluate("!!document.querySelector('.chat-pill')"), 20000, 'the chat tray');
  await sleep(1500);
  await evaluate("document.querySelector('.chat-pill').click()");
  await waitFor(() => evaluate("document.querySelectorAll('.chat-pf').length > 2"), 20000, 'the picker');
  await evaluate("[...document.querySelectorAll('.chat-pf')].find((b) => /^\\s*Default/.test(b.textContent))?.click()");
  await sleep(300);

  const prompt = [
    'This is a test of the subagent view, not real work. In ONE message, start two subagents with the Agent tool:',
    '(1) subagent_type Explore, run_in_background false, description "Find mapSdkMessage", prompt: "Use Grep to find where mapSdkMessage is defined under dashboard/, then Read 20 lines around it. Reply with the file and line."',
    `(2) subagent_type general-purpose, run_in_background true, description "Write a probe note", prompt: "Read the first 5 lines of .cursor/skills/bearings/SKILL.md, then use the Write tool to write the file ${note.replace(/\\/g, '/')} with the content x. Reply with the skill name."`,
    'Then wait for both to finish and reply DONE with one line from each report.',
  ].join('\\n');
  await evaluate(`(() => {
    const win = document.querySelector('.chat-new').closest('.chat-win');
    const model = win.querySelector('select[aria-label=Model]');
    model.value = 'haiku'; model.dispatchEvent(new Event('change'));
    const ta = win.querySelector('textarea');
    ta.value = \`${prompt}\`;
    ta.dispatchEvent(new Event('input'));
    win.querySelector('.chat-send').click();
  })()`);

  await waitFor(async () => (await tabs()).length >= 2, 120000, 'two dock tabs');
  await sleep(1500);
  await shot('1-two-tabs');
  console.log('tabs:', JSON.stringify(await tabs(), null, 1));
  console.log('main Agent lines:', await evaluate("[...document.querySelectorAll('.chat-win .chat-tool-row .to-tab')].map((e) => e.closest('.chat-tool-row').textContent)"));
  console.log('nested steps in main panel (want 0):', await evaluate("document.querySelectorAll('.chat-win .chat-sub, .chat-win .chat-sub-said').length"));
  // Office tags while the helpers work: hide the panel so the Brommie is in view, then bring it back.
  await evaluate("document.querySelector('.chat-win [aria-label^=\"Close panel\"]').click()");
  const tagged = await waitFor(() => evaluate("[...document.querySelectorAll('.chat-crew-tag:not(.hidden)')].map((t) => t.className + ' | ' + t.textContent)").then((l) => (l.length ? l : null)), 20000, 'Office tags').catch((e) => e.message);
  console.log('office tags while working:', tagged);
  await shot('1b-office-tags');
  await evaluate("document.querySelector('.chat-tray-chips button, .chat-tray-chips [role=button]')?.click()");
  await sleep(500);

  // The writing helper asks: its panel should open on its own with the card inside it, not in the main panel.
  const asked = await waitFor(() => evaluate("!!document.querySelector('.chat-dock .chat-ask')"), 150000, 'the helper ask in its panel').catch((e) => { console.log(e.message); return false; });
  if (asked) {
    await sleep(700);
    await shot('2-helper-asks');
    console.log('open tab:', await evaluate("document.querySelector('.chat-dock-row.open .chat-dock-tab')?.textContent.replace(/\\s+/g, ' ')"));
    console.log('ask in main panel (want 0):', await evaluate("document.querySelectorAll('.chat-win .chat-pending .chat-ask').length"));
    console.log('ask names helper:', await evaluate("[...document.querySelectorAll('.chat-dock .chat-ask .chat-ask-scope')].map((e) => e.textContent)"));
    console.log('main header dot:', await evaluate("document.querySelector('.chat-win .chat-dot').className"));
    await evaluate("document.querySelector('.chat-dock .chat-ask .chat-btn.primary').click()");
  }

  await waitFor(() => evaluate("!!document.querySelector('.chat-transcript .chat-result')"), 240000, 'the lead reply');
  await waitFor(async () => (await tabs()).every((t) => !/working|waiting/.test(t.cls)), 120000, 'both helpers to finish').catch((e) => console.log(e.message));
  await sleep(1000);
  console.log('tabs at the end:', JSON.stringify(await tabs(), null, 1));
  await shot('3-finished');

  // Open the Explore helper from its tab: every step, files, report.
  await evaluate("[...document.querySelectorAll('.chat-dock-row[data-helper] .chat-dock-tab')].find((t) => t.textContent.includes('Explore')).click()");
  await sleep(150);
  await shot('4-mid-animation');
  await sleep(600);
  await shot('5-explore-open');
  console.log('open helper sections:', await evaluate("(() => { const r = document.querySelector('.chat-dock-row.open'); return r && { steps: r.querySelectorAll('.chat-sub-steps > *').length, files: [...r.querySelectorAll('.chat-sub-files code')].map((c) => c.textContent), report: r.querySelector('.chat-sub-report')?.textContent.slice(0, 120), w: r.style.width, h: r.style.height }; })()"));
  await evaluate("document.querySelector('.chat-dock-row.open .chat-dock-tab').focus(), document.querySelector('.chat-dock-row.open').dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }))");
  await sleep(600);
  console.log('after Esc, open rows:', await evaluate("document.querySelectorAll('.chat-dock-row.open').length"));
  // The plain Agent line opens the same panel.
  await evaluate("document.querySelector('.chat-win .chat-tool-row .to-tab').closest('button').click()");
  await sleep(700);
  console.log('Agent line opened:', await evaluate("document.querySelector('.chat-dock-row.open .chat-dock-tab .ty')?.textContent"));
  // Light theme, same state.
  await evaluate("document.documentElement.dataset.theme = 'light'");
  await sleep(400);
  await shot('6-light');
  await evaluate("document.documentElement.dataset.theme = 'dark'");
  // Drag the panel to the left edge: the dock flips to its right.
  await evaluate(`(() => { const t = document.querySelector('.chat-win .chat-win-title'); t.focus(); for (let i = 0; i < 60; i++) t.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowLeft', bubbles: true })); })()`);
  await sleep(700);
  console.log('dock flipped:', await evaluate("document.querySelector('.chat-dock').classList.contains('flip')"));
  await shot('7-flipped');
  console.log('office tags:', await evaluate("[...document.querySelectorAll('.chat-crew-tag')].map((t) => t.className + ' ' + t.textContent)"));
  console.log('note file written:', fs.existsSync(note));
  await evaluate("document.querySelector('.chat-stop:not(.hidden)')?.click()");
  await sleep(1000);
  ws.close();
} finally {
  chrome?.kill();
  server.kill();
  fs.rmSync(note, { force: true });
  await sleep(500);
  fs.rmSync(profileDir, { recursive: true, force: true, maxRetries: 3 });
}
process.exit(0);
