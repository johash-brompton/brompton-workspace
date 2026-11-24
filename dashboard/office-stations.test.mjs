// DASH-5 Phase 6 step 3: tool to station, stations inside rooms, the five Office poses in the robot API, the
// room reactions (D17) and the Security Lab case files (D14).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { buildRooms, inRect, STATION_KINDS } from './public/office/office-layout.js';
import { poseForAgent, castAgents, stationForAction, STATION_OF_POSE, stationOf, ROOM_MARGIN } from './public/office/office-agents.js';
import {
  STALE_DAYS, POOL_SIZE, caseFileState, caseFileView, securityRepoFor, reactionFor, reactionsFor, focusFor, sameFocus,
} from './public/office/office-stations.js';
import { OFFICE_POSES, OFFICE_POSE_ACTION, ROBOT_ACTIONS, officePoseFor, getRobotPoseContract } from './public/robot-companion.js';

const rooms = buildRooms();
const live = (over = {}) => ({ id: 'c1', source: 'cursor', role: 'ba-refinement-analyst', zone: 'refinement-studio', activityState: 'refining', runStatus: 'running', action: null, actionLabel: '', ...over });
const cast = (over, repos) => reactionFor(castAgents([live(over)])[0], repos);

test('a tool picks a pose and a station: Read at the shelf, search at the board, Edit and Write at the surface, Bash at the console', () => {
  const table = {
    reading: ['read', 'shelf'], searching: ['search', 'board'], consulting: ['search', 'board'],
    editing: ['write', 'surface'], terminal: ['run', 'console'], testing: ['run', 'console'],
    delegating: ['rest', 'surface'], thinking: ['rest', 'surface'], replying: ['rest', 'surface'], waiting: ['rest', 'surface'],
  };
  for (const [action, [pose, station]] of Object.entries(table)) {
    assert.equal(officePoseFor(action), pose, `${action} pose`);
    assert.equal(stationForAction(action), station, `${action} station`);
  }
  assert.equal(officePoseFor(null), 'rest');
  assert.equal(officePoseFor('no-such-action'), 'rest');
  assert.equal(stationForAction(undefined), 'surface');
});

test('a tool never moves a Brommie to another room: only the pose and the station change', () => {
  for (const zone of ['refinement-studio', 'spec-forge', 'workflow-lab', 'wiki-library', 'security-lab', 'workshop', 'review-room', 'idle-lounge']) {
    const rooms2 = new Set();
    const stations = new Set();
    for (const action of [...ROBOT_ACTIONS, null]) {
      const p = poseForAgent(live({ zone, action }));
      rooms2.add(p.room);
      stations.add(p.at);
      assert.equal(p.officePose, officePoseFor(action));
      assert.equal(p.at, STATION_OF_POSE[p.officePose]);
    }
    assert.equal(rooms2.size, 1, `${zone} keeps one room whatever the tool`);
    assert.deepEqual([...stations].sort(), ['board', 'console', 'shelf', 'surface']);
  }
});

test('a waiting lead rests at its surface; the amber lamp, not a new pose, says it needs the developer', () => {
  const p = poseForAgent(live({ runStatus: 'waiting', action: 'waiting' }));
  assert.deepEqual([p.officePose, p.at, p.status], ['rest', 'surface', 'waiting']);
});

