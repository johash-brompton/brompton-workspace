import { test } from 'node:test';
import assert from 'node:assert/strict';
import { ROLES, buildRooms, inRect } from './public/office/office-layout.js';
import {
  ZONE_ROOM, ROLE_KEY, poseForAgent, castAgents, castChanged, standPoint, slotPoint, regionAt, laneFor, separation, agentCard, ROOM_MARGIN, highlightFor,
} from './public/office/office-agents.js';
import { SKILL_AGENT_PROFILE, WATCH_ONLY_SKILL_PROFILE } from './session-model.mjs';

const rooms = buildRooms();
const live = (over = {}) => ({ id: 'c1', source: 'cursor', role: 'ba-refinement-analyst', zone: 'refinement-studio', activityState: 'refining', runStatus: 'running', action: 'reading', actionLabel: 'brief.md', ...over });

test('every zone a skill can set has an Office room, and every role a Brommie colour', () => {
  for (const p of [...Object.values(SKILL_AGENT_PROFILE), ...Object.values(WATCH_ONLY_SKILL_PROFILE)]) {
    assert.ok(rooms[ZONE_ROOM[p.zone]], `zone ${p.zone}`);
    assert.ok(ROLES[ROLE_KEY[p.role]], `role ${p.role}`);
  }
  assert.ok(rooms[ZONE_ROOM['idle-lounge']]);
});

test('the skill rooms the plan names', () => {
  const room = (skill) => ZONE_ROOM[(SKILL_AGENT_PROFILE[skill] || WATCH_ONLY_SKILL_PROFILE[skill]).zone];
  assert.equal(room('refine-story'), 'refine');
  assert.equal(room('technical-analysis'), 'spec');
  assert.equal(room('implement-ticket'), 'workshop');
  assert.equal(room('senior-review'), 'review');
  assert.equal(room('stow-knowledge'), 'library');
  assert.equal(room('evolve-workflow'), 'workflow');
  assert.equal(room('security-scan'), 'security');
});

test('a running agent works in its skill room; a .wiki file sends it to the Library', () => {
  assert.deepEqual([poseForAgent(live()).room, poseForAgent(live()).at], ['refine', 'spot']);
  assert.equal(poseForAgent(live({ filePath: '.wiki/INDEX.md' })).room, 'library');
  assert.equal(poseForAgent(live({ filePath: '.scratch/work/BS-1/brief.md' })).room, 'refine');
  assert.equal(poseForAgent(live({ zone: 'nowhere' })).room, 'lounge');
});

test('waiting walks a lead to the front glass with an amber status; a helper never waits', () => {
  const p = poseForAgent(live({ runStatus: 'waiting', action: 'waiting' }));
  assert.deepEqual([p.room, p.at, p.status, p.state], ['lounge', 'glass', 'waiting', 'blocked']);
  assert.equal(poseForAgent(live({ runStatus: 'waiting', parentId: 'c0' })).at, 'spot');
});

test('finished, stopped and idle agents rest in the Lounge; errors stay put and show red', () => {
  assert.equal(poseForAgent(live({ runStatus: 'done', activityState: 'celebrating', zone: 'idle-lounge' })).at, 'rest');
  assert.equal(poseForAgent(live({ runStatus: 'done', activityState: 'celebrating' })).status, 'done');
  assert.equal(poseForAgent(live({ runStatus: 'stopped' })).at, 'rest');
  assert.equal(poseForAgent({ id: 'agent-lead', primary: true, source: 'fallback', runStatus: 'idle', activityState: 'idle', zone: 'idle-lounge' }).at, 'rest');
  const err = poseForAgent(live({ runStatus: 'error', activityState: 'blocked' }));
  assert.deepEqual([err.room, err.status], ['refine', 'error']);
});

test('the file-watch Brommie walks to the room a workspace change points at', () => {
  const p = poseForAgent({ id: 'agent-lead', primary: true, source: 'fallback', runStatus: 'running', activityState: 'stowing', zone: 'wiki-library', role: 'wiki-cartographer' });
  assert.deepEqual([p.room, p.at, p.role], ['library', 'spot', 'cartographer']);
});

test('two chats in one room take different slots; helpers follow their parent', () => {
  const cast = castAgents([
    live({ id: 'a' }),
    live({ id: 'h1', parentId: 'b', zone: 'codebase-vault', role: 'codebase-navigator' }),
    live({ id: 'b' }),
    live({ id: 'orphan', parentId: 'gone' }),
  ]);
  assert.deepEqual(cast.map((c) => c.id), ['a', 'b', 'h1']);
  assert.deepEqual(cast.map((c) => c.slot), [0, 1, 0]);
  assert.equal(cast[2].helper, true);
  const pa = standPoint(rooms, cast[0].pose, cast[0].slot), pb = standPoint(rooms, cast[1].pose, cast[1].slot);
  assert.ok(Math.hypot(pa.x - pb.x, pa.z - pb.z) > 0.9);
});

