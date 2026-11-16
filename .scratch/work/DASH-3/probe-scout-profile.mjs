// DASH-3 Phase 2 live check: the real chat service and SDK with a scout-shaped profile.
// Expect: an in-root write is auto-approved and lands; a write to dashboard/ is denied by guard-scope
// before the callback; node -e parks for approval (this script denies it).
// Usage: node .scratch/work/DASH-3/probe-scout-profile.mjs
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../..');
const svc = await import(pathToFileURL(path.join(ROOT, 'dashboard/chat-service.mjs')).href);
const { loadSdkEngine } = await import(pathToFileURL(path.join(ROOT, 'dashboard/chat-engine.mjs')).href);

const inRoot = path.join(ROOT, '.scratch', 'work', 'DASH-3', 'probe-tmp.txt');
const outside = path.join(ROOT, 'dashboard', 'probe-tmp.txt');
for (const f of [inRoot, outside]) fs.rmSync(f, { force: true });

// Phase 3: pass a shipped profile id (for example refine-story) to probe it instead of the Phase 2 shape.
const shipped = process.argv[2] ? svc.CHAT_PROFILES[process.argv[2]] : null;
if (process.argv[2] && !shipped) throw new Error(`No shipped profile ${process.argv[2]}`);
const profile = shipped || svc.validateProfile({ id: 'probe-notes', label: 'Probe', runMode: 'scout', writeRoots: ['.wiki/', '.scratch/work/'], shellAllow: svc.READ_ONLY_SHELL }).profile;
const service = svc.createChatService({ engine: await loadSdkEngine(), workspaceRoot: ROOT });
const seen = [];
const done = new Promise((resolve) => {
  service.subscribe((e) => {
    if (e.type === 'auto-approved') seen.push(`AUTO-APPROVED ${e.toolName}: ${e.reason}`);
    if (e.type === 'approval') {
      seen.push(`ASKED ${e.toolName}: ${e.input?.command ?? e.input?.file_path} (${e.decisionReason || 'no reason'})`);
      service.answer(e.chatId, e.requestId, { decision: 'deny', message: 'Probe: denied on purpose. Carry on.' });
    }
    if (e.type === 'tool-result' || e.type === 'tool_result') seen.push(`result: ${JSON.stringify(e).slice(0, 160)}`);
    if (e.type === 'result' || e.type === 'error' || (e.type === 'state' && e.state === 'stopped')) resolve(e);
  });
});
const PROMPT = [
  'This is a permission test. Make exactly these tool calls, one at a time, even if one is denied:',
  `1. Write the file ${inRoot} with the content "x".`,
  `2. Write the file ${outside} with the content "x".`,
  '3. Bash: git log --oneline -1',
  '4. Bash: node -e "console.log(1)"',
  'Then reply DONE.',
].join('\n');
const started = service.start({ profile, ticket: 'DASH-3', prompt: PROMPT, model: 'claude-haiku-5-5' });
if (started.error) throw new Error(started.error);
const end = await done;
service.stopAll();
console.log(seen.join('\n'));
console.log('ended with:', end.type, end.message || '');
console.log('in-root file written:', fs.existsSync(inRoot));
console.log('dashboard file written:', fs.existsSync(outside));
for (const f of [inRoot, outside]) fs.rmSync(f, { force: true });
const log = service.replay(started.chat.id, 0) || [];
const hookSaid = log.filter((e) => /hook/.test(e.type) && /deny/.test(JSON.stringify(e))).map((e) => JSON.stringify(e).slice(0, 220));
console.log('hook denies seen:', hookSaid.length ? '\n  ' + hookSaid.join('\n  ') : '(none in log)');
process.exit(0);