test('every room names four stations, and each stand point, patch and prop sits inside the room', () => {
  assert.deepEqual(STATION_KINDS, ['shelf', 'board', 'surface', 'console']);
  for (const r of Object.values(rooms)) {
    assert.deepEqual(Object.keys(r.stations), STATION_KINDS, r.id);
    for (const kind of STATION_KINDS) {
      const s = r.stations[kind];
      assert.equal(s.kind, kind);
      assert.ok(inRect(r, s.stand, ROOM_MARGIN), `${r.id} ${kind} stand ${JSON.stringify(s.stand)}`);
      assert.ok(inRect(r, s.face, -0.1), `${r.id} ${kind} face`);
      assert.ok(s.fx && inRect(r, s.fx, -0.1), `${r.id} ${kind} patch centre`);
      assert.ok(s.fx.w > 0 && s.fx.h > 0, `${r.id} ${kind} patch size`);
      if (s.prop) {
        assert.ok(inRect(r, s.prop, 0), `${r.id} ${kind} prop body`);
        assert.ok(['shelf', 'console'].includes(s.prop.kind) && s.prop.kind === kind);
        // the prop's front (local +z turned by ry) points at the stand
        const dx = s.stand.x - s.face.x, dz = s.stand.z - s.face.z, len = Math.hypot(dx, dz);
        assert.ok(Math.abs(Math.sin(s.prop.ry) - dx / len) < 1e-9 && Math.abs(Math.cos(s.prop.ry) - dz / len) < 1e-9, `${r.id} ${kind} prop faces its stand`);
        // the prop's front is the face point: its body sits behind it, away from the stand
        assert.ok(Math.hypot(s.prop.x - s.stand.x, s.prop.z - s.stand.z) > Math.hypot(s.face.x - s.stand.x, s.face.z - s.stand.z));
      }
    }
    // the surface is where a resting Brommie stands
    assert.deepEqual(r.spot, r.stations.surface.stand);
    assert.deepEqual(r.face, r.stations.surface.face);
  }
});

test('the four stations of a room are apart, so two Brommies at different stations do not stand on each other', () => {
  for (const r of Object.values(rooms)) {
    const list = STATION_KINDS.map((k) => r.stations[k].stand);
    for (let i = 0; i < list.length; i++) for (let j = i + 1; j < list.length; j++) {
      assert.ok(Math.hypot(list[i].x - list[j].x, list[i].z - list[j].z) >= 0.8, `${r.id} ${STATION_KINDS[i]} and ${STATION_KINDS[j]}`);
    }
  }
  const noStation = stationOf(rooms.refine, 'nowhere');
  assert.equal(noStation, rooms.refine.stations.surface);
});

test('the five Office poses exist in the robot API, and no more than five are used', () => {
  assert.deepEqual(OFFICE_POSES, ['read', 'write', 'run', 'search', 'rest']);
  const contract = getRobotPoseContract();
  assert.deepEqual(contract.officePoses, OFFICE_POSES);
  assert.deepEqual(contract.officePoseActions, OFFICE_POSE_ACTION);
  assert.deepEqual(OFFICE_POSE_ACTION, { read: 'reading', write: 'editing', run: 'terminal', search: 'searching', rest: 'thinking' });
  assert.ok(OFFICE_POSES.length <= 5);
  for (const pose of OFFICE_POSES) {
    const action = OFFICE_POSE_ACTION[pose];
    assert.ok(contract.actionPoses.includes(action), `${pose} is drawn by the ${action} arm pose`);
    assert.ok(ROBOT_ACTIONS.includes(action));
  }
  // every robot action lands on one of the five, and the pods keep drawing all of their own poses
  for (const action of ROBOT_ACTIONS) assert.ok(OFFICE_POSES.includes(officePoseFor(action)), action);
  for (const action of ['reading', 'searching', 'editing', 'testing', 'terminal', 'consulting', 'delegating', 'thinking', 'waiting', 'replying']) assert.ok(contract.actionPoses.includes(action), `pods keep ${action}`);
});

const NOW = Date.parse('2026-11-24T12:00:00Z');
const daysAgo = (n) => new Date(NOW - n * 86400000).toISOString();

test('a case file is fresh, stale or missing by the age of its scan', () => {
  assert.equal(STALE_DAYS, 14);
  assert.equal(caseFileState({ scannedAt: daysAgo(0) }, NOW), 'fresh');
  assert.equal(caseFileState({ scannedAt: daysAgo(14) }, NOW), 'fresh'); // the limit itself is still fresh
  assert.equal(caseFileState({ scannedAt: daysAgo(14.1) }, NOW), 'stale');
  assert.equal(caseFileState({ scannedAt: daysAgo(90) }, NOW), 'stale');
  assert.equal(caseFileState({ scannedAt: '' }, NOW), 'missing');
  assert.equal(caseFileState({}, NOW), 'missing');
  assert.equal(caseFileState(undefined, NOW), 'missing');
  assert.equal(caseFileState({ scannedAt: 'not a date' }, NOW), 'missing');
  assert.equal(caseFileState({ scannedAt: daysAgo(5) }, NOW, 3), 'stale'); // the limit is a parameter
});

