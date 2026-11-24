// DASH-5 Phase 6 step 3 mutant check (AGENTS.md section 2 rule 4): flip one changed logic line at a time and
// confirm the tests fail, then restore it. Run from the workspace (or worktree) root:
//   node .scratch/work/DASH-5/mutants-phase6-step3.mjs
// office-view.js, office-rooms.js, office-station-fx.js and office-displays.js hold DOM and Three.js code that node
// tests cannot import; they are checked live in the browser pane (see the plan's Session log).
import fs from 'node:fs';
import { spawnSync } from 'node:child_process';

const LAYOUT = 'dashboard/public/office/office-layout.js';
const AGENTS = 'dashboard/public/office/office-agents.js';
const ST = 'dashboard/public/office/office-stations.js';
const ROBOT = 'dashboard/public/robot-companion.js';
const TESTS = ['dashboard/office-stations.test.mjs', 'dashboard/office-layout.test.mjs', 'dashboard/office-agents.test.mjs', 'dashboard/robot-companion.test.mjs'];

const MUTANTS = [
  // robot-companion.js: the five poses
  [ROBOT, 'read pose drawn by another arm pose', "read: 'reading', write", "read: 'searching', write"],
  [ROBOT, 'write pose drawn by another arm pose', "write: 'editing'", "write: 'terminal'"],
  [ROBOT, 'run pose drawn by another arm pose', "run: 'terminal'", "run: 'editing'"],
  [ROBOT, 'search pose drawn by another arm pose', "search: 'searching'", "search: 'reading'"],
  [ROBOT, 'rest pose drawn by an unknown arm pose', "rest: 'thinking' }", "rest: 'napping' }"],
  [ROBOT, 'sixth Office pose', "['read', 'write', 'run', 'search', 'rest']", "['read', 'write', 'run', 'search', 'rest', 'wave']"],
  [ROBOT, 'reading maps to write', "  reading: 'read',", "  reading: 'write',"],
  [ROBOT, 'editing maps to run', "  editing: 'write',", "  editing: 'run',"],
  [ROBOT, 'terminal maps to rest', "  terminal: 'run',", "  terminal: 'rest',"],
  [ROBOT, 'testing maps to rest', "  testing: 'run',", "  testing: 'rest',"],
  [ROBOT, 'searching maps to read', "  searching: 'search',", "  searching: 'read',"],
  [ROBOT, 'consulting maps to rest', "  consulting: 'search',", "  consulting: 'rest',"],
  [ROBOT, 'unknown action does not rest', "OFFICE_POSE_OF_ACTION[action] || 'rest'", "OFFICE_POSE_OF_ACTION[action] || 'read'"],
  [ROBOT, 'contract drops the Office poses', '    officePoses: [...OFFICE_POSES],\n', ''],
  [ROBOT, 'contract drops the pose actions', '    officePoseActions: { ...OFFICE_POSE_ACTION },\n', ''],
  // office-agents.js: tool to station
  [AGENTS, 'read goes to the board', "read: 'shelf', search: 'board'", "read: 'board', search: 'board'"],
  [AGENTS, 'search goes to the shelf', "search: 'board', write", "search: 'shelf', write"],
  [AGENTS, 'write goes to the console', "write: 'surface', run: 'console'", "write: 'console', run: 'console'"],
  [AGENTS, 'run goes to the surface', "run: 'console', rest", "run: 'surface', rest"],
  [AGENTS, 'rest goes to the shelf', "rest: 'surface' };", "rest: 'shelf' };"],
  [AGENTS, 'station ignores the action', 'at: stationForAction(a.action),', "at: 'surface',"],
  [AGENTS, 'office pose ignores the action', 'officePose: officePoseFor(a.action),', "officePose: 'rest',"],
  [AGENTS, 'waiting lead goes to the shelf', "return { room, at: 'surface', officePose: 'rest', state: 'blocked'", "return { room, at: 'shelf', officePose: 'rest', state: 'blocked'"],
  [AGENTS, 'waiting lead does not rest', "at: 'surface', officePose: 'rest', state: 'blocked'", "at: 'surface', officePose: 'read', state: 'blocked'"],
  [AGENTS, 'unknown station is the board', 'return room.stations[at] || room.stations.surface;', 'return room.stations[at] || room.stations.board;'],
  [AGENTS, 'stand point ignores the station', 'slotPoint(room, stationOf(room, pose.at).stand, k)', 'slotPoint(room, room.spot, k)'],
  // office-layout.js
  [LAYOUT, 'spot is not the surface stand', 'spot: stations.surface.stand,', 'spot: stations.shelf.stand,'],
  [LAYOUT, 'face is not the surface face', 'face: stations.surface.face,', 'face: stations.shelf.face,'],
  [LAYOUT, 'a station stand outside its room', "shelf: { stand: [10.7, 2.4], face: [11.55, 2.4], prop: 'shelf' }", "shelf: { stand: [13.7, 2.4], face: [11.55, 2.4], prop: 'shelf' }"],
  [LAYOUT, 'two stations on one stand', "board: { stand: [9.0, 1.3], face: [9.0, 0.1]", "board: { stand: [9.0, 2.55], face: [9.0, 0.1]"],
  [LAYOUT, 'prop body in front of its face', 'x: face.x - nx * (size.d / 2), z: face.z - nz * (size.d / 2)', 'x: face.x + nx * (size.d / 2), z: face.z + nz * (size.d / 2)'],
  [LAYOUT, 'prop faces away from the stand', 'const ry = Math.atan2(nx, nz);', 'const ry = Math.atan2(-nx, -nz);'],
  [LAYOUT, 'prop patch has no size', 'w: size.w * 0.92,', 'w: 0,'],
  [LAYOUT, 'a patch outside its room', "fx: { x: 17.4, y: 0.55, z: 1.3, w: 0.8, h: 0.9 }", "fx: { x: 27.4, y: 0.55, z: 1.3, w: 0.8, h: 0.9 }"],
  // office-stations.js
  [ST, 'stale limit is a week', 'export const STALE_DAYS = 14;', 'export const STALE_DAYS = 7;'],
  [ST, 'the limit day is stale', '> staleDays ? \'stale\'', '>= staleDays ? \'stale\''],
  [ST, 'stale is never reported', "> staleDays ? 'stale' : 'fresh'", "> staleDays ? 'fresh' : 'fresh'"],
  [ST, 'unreadable date is fresh', "if (!Number.isFinite(at)) return 'missing';", ''],
  [ST, 'stale limit parameter ignored', 'const at = Date.parse(sec?.scannedAt', 'staleDays = STALE_DAYS; const at = Date.parse(sec?.scannedAt'],
  [ST, 'a stale file is not dimmed', "dim: state !== 'fresh',", "dim: state === 'missing',"],
  [ST, 'a missing file is not dimmed', "dim: state !== 'fresh',", "dim: state === 'stale',"],
  [ST, 'a stale file is dashed', "dashed: state === 'missing',", "dashed: state !== 'fresh',"],
  [ST, 'a missing file is not dashed', "dashed: state === 'missing',", 'dashed: false,'],
  [ST, 'P1 is red too', "red: c.tier === 'P0'", "red: c.tier === 'P0' || c.tier === 'P1'"],
  [ST, 'P0 is not red', "red: c.tier === 'P0'", 'red: false'],
  [ST, 'zero tiers are drawn', 'counts.filter((c) => c.count > 0)', 'counts'],
  [ST, 'negative counts are drawn', 'Math.max(0, Number(tiers[tier]) || 0)', 'Number(tiers[tier]) || 0'],
  [ST, 'fractions not shares', 'frac: c.count / total', 'frac: c.count'],
  [ST, 'p0 reads the wrong tier', 'p0: counts[0].count,', 'p0: counts[1].count,'],
  [ST, 'units ignored', 'units: Number(sec?.units) || 0,', 'units: 0,'],
  [ST, 'repo name keeps its prefix', "String(sec?.repo || '').replace(/^brompton-/, '')", "String(sec?.repo || '')"],
  [ST, 'today not worded', "days === 0 ? 'scanned today'", "days === 0 ? 'scanned 0 days ago'"],
  [ST, 'one day plural', "days === 1 ? '' : 's'", "days === 1 ? 's' : 's'"],
  [ST, 'stale suffix lost', "state === 'stale' ? ' (stale)' : ''", "''"],
  [ST, 'missing wording lost', "state === 'missing' ? 'never scanned'", "state === 'missing' ? 'not scanned'"],
  [ST, 'a rest pose reacts', "pose.officePose === 'rest') return null;", "pose.officePose === 'nothing') return null;"],
  [ST, 'a write glows instead of a draft', "kind: pose.officePose === 'write' ? 'draft' : 'glow',", "kind: 'glow',"],
  [ST, 'a read shows a draft', "kind: pose.officePose === 'write' ? 'draft' : 'glow',", "kind: pose.officePose !== 'search' ? 'draft' : 'glow',"],
  [ST, 'every station picks out the ticket', "ticket: pose.at === 'board' ?", "ticket: true ?"],
  [ST, 'the board picks out no ticket', "ticket: pose.at === 'board' ? String(agent.ticketId || '') : '',", "ticket: '',"],
  [ST, 'a scan opens a file in any room', "repo: pose.room === 'security' && isScan(agent)", 'repo: isScan(agent)'],
  [ST, 'any security chat opens a file', "repo: pose.room === 'security' && isScan(agent)", "repo: pose.room === 'security'"],
  [ST, 'a scan opens no file', "repo: pose.room === 'security' && isScan(agent) ? securityRepoFor(agent, repoNames) : ''", "repo: ''"],
  [ST, 'unnamed repository opens the first file', "repoNames.find((name) => name && text.includes(name)) || ''", "repoNames.find((name) => name && text.includes(name)) || repoNames[0] || ''"],
  [ST, 'repository read from the label only', '`${agent?.actionLabel || \'\'} ${agent?.filePath || \'\'}`', "`${agent?.actionLabel || ''}`"],
  [ST, 'pool cap lost', '.slice(0, POOL_SIZE);', ';'],
  [ST, 'pool of ten', 'export const POOL_SIZE = 8;', 'export const POOL_SIZE = 10;'],
  [ST, 'tickets not unique', '[...new Set(list.filter(Boolean))].sort()', 'list.filter(Boolean).sort()'],
  [ST, 'tickets not sorted', '[...new Set(list.filter(Boolean))].sort()', '[...new Set(list.filter(Boolean))]'],
  [ST, 'empty tickets kept', 'new Set(list.filter(Boolean))', 'new Set(list)'],
  [ST, 'focus compare always equal', 'export const sameFocus = (a, b) => JSON.stringify(a) === JSON.stringify(b);', 'export const sameFocus = () => true;'],
];

const survived = [];
for (const [file, name, from, to] of MUTANTS) {
  const original = fs.readFileSync(file, 'utf8');
  if (!original.includes(from)) { console.log(`SKIP (pattern missing) ${name}`); survived.push(`${name} (pattern missing)`); continue; }
  if (from === to) { console.log(`SKIP (no-op) ${name}`); continue; }
  fs.writeFileSync(file, original.replace(from, () => to));
  let result;
  try {
    result = spawnSync(process.execPath, ['--test', ...TESTS], { encoding: 'utf8' });
  } finally {
    fs.writeFileSync(file, original);
  }
  const killed = result.status !== 0;
  console.log(`${killed ? 'killed  ' : 'SURVIVED'} ${name}`);
  if (!killed) survived.push(name);
}
console.log(survived.length ? `\nSurvivors: ${survived.join('; ')}` : '\nAll mutants killed.');
process.exit(survived.length ? 1 : 0);
