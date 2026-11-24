// DASH-5 Phase 6 step 4 (DASH-1 Phase 13): the helper handover. Sequence order, items typed by subagent type, the orphan
// case, queueing at the lead and reduced motion.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createHandovers, HANDOVER_TIMING, THANKS_TEXT } from './public/office/office-handover.js';
import { HANDOVER_ITEM, HANDOVER_ITEMS, handoverItemFor, handoverFor, handoverSpot, castAgents } from './public/office/office-agents.js';
import { buildRooms } from './public/office/office-layout.js';

const run = (h, seconds, canServe) => {
  const out = [];
  for (let t = 0; t < seconds; t += 0.05) out.push(...h.tick(0.05, canServe));
  return out;
};
const types = (events) => events.map((e) => `${e.type}:${e.helperId}`);

test('the sequence runs in order: take, thank, release the helper, read, done', () => {
  const h = createHandovers();
  assert.deepEqual(h.add('h1', 'lead', 'brief'), { mode: 'walk', slot: 0 });
  assert.equal(h.phaseOf('h1'), 'walk');
  assert.deepEqual(run(h, 5), []); // a walking helper is not served yet
  h.arrive('h1');
  assert.equal(h.phaseOf('h1'), 'wait');
  const events = run(h, 6);
  assert.deepEqual(types(events), ['take:h1', 'thank:h1', 'release:h1', 'read:h1', 'done:h1']);
  assert.equal(h.phaseOf('h1'), null);
  assert.equal(h.size, 0);
});

test('each beat lasts its own time: take 0.6 s, thank 1.2 s, read 2.3 s', () => {
  const h = createHandovers();
  h.add('h1', 'lead', 'folder');
  h.arrive('h1');
  const at = {};
  let clock = 0;
  for (let i = 0; i < 500; i++) {
    clock += 0.01;
    for (const e of h.tick(0.01)) at[e.type] = clock;
  }
  assert.ok(Math.abs(at.take - 0.01) < 1e-6);
  assert.ok(Math.abs(at.thank - (HANDOVER_TIMING.take + 0.01)) < 0.02);
  assert.ok(Math.abs(at.release - (HANDOVER_TIMING.take + HANDOVER_TIMING.thank + 0.01)) < 0.02);
  assert.ok(Math.abs(at.done - (HANDOVER_TIMING.take + HANDOVER_TIMING.thank + HANDOVER_TIMING.read + 0.01)) < 0.03);
  assert.deepEqual([HANDOVER_TIMING.take, HANDOVER_TIMING.thank, HANDOVER_TIMING.read], [0.6, 1.2, 2.3]);
});

test('beats that overrun one tick carry the extra time into the next beat; the thank-you text is fixed', () => {
  assert.equal(THANKS_TEXT, 'Thanks!');
  const h = createHandovers();
  h.add('a', 'lead', 'brief');
  h.arrive('a');
  assert.deepEqual(types(h.tick(0.9)), ['take:a', 'thank:a']); // 0.6 s take, 0.3 s of the thanks already spent
  assert.deepEqual(types(h.tick(1.0)), ['release:a', 'read:a']); // 0.3 + 1.0 >= 1.2: the carried time counts
  assert.equal(h.size, 1);
  assert.equal(h.slotOf('a'), 0);
  assert.equal(h.slotOf('nobody'), null);
  assert.deepEqual(types(h.tick(5)), ['done:a']);
  assert.equal(h.size, 0);
});

test('the thank-you bubble shows only during the thanks, and the lead is busy from take to done', () => {
  const h = createHandovers();
  h.add('h1', 'lead', 'map');
  h.arrive('h1');
  assert.equal(h.bubbleFor('lead'), null);
  assert.equal(h.busy('lead'), false);
  run(h, 0.3);
  assert.equal(h.phaseOf('h1'), 'take');
  assert.equal(h.bubbleFor('lead'), null);
  assert.equal(h.busy('lead'), true);
  run(h, 0.6); // 0.9 s in: thanking
  assert.equal(h.phaseOf('h1'), 'thank');
  assert.equal(h.bubbleFor('lead'), THANKS_TEXT);
  assert.equal(h.bubbleFor('other'), null);
  run(h, 1.2); // 2.1 s in: reading
  assert.equal(h.phaseOf('h1'), 'read');
  assert.equal(h.bubbleFor('lead'), null);
  assert.equal(h.busy('lead'), true);
  run(h, 2.5);
  assert.equal(h.busy('lead'), false);
});