test('a case file dims when stale or missing, dashes when missing, and shows red only for P0', () => {
  const fresh = caseFileView({ repo: 'brompton-vsf', tiers: { P0: 2, P1: 5, P2: 9, P3: 14 }, units: 4, scannedAt: daysAgo(3) }, NOW);
  assert.deepEqual([fresh.state, fresh.dim, fresh.dashed, fresh.repo, fresh.units, fresh.total, fresh.p0], ['fresh', false, false, 'vsf', 4, 30, 2]);
  assert.equal(fresh.when, 'scanned 3 days ago');
  assert.deepEqual(fresh.segments.map((s) => [s.tier, s.count, s.red]), [['P0', 2, true], ['P1', 5, false], ['P2', 9, false], ['P3', 14, false]]);
  assert.ok(Math.abs(fresh.segments.reduce((sum, s) => sum + s.frac, 0) - 1) < 1e-9);

  const stale = caseFileView({ repo: 'brompton-cornerstone', tiers: { P0: 0, P1: 3, P2: 6, P3: 8 }, units: 2, scannedAt: daysAgo(38) }, NOW);
  assert.deepEqual([stale.state, stale.dim, stale.dashed, stale.p0], ['stale', true, false, 0]);
  assert.equal(stale.when, 'scanned 38 days ago (stale)');
  assert.ok(stale.segments.every((s) => !s.red), 'no P0, no red');

  const missing = caseFileView({ repo: 'brompton-integrations', tiers: {}, units: 0, scannedAt: '' }, NOW);
  assert.deepEqual([missing.state, missing.dim, missing.dashed, missing.total, missing.segments.length, missing.when], ['missing', true, true, 0, 0, 'never scanned']);

  // a stale scan with a P0 finding stays dimmed but keeps its red P0 segment
  const staleP0 = caseFileView({ repo: 'brompton-vsf', tiers: { P0: 1, P1: 1 }, scannedAt: daysAgo(40) }, NOW);
  assert.deepEqual([staleP0.dim, staleP0.segments.map((s) => s.red)], [true, [true, false]]);
  assert.equal(caseFileView({ repo: 'brompton-vsf', tiers: { P0: 1 }, scannedAt: daysAgo(0) }, NOW).when, 'scanned today');
  assert.equal(caseFileView({ repo: 'brompton-vsf', tiers: { P0: 1 }, scannedAt: daysAgo(1) }, NOW).when, 'scanned 1 day ago');
  const junk = caseFileView({ tiers: { P0: -3, P1: 'x' } }, NOW);
  assert.deepEqual([junk.segments, junk.total], [[], 0]); // junk counts show nothing
});

test('the room reacts: a Read lights the shelf, a search the board, a run the console, a write shows a draft', () => {
  assert.deepEqual(cast({ action: 'reading' }), { id: 'c1', room: 'refine', station: 'shelf', kind: 'glow', ticket: '', repo: '' });
  assert.deepEqual(cast({ action: 'searching', ticketId: 'BS-3800' }), { id: 'c1', room: 'refine', station: 'board', kind: 'glow', ticket: 'BS-3800', repo: '' });
  assert.deepEqual(cast({ action: 'terminal' }), { id: 'c1', room: 'refine', station: 'console', kind: 'glow', ticket: '', repo: '' });
  assert.deepEqual(cast({ action: 'testing' }), { id: 'c1', room: 'refine', station: 'console', kind: 'glow', ticket: '', repo: '' });
  assert.deepEqual(cast({ action: 'editing', ticketId: 'BS-3800' }), { id: 'c1', room: 'refine', station: 'surface', kind: 'draft', ticket: '', repo: '' });
  assert.equal(cast({ action: 'reading', ticketId: 'BS-3800' }).ticket, '', 'only a board picks out a ticket');
  // rest, waiting and no tool show nothing
  assert.equal(cast({ action: null }), null);
  assert.equal(cast({ action: 'thinking' }), null);
  assert.equal(cast({ action: 'waiting', runStatus: 'waiting' }), null);
  assert.equal(reactionFor(null), null);
  assert.equal(reactionFor({ id: 'x' }), null);
});

