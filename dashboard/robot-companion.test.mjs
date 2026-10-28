import assert from 'node:assert/strict';
import test from 'node:test';
import {
  FOLDED_ARMS,
  FOLD_STOW_AT,
  PARKED_FOLD,
  foldPose,
  restingFold,
  HOLSTER_SPOTS,
  PACKET_POINTER_REACH,
  RITUAL_ACTIONS,
  RITUAL_CYCLE,
  RITUAL_TIMING,
  getRobotPoseContract,
  nextRitualStart,
  packetPointerOffset,
  pointerNearness,
  ritualPhase,
  lampForStatus,
  stepJoint,
} from './public/robot-companion.js';

const samplePose = {
  ...Object.fromEntries(Object.keys(FOLDED_ARMS).map((joint, index) => [joint, 0.1 * index - 0.5])),
  hologram: 'doc',
  gaze: 'doc',
  holster: 'back',
  showProp: false,
  showKeyDeck: true,
};

test('an unfolded robot keeps its pose exactly', () => {
  assert.equal(foldPose(samplePose, 0), samplePose);
});

test('a fully folded robot tucks every arm joint and puts its props away', () => {
  const folded = foldPose(samplePose, 1);
  for (const [joint, value] of Object.entries(FOLDED_ARMS)) assert.equal(folded[joint], value, joint);
  assert.equal(folded.hologram, null);
  assert.equal(folded.gaze, null);
  assert.equal(folded.holster, null);
  assert.equal(folded.showProp, false);
  assert.equal(folded.showKeyDeck, false);
});

test('a slightly folded robot is between the poses and keeps its hologram', () => {
  const partly = foldPose(samplePose, FOLD_STOW_AT / 2);
  assert.ok(partly.lEX < samplePose.lEX && partly.lEX > FOLDED_ARMS.lEX, String(partly.lEX));
  assert.equal(partly.hologram, 'doc');
  assert.equal(samplePose.lEX, Object.keys(FOLDED_ARMS).indexOf('lEX') * 0.1 - 0.5, 'input pose is not mutated');
});

test('only a finished or stopped robot that has gone idle parks folded', () => {
  assert.equal(restingFold({ runStatus: 'done', activityState: 'idle' }), PARKED_FOLD);
  assert.equal(restingFold({ runStatus: 'stopped', activityState: 'idle' }), PARKED_FOLD);
  assert.equal(restingFold({ runStatus: 'done', activityState: 'celebrating' }), 0);
  assert.equal(restingFold({ runStatus: 'error', activityState: 'blocked' }), 0);
  assert.equal(restingFold({ runStatus: 'running', activityState: 'coding' }), 0);
  assert.equal(restingFold({ runStatus: 'idle', activityState: 'idle' }), 0, 'Brommie on standby stands');
  assert.equal(restingFold(), 0);
});

test('every action pose keeps the role prop visible on a holster', () => {
  const { actionPoseDetails } = getRobotPoseContract();
  for (const [action, pose] of Object.entries(actionPoseDetails)) {
    assert.ok(pose.showProp || HOLSTER_SPOTS[pose.holster], action);
  }
});

test('state poses hold the role prop in hand', () => {
  const { statePoseDetails } = getRobotPoseContract();
  for (const [state, pose] of Object.entries(statePoseDetails)) {
    assert.equal(pose.showProp, true, state);
    assert.equal(pose.holster, null, state);
  }
});

test('hologram poses that use the left hand holster the prop behind the right shoulder', () => {
  const { actionPoseDetails } = getRobotPoseContract();
  assert.equal(actionPoseDetails.reading.holster, 'back');
  assert.equal(actionPoseDetails.testing.holster, 'back');
});

test('the status lamp shows waiting, error, and done on the robot itself', () => {
  assert.deepEqual(lampForStatus({ status: 'waiting', state: 'blocked' }), { color: 'amber', pulse: 'breathe', ring: true });
  assert.deepEqual(lampForStatus({ status: 'running', action: 'waiting' }), { color: 'amber', pulse: 'breathe', ring: true });
  assert.deepEqual(lampForStatus({ status: 'error', state: 'blocked' }), { color: 'red', pulse: 'double', ring: true });
  assert.deepEqual(lampForStatus({ status: 'done', state: 'celebrating' }), { color: 'green', pulse: 'none', ring: true });
});

test('a parked or ordinary run keeps the accent lamp and the brass ring', () => {
  const accent = { color: 'accent', pulse: 'none', ring: false };
  assert.deepEqual(lampForStatus({ status: 'done', state: 'idle' }), accent);
  assert.deepEqual(lampForStatus({ status: 'running', state: 'coding', action: 'editing' }), accent);
  assert.deepEqual(lampForStatus({ status: 'stopped', state: 'idle' }), accent);
  assert.deepEqual(lampForStatus(), accent);
  assert.deepEqual(lampForStatus({ status: 'running', state: 'blocked' }), { color: 'amber', pulse: 'none', ring: false });
});

