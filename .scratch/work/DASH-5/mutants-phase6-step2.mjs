// DASH-5 Phase 6 step 2 mutant check (AGENTS.md section 2 rule 4): flip one changed logic line at a time and
// confirm the tests fail, then restore it. Run from the workspace (or worktree) root:
//   node .scratch/work/DASH-5/mutants-phase6-step2.mjs
// The scene and view files (office-view.js, office-scene.js, office-rooms.js) hold DOM and Three.js code that node
// tests cannot import; they are checked live in the browser pane (see the plan's Session log).
import fs from 'node:fs';
import { spawnSync } from 'node:child_process';

const LAYOUT = 'dashboard/public/office/office-layout.js';
const AGENTS = 'dashboard/public/office/office-agents.js';
const TESTS = ['dashboard/office-layout.test.mjs', 'dashboard/office-agents.test.mjs', 'dashboard/office-camera.test.mjs', 'dashboard/office-merge.test.mjs'];

const MUTANTS = [
  [LAYOUT, 'entrance at the right end', 'export const ENTRANCE = { x: 0.7,', 'export const ENTRANCE = { x: 23.3,'],
  [LAYOUT, 'entrance off the corridor', 'export const ENTRANCE = { x: 0.7, z: CORRIDOR.z }', 'export const ENTRANCE = { x: 0.7, z: 2 }'],
  [LAYOUT, 'entrance lane ignored', 'z: CORRIDOR.z + lane })', 'z: CORRIDOR.z })'],
  [LAYOUT, 'entrance lane doubled', 'z: CORRIDOR.z + lane })', 'z: CORRIDOR.z + 2 * lane })'],
  [LAYOUT, 'General room keeps the Lounge id', "{ id: 'general', name: 'General room', short: 'General'", "{ id: 'lounge', name: 'General room', short: 'General'"],
  [LAYOUT, 'General room keeps the Lounge name', "name: 'General room'", "name: 'Lounge'"],
  [LAYOUT, 'General room loses daily-update', "'/daily-update · any chat without a skill'", "'any chat without a skill'"],
  [LAYOUT, 'front-glass spot comes back', '      glassSpot: null,', '      glassSpot: pt([23.2, 15.2]),'],
  [LAYOUT, 'General spot outside its room', 'spot: [21.3, 14.15], face: [20.6, 9.85]', 'spot: [21.3, 17.15], face: [20.6, 9.85]'],
  [LAYOUT, 'wall gap narrower than a door', 'export const ENTRANCE_HALF = DOOR_HALF;', 'export const ENTRANCE_HALF = 0.2;'],
  [AGENTS, 'idle-lounge goes to the Library', "'idle-lounge': 'general',", "'idle-lounge': 'library',"],
  [AGENTS, 'general zone unmapped', '  general: \'general\',\n', ''],
  [AGENTS, 'finished agents stay', 'if (FINISHED.has(status)) return false;', ''],
  [AGENTS, 'idle agents stay', "!(status === 'idle' && a.activityState === 'idle')", 'true'],
  [AGENTS, 'standby agent stays', '!(a.primary && a.activityState === \'idle\')', 'true'],
  [AGENTS, 'a working standby is hidden', "!(a.primary && a.activityState === 'idle')", 'false'],
  [AGENTS, 'a working agent is hidden', "return !(status === 'idle' && a.activityState === 'idle') &&", "return false &&"],
  [AGENTS, 'leads not filtered', 'const leads = list.filter((a) => !a.parentId && isPresent(a));', 'const leads = list.filter((a) => !a.parentId);'],
  [AGENTS, 'helpers of gone leads stay', 'a.parentId && isPresent(a) && leads.some', 'a.parentId && leads.some'],
  [AGENTS, 'finished helpers stay', 'a.parentId && isPresent(a) && leads.some', 'a.parentId && leads.some'],
  [AGENTS, 'unknown zone goes to the Library', "ZONE_ROOM[a.zone] || 'general'", "ZONE_ROOM[a.zone] || 'library'"],
  [AGENTS, 'General agent wanders to the Library', "file.startsWith('.wiki/') && home !== 'general' ? 'library' : home", "file.startsWith('.wiki/') ? 'library' : home"],
  [AGENTS, 'skill agent no longer sent to the Library', "file.startsWith('.wiki/') && home !== 'general' ? 'library' : home", 'home'],
  [AGENTS, 'waiting lead leaves its desk', "return { room, at: 'spot', state: 'blocked', action: 'waiting'", "return { room: 'general', at: 'spot', state: 'blocked', action: 'waiting'"],
  [AGENTS, 'waiting lamp lost', "label: a.actionLabel || '', status: 'waiting', role }", "label: a.actionLabel || '', status: '', role }"],
  [AGENTS, 'waiting state lost', "return { room, at: 'spot', state: 'blocked', action: 'waiting'", "return { room, at: 'spot', state: activity, action: 'waiting'"],
  [AGENTS, 'helper waits', 'if (!helper && (status === \'waiting\'', 'if ((status === \'waiting\''],
  [AGENTS, 'waiting by action only is missed', "(status === 'waiting' || a.action === 'waiting')", "(status === 'waiting')"],
  [AGENTS, 'error not shown', "status: status === 'error' ? 'error' : '',", "status: '',"],
  [AGENTS, 'stand point fallback is the Library', 'rooms[pose.room] || rooms.general;', 'rooms[pose.room] || rooms.library;'],
  [AGENTS, 'stand point ignores the spot', 'return slotPoint(room, room.spot, k);', 'return slotPoint(room, { x: room.cx, z: room.cz }, k);'],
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