test('a lead that cannot take an item yet (walking in, leaving) makes the helper wait', () => {
  const h = createHandovers();
  h.add('h1', 'lead', 'folder');
  h.arrive('h1');
  assert.deepEqual(run(h, 2, () => false), []);
  assert.equal(h.phaseOf('h1'), 'wait');
  assert.deepEqual(types(run(h, 0.1, (id) => id === 'lead')), ['take:h1']);
});

test('two helpers that finish together queue at the lead: one at a time, in arrival order, each in its own slot', () => {
  const h = createHandovers();
  assert.equal(h.add('a', 'lead', 'brief').slot, 0);
  assert.equal(h.add('b', 'lead', 'review').slot, 1);
  h.arrive('b'); // b gets there first
  h.arrive('a');
  const events = run(h, 12);
  assert.deepEqual(types(events), ['take:b', 'thank:b', 'release:b', 'read:b', 'done:b', 'take:a', 'thank:a', 'release:a', 'read:a', 'done:a']);
  // b's bubble and a's bubble never overlap: a is served only after b is done
  const h2 = createHandovers();
  h2.add('a', 'lead', 'brief'); h2.add('b', 'lead', 'review');
  h2.arrive('a'); h2.arrive('b');
  run(h2, 1);
  assert.equal(h2.phaseOf('a'), 'thank');
  assert.equal(h2.phaseOf('b'), 'wait');
});

test('a freed slot is reused; a helper of another lead is served at the same time', () => {
  const h = createHandovers();
  h.add('a', 'lead1', 'brief'); h.add('b', 'lead1', 'brief'); h.add('c', 'lead2', 'map');
  assert.equal(h.slotOf('c'), 0);
  assert.equal(h.slotOf('b'), 1);
  h.arrive('a'); h.arrive('c');
  assert.deepEqual(types(run(h, 0.1)), ['take:a', 'take:c']);
  run(h, 5); // a and c done
  assert.equal(h.add('d', 'lead1', 'brief').slot, 0, 'slot 0 is free again');
  assert.equal(h.add('a', 'lead1', 'brief') === null, false);
  assert.equal(h.add('a', 'lead1', 'brief'), null, 'the same helper is never added twice');
  assert.equal(h.add('', 'lead1', 'brief'), null);
  assert.equal(h.add('x', '', 'brief'), null);
});

test('arrive only moves a walking helper', () => {
  const h = createHandovers();
  h.add('a', 'lead', 'brief');
  h.arrive('a'); h.arrive('a'); h.arrive('nobody');
  run(h, 0.9);
  assert.equal(h.phaseOf('a'), 'thank');
  h.arrive('a'); // already served: nothing changes
  assert.equal(h.phaseOf('a'), 'thank');
});

test('a lead that ends mid-handover drops every helper it was waiting on', () => {
  const h = createHandovers();
  h.add('a', 'lead', 'brief'); h.add('b', 'lead', 'review'); h.add('c', 'other', 'map');
  h.arrive('a');
  run(h, 1);
  const dropped = h.cancelLead('lead');
  assert.deepEqual(dropped.map((d) => [d.helperId, d.phase]), [['a', 'thank'], ['b', 'walk']]);
  assert.equal(h.bubbleFor('lead'), null);
  assert.equal(h.busy('lead'), false);
  assert.equal(h.phaseOf('c'), 'walk');
  assert.deepEqual(h.cancelLead('lead'), []);
});

test('reduced motion: no walk, only the thank-you bubble, which clears itself', () => {
  const h = createHandovers();
  assert.deepEqual(h.add('a', 'lead', 'brief', { reduced: true }), { mode: 'bubble', slot: 0 });
  assert.equal(h.size, 0, 'nothing walks, nothing queues');
  assert.equal(h.phaseOf('a'), null);
  assert.equal(h.bubbleFor('lead'), THANKS_TEXT);
  run(h, 1.0);
  assert.equal(h.bubbleFor('lead'), THANKS_TEXT);
  run(h, 0.4);
  assert.equal(h.bubbleFor('lead'), null);
  h.add('b', 'lead', 'brief', { reduced: true });
  h.cancelLead('lead');
  assert.equal(h.bubbleFor('lead'), null);
});