test('every room reacts the same way, in its own room', () => {
  for (const [zone, room] of [['wiki-library', 'library'], ['spec-forge', 'spec'], ['workflow-lab', 'workflow'], ['security-lab', 'security'], ['workshop', 'workshop'], ['review-room', 'review'], ['idle-lounge', 'general']]) {
    const station = (action) => cast({ zone, action });
    assert.deepEqual([station('reading').room, station('reading').station], [room, 'shelf']);
    assert.deepEqual([station('searching').station, station('editing').kind, station('terminal').station], ['board', 'draft', 'console']);
  }
});

test('a security scan opens the case file of the repository its step names, and only in the Security Lab', () => {
  const repos = ['brompton-vsf', 'brompton-cornerstone', 'brompton-integrations'];
  const scan = { zone: 'security-lab', slashCommand: '/security-scan', action: 'terminal' };
  assert.equal(cast({ ...scan, actionLabel: 'sec-baseline scan brompton-cornerstone' }, repos).repo, 'brompton-cornerstone');
  assert.equal(cast({ ...scan, action: 'reading', actionLabel: 'report.json', filePath: 'brompton-vsf\\.sec-baseline\\report.json' }, repos).repo, 'brompton-vsf');
  assert.equal(cast({ ...scan, actionLabel: 'sec-baseline scan' }, repos).repo, '', 'no repository named: no file opens');
  assert.equal(cast({ ...scan, actionLabel: 'scan brompton-vsf' }, []).repo, '');
  // not a scan, or not in the Security Lab
  assert.equal(cast({ zone: 'security-lab', slashCommand: '/triage-bug', action: 'terminal', actionLabel: 'brompton-vsf' }, repos).repo, '');
  assert.equal(cast({ zone: 'workshop', slashCommand: '/security-scan', action: 'terminal', actionLabel: 'brompton-vsf' }, repos).repo, '');
  // the scan still glows its station, whichever repository it names
  assert.equal(cast({ ...scan, actionLabel: 'scan brompton-vsf' }, repos).station, 'console');
  assert.equal(securityRepoFor({ actionLabel: 'x' }, repos), '');
  assert.equal(securityRepoFor(undefined, repos), '');
});

test('reactions cap at the pool size, and the boards pick out sorted unique tickets and repositories', () => {
  const entries = Array.from({ length: 12 }, (_, i) => ({ id: `a${i}`, agent: live({ ticketId: i % 2 ? 'BS-2' : 'BS-1' }), pose: { room: 'refine', at: 'board', officePose: 'search' } }));
  assert.equal(POOL_SIZE, 8);
  assert.equal(reactionsFor(entries).length, 8);
  assert.equal(reactionsFor(undefined).length, 0);
  assert.equal(reactionsFor([{ id: 'r', agent: live(), pose: { room: 'refine', at: 'surface', officePose: 'rest' } }]).length, 0);
  const focus = focusFor([{ ticket: 'BS-2', repo: '' }, { ticket: 'BS-1', repo: 'brompton-vsf' }, { ticket: 'BS-2', repo: 'brompton-vsf' }, { ticket: '', repo: '' }]);
  assert.deepEqual(focus, { tickets: ['BS-1', 'BS-2'], repos: ['brompton-vsf'] });
  assert.equal(sameFocus(focus, { tickets: ['BS-1', 'BS-2'], repos: ['brompton-vsf'] }), true);
  assert.equal(sameFocus(focus, { tickets: ['BS-1'], repos: ['brompton-vsf'] }), false);
});
