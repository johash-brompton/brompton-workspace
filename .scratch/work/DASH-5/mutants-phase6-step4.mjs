// DASH-5 Phase 6 step 4 mutant check (AGENTS.md section 2 rule 4): flip one changed logic line at a time and
// confirm the tests fail, then restore it. Run from the workspace (or worktree) root:
//   node .scratch/work/DASH-5/mutants-phase6-step4.mjs
// office-view.js, office-handover-items.js and office.css hold DOM and Three.js code that node tests cannot import;
// they are checked live in the browser pane (see the plan's Session log).
import fs from 'node:fs';
import { spawnSync } from 'node:child_process';

const H = 'dashboard/public/office/office-handover.js';
const AGENTS = 'dashboard/public/office/office-agents.js';
const TESTS = ['dashboard/office-handover.test.mjs', 'dashboard/office-agents.test.mjs', 'dashboard/office-stations.test.mjs'];

const MUTANTS = [
  // office-handover.js: timing and text
  [H, 'take lasts 0.7 s', 'take: 0.6,', 'take: 0.7,'],
  [H, 'thank lasts 1.5 s', 'thank: 1.2,', 'thank: 1.5,'],
  [H, 'read lasts 1 s', 'read: 2.3 }', 'read: 1 }'],
  [H, 'thank-you text changes', "THANKS_TEXT = 'Thanks!'", "THANKS_TEXT = 'Cheers'"],
  // add
  [H, 'a missing helper id is accepted', 'if (!helperId || !leadId || byHelper.has(helperId)) return null;', 'if (!leadId || byHelper.has(helperId)) return null;'],
  [H, 'a missing lead id is accepted', 'if (!helperId || !leadId || byHelper.has(helperId)) return null;', 'if (!helperId || byHelper.has(helperId)) return null;'],
  [H, 'a helper is added twice', 'if (!helperId || !leadId || byHelper.has(helperId)) return null;', 'if (!helperId || !leadId) return null;'],
  [H, 'reduced motion still walks', 'if (reduced) {', 'if (false) {'],
  [H, 'reduced motion always bubbles', 'if (reduced) {', 'if (true) {'],
  [H, 'reduced bubble shows for take time', 'bubbles.set(leadId, HANDOVER_TIMING.thank);', 'bubbles.set(leadId, HANDOVER_TIMING.take);'],
  [H, 'reduced bubble shows for read time', 'bubbles.set(leadId, HANDOVER_TIMING.thank);', 'bubbles.set(leadId, HANDOVER_TIMING.read);'],
  [H, 'every helper takes slot 0', 'while (used.has(slot)) slot++;', 'while (used.has(slot) && false) slot++;'],
  [H, 'slots count from 1', 'let slot = 0;', 'let slot = 1;'],
  [H, 'slot ignores other leads', 'new Set(ofLead(leadId).map((h) => h.slot))', 'new Set([...byHelper.values()].map((h) => h.slot))'],
  [H, 'a new helper starts waiting', "slot, phase: 'walk', t: 0", "slot, phase: 'wait', t: 0"],
  [H, 'the mode is always walk', "return { mode: 'walk', slot };", "return { mode: 'bubble', slot };"],
  // arrive
  [H, 'arrive moves any phase', "if (h && h.phase === 'walk') {", 'if (h) {'],
  [H, 'arrive never queues', "h.phase = 'wait'; h.order", "h.phase = 'walk'; h.order"],
  [H, 'arrival order is not kept', 'h.order = order++; }', 'h.order = h.order; }'],
  // cancelLead
  [H, 'cancel keeps the handovers', 'for (const h of dropped) byHelper.delete(h.helperId);', ''],
  [H, 'cancel keeps the reduced bubble', 'bubbles.delete(leadId);\n      return dropped', 'return dropped'],
  [H, 'cancel drops every lead', 'const dropped = ofLead(leadId);', 'const dropped = [...byHelper.values()];'],
  [H, 'cancel hides the phase', 'phase: h.phase, item: h.item', "phase: 'walk', item: h.item"],
  // tick
  [H, 'the reduced bubble never clears', 'if (left - dt <= 0) bubbles.delete(leadId)', 'if (left - dt <= -99) bubbles.delete(leadId)'],
  [H, 'the reduced bubble ignores the clock', 'else bubbles.set(leadId, left - dt);', 'else bubbles.set(leadId, left);'],
  [H, 'a lead serves two helpers at once', "let active = list.find((h) => h.phase === 'take' || h.phase === 'thank' || h.phase === 'read');", 'let active = null;'],
  [H, 'reading does not block the queue', "let active = list.find((h) => h.phase === 'take' || h.phase === 'thank' || h.phase === 'read');", "let active = list.find((h) => h.phase === 'take' || h.phase === 'thank');"],
  [H, 'the queue is last come first served', 'sort((a, b) => a.order - b.order)', 'sort((a, b) => b.order - a.order)'],
  [H, 'a lead that cannot serve is served', 'if (!next || !canServe(leadId)) continue;', 'if (!next) continue;'],
  [H, 'a walking helper is served', "filter((h) => h.phase === 'wait')", "filter((h) => h.phase === 'wait' || h.phase === 'walk')"],
  [H, 'take starts mid-clock', "active.phase = 'take'; active.t = 0;", "active.phase = 'take'; active.t = 0.5;"],
  [H, 'take event is not sent', "events.push({ type: 'take', helperId: active.helperId, leadId, item: active.item });", ''],
  [H, 'the clock runs double', 'active.t += dt;', 'active.t += dt * 2;'],
  [H, 'a beat ends early', 'if (active.t < span) break;', 'if (active.t < span * 0.5) break;'],
  [H, 'the carry-over is lost', 'active.t -= span;', 'active.t = 0;'],
  [H, 'take skips the thanks', "if (active.phase === 'take') {\n            active.phase = 'thank';", "if (active.phase === 'take') {\n            active.phase = 'read';"],
  [H, 'thank event is not sent', "events.push({ type: 'thank', helperId: active.helperId, leadId, item: active.item });", ''],
  [H, 'thank never ends', "} else if (active.phase === 'thank') {\n            active.phase = 'read';", "} else if (active.phase === 'thank') {\n            active.phase = 'thank';"],
  [H, 'release event is not sent', "events.push({ type: 'release', helperId: active.helperId, leadId, item: active.item });", ''],
  [H, 'read event is not sent', "events.push({ type: 'read', helperId: active.helperId, leadId, item: active.item });", ''],
  [H, 'done never removes the handover', 'byHelper.delete(active.helperId);\n            events.push', 'events.push'],
  [H, 'done event is not sent', "events.push({ type: 'done', helperId: active.helperId, leadId, item: active.item });", ''],
  [H, 'the loop does not stop after done', "            break;\n          }\n        }", '          }\n        }'],
  // readers
  [H, 'phase of a missing helper is not null', "byHelper.get(helperId)?.phase || null", "byHelper.get(helperId)?.phase || 'walk'"],
  [H, 'slot of a missing helper is 0', 'byHelper.get(helperId)?.slot ?? null', 'byHelper.get(helperId)?.slot ?? 0'],
  [H, 'the reduced bubble is not read', 'if (bubbles.has(leadId)) return THANKS_TEXT;', ''],
  [H, 'the bubble shows during the read', "ofLead(leadId).some((h) => h.phase === 'thank') ? THANKS_TEXT : null", "ofLead(leadId).some((h) => h.phase === 'thank' || h.phase === 'read') ? THANKS_TEXT : null"],
  [H, 'the bubble shows during the take', "ofLead(leadId).some((h) => h.phase === 'thank') ? THANKS_TEXT : null", "ofLead(leadId).some((h) => h.phase === 'thank' || h.phase === 'take') ? THANKS_TEXT : null"],
  [H, 'the lead is not busy while reading', "ofLead(leadId).some((h) => h.phase === 'take' || h.phase === 'thank' || h.phase === 'read'); },", "ofLead(leadId).some((h) => h.phase === 'take' || h.phase === 'thank'); },"],
  [H, 'the lead is busy while a helper waits', "ofLead(leadId).some((h) => h.phase === 'take' || h.phase === 'thank' || h.phase === 'read'); },", "ofLead(leadId).some((h) => h.phase !== 'walk'); },"],
  [H, 'size is always zero', 'get size() { return byHelper.size; }', 'get size() { return 0; }'],
  // office-agents.js
  [AGENTS, 'brief folder for the wrong type', "'ba-refinement-analyst': 'brief'", "'ba-refinement-analyst': 'folder'"],
  [AGENTS, 'spec-reviewer hands a map', "'spec-reviewer': 'review'", "'spec-reviewer': 'map'"],
  [AGENTS, 'auditor hands a brief', "'blast-radius-auditor': 'review'", "'blast-radius-auditor': 'brief'"],
  [AGENTS, 'navigator hands a review sheet', "'codebase-navigator': 'map'", "'codebase-navigator': 'review'"],
  [AGENTS, 'item list loses the generic folder', "['brief', 'review', 'map', 'folder']", "['brief', 'review', 'map']"],
  [AGENTS, 'inherited keys count as types', "(Object.hasOwn(HANDOVER_ITEM, subagentType) ? HANDOVER_ITEM[subagentType] : 'folder')", "(HANDOVER_ITEM[subagentType] || 'folder')"],
  [AGENTS, 'unknown type hands a brief', "HANDOVER_ITEM[subagentType] : 'folder')", "HANDOVER_ITEM[subagentType] : 'brief')"],
  [AGENTS, 'a lead hands over', 'if (!helper?.parentId) return null;', ''],
  [AGENTS, 'a stopped helper hands over', "if (same && same.runStatus !== 'done') return null;", ''],
  [AGENTS, 'a done helper does not hand over', "if (same && same.runStatus !== 'done') return null;", 'if (same) return null;'],
  [AGENTS, 'a helper hands over to an absent lead', "(leadIds instanceof Set ? leadIds : new Set(leadIds || [])).has(helper.parentId)", 'true'],
  [AGENTS, 'a lead list is not accepted', '(leadIds instanceof Set ? leadIds : new Set(leadIds || []))', '(leadIds)'],
  [AGENTS, 'the handover goes to nobody', 'return { leadId: helper.parentId, item: handoverItemFor(helper.subagentType) };', "return { leadId: '', item: handoverItemFor(helper.subagentType) };"],
  [AGENTS, 'the item ignores the type', 'item: handoverItemFor(helper.subagentType) }', "item: 'folder' }"],
  [AGENTS, 'the spot is not clamped to the room', 'return room ? clampToRoom(room, p) : p;', 'return p;'],
  [AGENTS, 'the spot ignores the slot', 'HANDOVER_OFFSETS[k % HANDOVER_OFFSETS.length]', 'HANDOVER_OFFSETS[0]'],
  [AGENTS, 'the slots never repeat', 'HANDOVER_OFFSETS[k % HANDOVER_OFFSETS.length]', 'HANDOVER_OFFSETS[Math.min(k, 4)]'],
  [AGENTS, 'the spot is beside the wrong lead', 'const p = { x: lead.x + dx, z: lead.z + dz };', 'const p = { x: dx, z: dz };'],
  [AGENTS, 'first slot is on the lead', '[[0.8, 0.6], [-0.8, 0.6]', '[[0, 0], [-0.8, 0.6]'],
];

const survived = [];
for (const [file, name, from0, to0] of MUTANTS) {
  const original = fs.readFileSync(file, 'utf8');
  const nl = original.includes('\r\n') ? '\r\n' : '\n'; // the repository checks out with CRLF on Windows
  const from = from0.replaceAll('\n', nl), to = to0.replaceAll('\n', nl);
  if (!original.includes(from)) { console.log(`SKIP (pattern missing) ${name}`); survived.push(`${name} (pattern missing)`); continue; }
  if (from === to) { console.log(`SKIP (no-op) ${name}`); continue; }
  fs.writeFileSync(file, original.replace(from, () => to));
  let result;
  try {
    result = spawnSync(process.execPath, ['--test', ...TESTS], { encoding: 'utf8', timeout: 60000 });
  } finally {
    fs.writeFileSync(file, original);
  }
  const killed = result.status !== 0;
  console.log(`${killed ? 'killed  ' : 'SURVIVED'} ${name}`);
  if (!killed) survived.push(name);
}
console.log(survived.length ? `\nSurvivors: ${survived.join('; ')}` : '\nAll mutants killed.');
process.exit(survived.length ? 1 : 0);
