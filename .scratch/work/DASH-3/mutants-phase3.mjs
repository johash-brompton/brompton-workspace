// DASH-3 Phase 3 mutant check: each mutant removes or flips one new line in the server profiles or
// the transcript model; that file's test suite must fail with it, and every file is always restored.
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../..');
const SERVICE = ['dashboard/chat-service.mjs', 'dashboard/chat-service.test.mjs'];
const MODEL = ['dashboard/public/office/chat-model.js', 'dashboard/chat-panels.test.mjs'];

const MUTANTS = [
  [SERVICE, 'ticket rule per run mode', "ticket: mode === 'ship' ? 'required' : mode ? 'optional' : 'none',", "ticket: 'optional',"],
  [SERVICE, 'no boundary without a run mode', 'boundary: mode ? {', 'boundary: true ? {'],
  [SERVICE, 'ticket folders only', 'e.isDirectory() && TICKET_ID.test(e.name)', 'e.isDirectory()'],
  [SERVICE, 'ticket folders newest first', '.sort((a, b) => b.at - a.at ||', '.sort((a, b) => a.at - b.at ||'],
  [SERVICE, 'history gives the profile', "profile: was?.profile || 'default',", "profile: 'default',"],
  [SERVICE, 'history gives the ticket', 'ticket: was?.ticket || null,', 'ticket: null,'],
  [SERVICE, 'config roots stay inside the hook', "const CONFIG_ROOTS = ['.cursor/', '.wiki/', '.scratch/'];", "const CONFIG_ROOTS = ['.cursor/', '.wiki/', '.scratch/', '.claude/'];"],
  [SERVICE, 'note roots stay D2', "const NOTE_ROOTS = ['.wiki/', '.scratch/work/'];", "const NOTE_ROOTS = ['.wiki/', '.scratch/'];"],
  [SERVICE, 'profiles use the D4 list', 'shellAllow: Object.freeze([...READ_ONLY_SHELL]),', 'shellAllow: Object.freeze([]),'],
  [MODEL, 'early allow picked up', 'if (early) {', 'if (false) {'],
  [MODEL, 'early allow kept', 'if (at == null) return ev.toolUseId ? { ...t, gate, autoAllowed: { ...t.autoAllowed, [ev.toolUseId]: reason } } : { ...t, gate };', 'if (at == null) return { ...t, gate };'],
  [MODEL, 'allowed counted', 'allowed: t.gate.allowed + 1', 'allowed: t.gate.allowed'],
  [MODEL, 'asked counted once', "const isNew = ev.type === 'approval' && !t.pending.some((p) => p.requestId === ev.requestId);", 'const isNew = true;'],
  [MODEL, 'only denies count as refused', "if (ev.decision === 'deny' || ev.decision === 'block') t =", 'if (true) t ='],
  [MODEL, 'started keeps the ticket', 'ticket: ev.ticket ? String(ev.ticket) : null', 'ticket: null'],
];

const originals = new Map();
let survived = 0;
try {
  for (const [[file, spec], name, from, to] of MUTANTS) {
    const abs = path.join(ROOT, file);
    if (!originals.has(abs)) originals.set(abs, fs.readFileSync(abs, 'utf8'));
    const original = originals.get(abs);
    if (!original.includes(from)) {
      console.log(`?? ${name}: pattern not found`);
      survived += 1;
      continue;
    }
    fs.writeFileSync(abs, original.replace(from, to));
    const run = spawnSync(process.execPath, ['--test', '--test-timeout=20000', spec], { cwd: ROOT, encoding: 'utf8', timeout: 150000 });
    fs.writeFileSync(abs, original);
    const failed = /# fail [1-9]/.test(run.stdout) || run.status !== 0;
    if (!failed) survived += 1;
    console.log(`${failed ? 'killed  ' : 'SURVIVED'} ${name}`);
  }
} finally {
  for (const [abs, text] of originals) fs.writeFileSync(abs, text);
}
console.log(survived ? `${survived} mutant(s) survived` : 'all mutants killed');
