// DASH-3 Phase 4 mutant check: each mutant flips or removes one line of the ship repository limit, the ship
// auto-allow or the DevOps start gate; that file's test suite must fail with it, and every file is restored.
// Usage: node .scratch/work/DASH-3/mutants-phase4.mjs
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../..');
const SHIP = ['scripts/hooks/ship-scope.mjs', 'scripts/hooks/ship-scope.test.mjs'];
const GUARD = ['scripts/hooks/guard-scope.mjs', 'scripts/hooks/ship-scope.test.mjs'];
const SERVICE = ['dashboard/chat-service.mjs', 'dashboard/chat-service.test.mjs'];

// Replacement texts avoid the dollar sign, because String.replace reads it as a pattern.
const MUTANTS = [
  [SHIP, 'a path outside every repo is skipped', 'if (!where) return null;', 'if (!where) return { allowed: false, reason: "x" };'],
  [SHIP, 'no ticket is refused', 'if (!ticket) {', 'if (false) {'],
  [SHIP, 'no manifest is refused', 'if (!repos) {', 'if (false) {'],
  [SHIP, 'untargeted repo is refused', 'if (!repos.includes(where.repo)) {', 'if (false) {'],
  [SHIP, 'ticket id is validated', 'if (!TICKET.test(id)) return null;', ''],
  [SHIP, 'empty target list is refused', 'return repos.length ? repos : null;', 'return repos;'],
  [SHIP, 'non-array target list is refused', 'Array.isArray(list) ? list.filter', 'list ? [].concat(list).filter'],
  [GUARD, 'guard-scope applies the ship limit', "if (mode === 'ship') {", 'if (false) {'],
  [GUARD, 'guard-scope denies on the verdict', 'if (shipped && !shipped.allowed) return deny(shipped.reason);', ''],
  [SERVICE, 'ship callback branch is used', 'if (profile.runMode === \'ship\') return shipAutoAllow(raw, root, ticket);', ''],
  [SERVICE, 'ship notes folder is the ticket\'s own', 'rel.startsWith(`.scratch/work/${ticket}/`)', 'rel.startsWith(`.scratch/work/`)'],
  [SERVICE, 'ship checks the target repo', 'if (!verdict?.allowed) return null;', ''],
  [SERVICE, 'ship checks the branch', 'if (!branch.startsWith(`feature/${ticket}-`)) return null;', ''],
  [SERVICE, 'ship branch must name this ticket', 'branch.startsWith(`feature/${ticket}-`)', "branch.startsWith('feature/')"],
  [SERVICE, 'ship callback gets the chat ticket', 'permissionMode: chat.permissionMode, ticket: chat.ticket }', 'permissionMode: chat.permissionMode }'],
  [SERVICE, 'ship mounts the target repos', "if (profile.runMode === 'ship' && ticket) {", 'if (false) {'],
  [SERVICE, 'mount lists only existing dirs', 'try { return fs.statSync(dir).isDirectory(); } catch { return false; }', 'return true;'],
  [SERVICE, 'DevOps gate runs at start', "if (checked.profile.runMode === 'ship') {\n      const hold", 'if (false) {\n      const hold'],
  [SERVICE, 'DevOps gate needs owned true', 'd?.owned === true && !(', 'd?.owned && !('],
  [SERVICE, 'DevOps gate honours approval', "typeof d.approvedBy === 'string' && d.approvedBy.trim())) {", "false)) {"],
  [SERVICE, 'DevOps gate leaves shared alone', 'd?.owned === true && !(', 'd && !('],
  [SERVICE, 'ship profile is not auto', "permissionMode: 'default',\n    allowedTools: [],\n    disallowedTools: [],\n    appendSystemPrompt: \"This chat was started from the dashboard's Implement", "permissionMode: 'auto',\n    allowedTools: [],\n    disallowedTools: [],\n    appendSystemPrompt: \"This chat was started from the dashboard's Implement"],
  [SERVICE, 'ship profile is a ship run', "    runMode: 'ship',\n    writeRoots: Object.freeze([]),", "    runMode: 'scout',\n    writeRoots: Object.freeze([]),"],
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
