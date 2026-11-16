// DASH-3 D12 to D14 mutant check: each mutant flips or removes one new default, permission-mode,
// fallback or usage line; that file's test suite must fail with it, and every file is restored.
// Usage: node .scratch/work/DASH-3/mutants-d12-d14.mjs
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../..');
const SERVICE = ['dashboard/chat-service.mjs', 'dashboard/chat-service.test.mjs'];
const MODEL = ['dashboard/public/office/chat-model.js', 'dashboard/chat-panels.test.mjs'];

// Replacement texts avoid `$`, because String.replace reads `$` patterns in them.
const MUTANTS = [
  // D12
  [SERVICE, 'default model is Sonnet 5.5', "export const DEFAULT_CHAT_MODEL = 'claude-sonnet-5-5';", "export const DEFAULT_CHAT_MODEL = 'opus';"],
  [SERVICE, 'default effort is medium', "export const DEFAULT_CHAT_EFFORT = 'medium';", "export const DEFAULT_CHAT_EFFORT = 'high';"],
  [SERVICE, 'engine falls back to the default model', 'model: model || profile.model || DEFAULT_CHAT_MODEL,', 'model: model || profile.model || undefined,'],
  [SERVICE, 'engine always sets an effort', 'options.effort = effort || profile.effort || DEFAULT_CHAT_EFFORT;', 'if (effort) options.effort = effort;'],
  [SERVICE, 'profile effort reaches the engine', 'options.effort = effort || profile.effort || DEFAULT_CHAT_EFFORT;', 'options.effort = effort || DEFAULT_CHAT_EFFORT;'],
  [SERVICE, 'chat records its real model', 'model: picked.settings.model || checked.profile.model || DEFAULT_CHAT_MODEL,', 'model: picked.settings.model || checked.profile.model,'],
  [SERVICE, 'chat records its real effort', 'effort: picked.settings.effort || checked.profile.effort || DEFAULT_CHAT_EFFORT,', 'effort: picked.settings.effort || null,'],
  [SERVICE, 'summary gives the effort', 'effort: profile.effort || DEFAULT_CHAT_EFFORT,\n    permissionMode', 'effort: null,\n    permissionMode'],
  [SERVICE, 'profile effort validated', "if (profile.effort != null && !CHAT_EFFORTS.has(String(profile.effort))) return", 'if (false) return'],
  // D13
  [SERVICE, 'auto is the default mode', "export const DEFAULT_CHAT_MODE = 'auto';", "export const DEFAULT_CHAT_MODE = 'default';"],
  [SERVICE, 'profiles may use auto', "new Set(['default', 'auto', 'plan', 'dontAsk'])", "new Set(['default', 'plan', 'dontAsk'])"],
  [SERVICE, 'switcher offers auto', "new Set(['auto', 'default', 'plan'])", "new Set(['default', 'plan'])"],
  [SERVICE, 'switcher refuses bypass (unchanged)', "new Set(['auto', 'default', 'plan'])", "new Set(['auto', 'default', 'plan', 'bypassPermissions'])"],
  [SERVICE, 'ship profile refuses auto', "if (mode === 'auto' && profile.runMode === 'ship') return", 'if (false) return'],
  [SERVICE, 'ship start refuses auto', "if (picked.settings.permissionMode === 'auto' && checked.profile.runMode === 'ship') return", 'if (false) return'],
  [SERVICE, 'ship switch refuses auto', "if (s.permissionMode === 'auto' && chat.profile.runMode === 'ship') return", 'if (false) return'],
  [SERVICE, 'unsupported model falls back', 'if (autoModeSupport(models, model) === false) fallBackToAsk(', 'if (false) fallBackToAsk('],
  [SERVICE, 'model list matched by value', 'return hit.supportsAutoMode === true;', 'return hit.supportsAutoMode !== false;'],
  [SERVICE, 'fallback sets Ask', "    chat.permissionMode = 'default';\n    chat.modeNote = why;", '    chat.modeNote = why;'],
  [SERVICE, 'init in Ask falls back', "const refused = chat.permissionMode === 'auto' && event.permissionMode === 'default';", 'const refused = false;'],
  [SERVICE, 'manual mode change clears the note', '      chat.permissionMode = s.permissionMode;\n      chat.modeNote = null;', '      chat.permissionMode = s.permissionMode;'],
  [SERVICE, 'plan remembers the mode before it', "if (s.permissionMode === 'plan' && chat.permissionMode !== 'plan') chat.modeBeforePlan = chat.permissionMode;", ''],
  // D14
  [SERVICE, 'result carries tokens', 'tokens: usageTotals(msg.modelUsage),', 'tokens: null,'],
  [SERVICE, 'cache reads counted', 't.cacheRead += Number(u?.cacheReadInputTokens) || 0;', ''],
  [SERVICE, 'chat keeps the latest usage', 'chat.usage = { costUsd: event.costUsd, tokens: event.tokens };', ''],
  [SERVICE, 'session usage stored', 'if (chat.sessionId) sessionUsage.set(chat.sessionId, chat.usage);', ''],
  [SERVICE, 'history gives the usage', 'usage: sessionUsage.get(info.sessionId),', 'usage: null,'],
  [MODEL, 'switcher starts on Sonnet 5.5', "{ value: 'claude-sonnet-5-5', label: 'Sonnet 5.5' },", "{ value: null, label: 'Default model' },"],
  [MODEL, 'no default effort entry', "export const EFFORT_CHOICES = Object.freeze(['low',", "export const EFFORT_CHOICES = Object.freeze([null, 'low',"],
  [MODEL, 'auto offered first', "  { value: 'auto', label: 'Auto',", "  { value: 'auto-x', label: 'Auto',"],
  [MODEL, 'settings keep the note', 'modeNote: ev.modeNote || null };', 'modeNote: null };'],
  [MODEL, 'result keeps the usage', 'usage: { costUsd: typeof ev.costUsd ===', 'usageX: { costUsd: typeof ev.costUsd ==='],
  [MODEL, 'usage line shows tokens', 'if (usage.tokens && Number(usage.tokens.total) > 0) parts.push(', 'if (false) parts.push('],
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
    fs.writeFileSync(abs, original.replace(from, () => to));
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