test('the item is typed by subagent type: brief, review sheet, map, and a generic folder otherwise', () => {
  assert.equal(handoverItemFor('ba-refinement-analyst'), 'brief');
  assert.equal(handoverItemFor('spec-reviewer'), 'review');
  assert.equal(handoverItemFor('blast-radius-auditor'), 'review');
  assert.equal(handoverItemFor('codebase-navigator'), 'map');
  for (const other of ['Explore', 'general-purpose', 'wiki-cartographer', '', undefined, null, 'constructor', 'toString']) assert.equal(handoverItemFor(other), 'folder', String(other));
  assert.deepEqual(Object.keys(HANDOVER_ITEM).sort(), ['ba-refinement-analyst', 'blast-radius-auditor', 'codebase-navigator', 'spec-reviewer']);
  assert.deepEqual([...HANDOVER_ITEMS], ['brief', 'review', 'map', 'folder']);
});

const lead = { id: 'L', source: 'cursor', role: 'lead-liaison', zone: 'review-room', activityState: 'reviewing', runStatus: 'running', action: 'delegating', actionLabel: '' };
const helper = { id: 'H', parentId: 'L', subagentType: 'spec-reviewer', source: 'cursor', role: 'lead-liaison', zone: 'review-room', activityState: 'scanning', runStatus: 'running' };

test('a helper that finished while its lead works hands over; the item follows its type', () => {
  const lastSeen = helper;
  const now = [lead, { ...helper, runStatus: 'done' }];
  assert.deepEqual(handoverFor(lastSeen, now, new Set(['L'])), { leadId: 'L', item: 'review' });
  // gone from the list altogether (aged out) counts as finished too
  assert.deepEqual(handoverFor({ ...lastSeen, subagentType: 'codebase-navigator' }, [lead], ['L']), { leadId: 'L', item: 'map' });
  assert.deepEqual(handoverFor({ ...lastSeen, subagentType: 'Explore' }, [lead], ['L']), { leadId: 'L', item: 'folder' });
});

test('orphan: a helper whose lead ended first, or was never a helper, or was stopped, hands over nothing', () => {
  const done = [{ ...lead, runStatus: 'done' }, { ...helper, runStatus: 'done' }];
  assert.equal(handoverFor(helper, done, new Set()), null, 'lead has no Brommie any more');
  assert.equal(handoverFor(helper, [lead, { ...helper, runStatus: 'done' }], new Set(['other'])), null);
  assert.equal(handoverFor({ ...helper, parentId: null }, [lead], new Set(['L'])), null);
  assert.equal(handoverFor(null, [lead], new Set(['L'])), null);
  assert.equal(handoverFor(helper, [lead, { ...helper, runStatus: 'stopped' }], new Set(['L'])), null);
  assert.equal(handoverFor(helper, [lead, { ...helper, runStatus: 'running' }], new Set(['L'])), null, 'still working: nothing to hand over');
  assert.equal(handoverFor(helper, undefined, undefined), null);
});

test('the cast drops a done helper, so a finished helper is what triggers the handover', () => {
  const entries = castAgents([lead, { ...helper, runStatus: 'done' }]);
  assert.deepEqual(entries.map((e) => e.id), ['L']);
  assert.deepEqual(castAgents([lead, helper]).map((e) => e.id), ['L', 'H']);
});

test('the waiting spot is beside the lead, in slots, and stays inside the room', () => {
  const rooms = buildRooms();
  const room = rooms.review;
  const at = { x: room.spot.x, z: room.spot.z };
  const spots = [0, 1, 2, 3, 4, 5].map((k) => handoverSpot(room, at, k));
  assert.deepEqual(spots[0], { x: at.x + 0.8, z: at.z + 0.6 });
  assert.deepEqual(spots[1], { x: at.x - 0.8, z: at.z + 0.6 });
  assert.equal(new Set(spots.slice(0, 5).map((s) => `${s.x}|${s.z}`)).size, 5, 'five different spots');
  assert.deepEqual(spots[5], spots[0], 'then they repeat');
  const corner = handoverSpot(room, { x: room.x1, z: room.z1 }, 0);
  assert.ok(corner.x <= room.x1 && corner.z <= room.z1, 'clamped inside the room');
  assert.deepEqual(handoverSpot(null, { x: 1, z: 2 }, 0), { x: 1.8, z: 2.6 }, 'in the corridor: no room to clamp to');
});