test('every slot in every room stays inside that room, for eight Brommies', () => {
  for (const r of Object.values(rooms)) {
    for (const base of [r.spot, r.glassSpot].filter(Boolean)) {
      const pts = Array.from({ length: 8 }, (_, k) => slotPoint(r, base, k));
      for (const p of pts) assert.ok(inRect(r, p, ROOM_MARGIN - 1e-9), `${r.id} ${p.x},${p.z}`);
    }
  }
});

test('castChanged ignores the message and notices a move or a new action', () => {
  const [a] = castAgents([live()]);
  const [same] = castAgents([live({ message: 'other words' })]);
  const [moved] = castAgents([live({ filePath: '.wiki/LOG.md' })]);
  const [acted] = castAgents([live({ action: 'editing' })]);
  assert.equal(castChanged(a, same), false);
  assert.equal(castChanged(a, moved), true);
  assert.equal(castChanged(a, acted), true);
});

test('regionAt places room spots, the corridor and the outside', () => {
  for (const r of Object.values(rooms)) assert.equal(regionAt(rooms, r.spot), r.id);
  assert.equal(regionAt(rooms, { x: 12, z: 7.75 }), 'corridor');
  assert.equal(regionAt(rooms, { x: -3, z: 7.75 }), null);
});

test('corridor lanes alternate sides and stay within a metre', () => {
  const lanes = [0, 1, 2, 3, 4, 5, 6, 7].map(laneFor);
  assert.equal(lanes[0], 0);
  assert.ok(lanes[1] > 0 && lanes[2] < 0);
  for (const l of lanes) assert.ok(Math.abs(l) <= 1);
});

test('separation pushes apart close neighbours only, and breaks an exact tie', () => {
  assert.deepEqual(separation({ x: 0, z: 0 }, [{ x: 2, z: 0 }]), { x: 0, z: 0 });
  const push = separation({ x: 0, z: 0 }, [{ x: 0.3, z: 0 }]);
  assert.ok(push.x < 0 && push.z === 0);
  assert.ok(separation({ x: 1, z: 1 }, [{ x: 1, z: 1 }]).x > 0);
});

test('the hover card names the session without any prompt text', () => {
  const card = agentCard({ ...live(), name: 'Analyst BS-3800', slashCommand: '/refine-story BS-3800', ticketId: 'BS-3800', message: 'Refining BS-3800: reading brief.md', filePath: '.scratch/work/BS-3800/brief.md' });
  assert.equal(card.title, 'Analyst BS-3800');
  assert.equal(card.meta, 'IDE chat · /refine-story BS-3800');
  assert.equal(card.status, 'Working');
  assert.equal(agentCard({ name: 'Navigator helper', parentId: 'x', subagentType: 'Explore', runStatus: 'running' }).title, 'Navigator helper (Explore)');
});

test("a focused chat lights its lead and that lead's helpers only, and blur clears them (DASH-2 Phase 5)", () => {
  const agents = [
    live({ id: 'lead-a' }), live({ id: 'h1', parentId: 'lead-a' }), live({ id: 'h2', parentId: 'lead-a' }),
    live({ id: 'lead-b' }), live({ id: 'h3', parentId: 'lead-b' }),
  ];
  const a = highlightFor(agents, ['lead-a']);
  assert.deepEqual([...a.lead], ['lead-a']);
  assert.deepEqual([...a.helpers].sort(), ['h1', 'h2']);
  const b = highlightFor(agents, ['old-id', 'lead-b']); // a resumed chat carries both ids
  assert.deepEqual([...b.lead], ['lead-b']);
  assert.deepEqual([...b.helpers], ['h3']);
  for (const blur of [[], null, undefined]) {
    const none = highlightFor(agents, blur);
    assert.equal(none.lead.size + none.helpers.size, 0);
  }
  // A helper id is never treated as a lead, even if a chat somehow carries it.
  assert.equal(highlightFor(agents, ['h1']).lead.size, 0);
});

test('a followed Brommie stands in the widest strip the chat panels leave open (DASH-2 Phase 5)', async () => {
  const { freeCentreX } = await import('./public/office/office-anchors.js');
  assert.equal(freeCentreX(1400, []), null); // no panels: keep the Brommie in the middle
  assert.equal(freeCentreX(1400, [{ x: 940, w: 440 }]), 470); // one panel on the right: centre of the left 940 px
  assert.equal(freeCentreX(1400, [{ x: 0, w: 440 }]), 920); // on the left: centre of the right strip
  // Two overlapping panels cascade: their union counts once.
  assert.equal(freeCentreX(1400, [{ x: 912, w: 440 }, { x: 940, w: 440 }]), 456);
  // Panels on both sides leave the gap between them.
  assert.equal(freeCentreX(1400, [{ x: 0, w: 400 }, { x: 1000, w: 400 }]), 700);
  // A panel dragged half off screen covers only its visible part.
  assert.equal(freeCentreX(1400, [{ x: 1200, w: 440 }]), 600);
  // Too little room left: no shift.
  assert.equal(freeCentreX(600, [{ x: 0, w: 300 }, { x: 320, w: 280 }]), null);
});