test('every state and action has a pose and a handled expression', () => {
  const contract = getRobotPoseContract();
  for (const state of contract.states) assert.ok(contract.statePoses.includes(state), state);
  for (const action of contract.actions) {
    assert.ok(contract.actionPoses.includes(action), action);
    assert.ok(contract.expressions.includes(contract.actionExpressions[action]), action);
  }
  for (const expression of Object.values(contract.actionExpressions)) {
    assert.ok(contract.expressions.includes(expression), expression);
  }
});

test('ritual actions are real robot actions', () => {
  const { actions } = getRobotPoseContract();
  for (const action of RITUAL_ACTIONS) assert.ok(actions.includes(action), action);
});

test('joints settle on the requested pose', () => {
  const spring = { value: 0, v: 0 };
  for (let frame = 0; frame < 300; frame += 1) stepJoint(spring, 1, 1 / 60, 12);
  assert.ok(Number.isFinite(spring.value));
  assert.ok(Math.abs(spring.value - 1) < 0.05, String(spring.value));
});

test('a packet arrives, is inspected, is filed, rests, then the next packet arrives', () => {
  const { arrive, inspect, file } = RITUAL_TIMING;
  assert.equal(ritualPhase(0).phase, 'arrive');
  assert.equal(ritualPhase(arrive + 0.01).phase, 'inspect');
  assert.equal(ritualPhase(arrive + inspect + 0.01).phase, 'file');
  assert.equal(ritualPhase(arrive + inspect + file + 0.01).phase, 'rest');
  assert.equal(ritualPhase(RITUAL_CYCLE + 0.01).phase, 'arrive');
  const mid = ritualPhase(arrive + inspect / 2);
  assert.ok(Math.abs(mid.progress - 0.5) < 1e-9, String(mid.progress));
});

test('reduced motion holds the settled inspect pose at any time', () => {
  for (const elapsed of [0, 0.7, 2.6, 9.3]) assert.deepEqual(ritualPhase(elapsed, true), { phase: 'inspect', progress: 1 });
});

test('a repeated setAgent keeps the ritual running instead of restarting it', () => {
  const same = { action: 'reading', label: 'brief.md', nextAction: 'reading', nextLabel: 'brief.md', start: 4, now: 5.2 };
  assert.equal(nextRitualStart(same), 4);
});

test('a new action starts a packet now', () => {
  assert.equal(nextRitualStart({ action: 'reading', label: 'a', nextAction: 'searching', nextLabel: 'a', start: 4, now: 5.2 }), 5.2);
  assert.equal(nextRitualStart({ action: null, nextAction: 'reading', nextLabel: 'brief.md', start: 0, now: 3 }), 3);
});

test('a new file during inspection files the current packet before the next arrives', () => {
  const now = 5;
  const start = now - RITUAL_TIMING.arrive - 0.4;
  const next = nextRitualStart({ action: 'reading', label: 'a.md', nextAction: 'reading', nextLabel: 'b.md', start, now });
  assert.equal(next, now - (RITUAL_TIMING.arrive + RITUAL_TIMING.inspect));
  assert.equal(ritualPhase(now - next + 0.001).phase, 'file');
});

test('a new file while filing does not interrupt the current packet', () => {
  const now = 5;
  const start = now - RITUAL_TIMING.arrive - RITUAL_TIMING.inspect - 0.2;
  assert.equal(nextRitualStart({ action: 'reading', label: 'a.md', nextAction: 'reading', nextLabel: 'b.md', start, now }), start);
});

test('pointer pull on the packet never exceeds its reach and fades with distance', () => {
  const far = packetPointerOffset(1, 1, 0);
  assert.equal(far.x, 0);
  assert.equal(Math.abs(far.y), 0);
  const extreme = packetPointerOffset(9, -9, 4);
  assert.equal(extreme.x, PACKET_POINTER_REACH);
  assert.equal(extreme.y, PACKET_POINTER_REACH);
  const half = packetPointerOffset(-1, 0, 0.5);
  assert.equal(half.x, -PACKET_POINTER_REACH / 2);
});

test('pointer nearness is full over the robot and zero well away from it', () => {
  assert.equal(pointerNearness(0, 204), 1);
  assert.equal(pointerNearness(204 * 1.5, 204), 0);
  assert.equal(pointerNearness(2000, 204), 0);
  const between = pointerNearness(204 * 0.9, 204);
  assert.ok(between > 0 && between < 1, String(between));
});
