// DASH-3 Phase 2 mutant check: each mutant removes or flips one new allow/ask line in
// dashboard/chat-service.mjs; the test file must fail with it, and the file is always restored.
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../..');
const FILE = path.join(ROOT, 'dashboard', 'chat-service.mjs');
const original = fs.readFileSync(FILE, 'utf8');

const MUTANTS = [
  ['ide never auto-allows', "if (!profile?.runMode) return null; // an ide chat", '// mutant'],
  ['no auto-allow in Plan', "if (permissionMode === 'plan') return null;", ''],
  ['ask rule / blocked path', 'if (opts.matchedAskRule || opts.blockedPath) return null;', ''],
  ['hook ask reaches developer', "if (opts.decisionReasonType && opts.decisionReasonType !== 'other') return null;", ''],

  ['callback agrees with hook', 'if (!rel || !assessWorkspaceWrite(rel, profile.runMode).allowed) return null;', 'if (!rel) return null;'],
  ['root prefix match', '.find((dir) => rel.startsWith(dir))', '.find(() => true)'],
  ['shell metacharacters', 'if (!cmd || SHELL_META.test(cmd) || SHELL_RISKY_ARGS.test(cmd)) return null;', 'if (!cmd) return null;'],
  ['risky git args', '|| SHELL_RISKY_ARGS.test(cmd)', ''],
  ['whole-word command', "(?:\\\\s|$)`", '`'],
  ['callback uses the rule', 'if (why) {', 'if (false) {'],
  ['roots the hook refuses', 'if (!assessWorkspaceWrite(`${root}x`, runMode).allowed) {', 'if (false) {'],
  ['ship needs a ticket', "if (checked.profile.runMode === 'ship' && !ticketId)", 'if (false)'],
  ['ide chat takes no ticket', 'if (ticketId && !checked.profile.runMode)', 'if (false)'],
  ['resume keeps the profile', 'if (was.profile !== checked.profile.id || (was.ticket || null) !== ticketId) {', 'if (false) {'],
  ['session recorded', 'sessionProfiles.set(chat.sessionId,', 'void (chat.sessionId,'],
  ['run mode in env', 'if (scope.runMode) env.BROMPTON_RUN_MODE = scope.runMode;', ''],
  ['panel marker in env', "env.BROMPTON_CHAT_PANEL = '1';", ''],
  ['agents refuse permissionMode', "const AGENT_KEYS = new Set(['description',", "const AGENT_KEYS = new Set(['permissionMode', 'mcpServers', 'description',"],
  ['rewind keeps ticket', 'permissionMode: chat.permissionMode, ticket: chat.ticket,', 'permissionMode: chat.permissionMode,'],
];

let survived = 0;
try {
  for (const [name, from, to] of MUTANTS) {
    if (!original.includes(from)) {
      console.log(`?? ${name}: pattern not found`);
      survived += 1;
      continue;
    }
    fs.writeFileSync(FILE, original.replace(from, to));
    const run = spawnSync(process.execPath, ['--test', '--test-timeout=20000', 'dashboard/chat-service.test.mjs'], { cwd: ROOT, encoding: 'utf8', timeout: 150000 });
    const failed = /# fail [1-9]/.test(run.stdout) || run.status !== 0;
    if (!failed) survived += 1;
    console.log(`${failed ? 'killed  ' : 'SURVIVED'} ${name}`);
  }
} finally {
  fs.writeFileSync(FILE, original);
}
console.log(survived ? `${survived} mutant(s) survived` : 'all mutants killed');
