// Agent Office helper handover (DASH-5 Phase 6 step 4, DASH-1 Phase 13, D16). Pure timing and queueing, no Three.js and
// no DOM, so node tests can import it. office-view.js moves the Brommies and the item; this module decides who is
// served when, how long each beat lasts, and when the lead shows its thank-you bubble.
//
// One handover per finished helper: the helper walks to its lead and waits its turn, the lead takes the item
// (TAKE), thanks it (THANK, bubble up), the helper is released to leave by the entrance, and the lead reads the item
// (READ) and carries on. A lead serves one helper at a time, in the order they arrived. With reduced motion there is no
// walk: the lead only shows the thank-you bubble.

export const HANDOVER_TIMING = { take: 0.6, thank: 1.2, read: 2.3 };
export const THANKS_TEXT = 'Thanks!';

/**
 * The state of every handover in flight. `canServe(leadId)` tells tick whether a lead can take an item now (it
 * stands at its station: not walking in, not leaving).
 */
export function createHandovers() {
  const byHelper = new Map(); // helper id -> { helperId, leadId, item, slot, phase, t, order }
  const bubbles = new Map(); // lead id -> seconds of thank-you bubble left (reduced motion)
  let order = 0;

  const ofLead = (leadId) => [...byHelper.values()].filter((h) => h.leadId === leadId);

  return {
    /** A helper finished and its lead is still at work. Returns the helper's waiting slot beside the lead. */
    add(helperId, leadId, item, { reduced = false } = {}) {
      if (!helperId || !leadId || byHelper.has(helperId)) return null;
      if (reduced) {
        bubbles.set(leadId, HANDOVER_TIMING.thank);
        return { mode: 'bubble', slot: 0 };
      }
      const used = new Set(ofLead(leadId).map((h) => h.slot));
      let slot = 0;
      while (used.has(slot)) slot++;
      byHelper.set(helperId, { helperId, leadId, item, slot, phase: 'walk', t: 0, order: order++ });
      return { mode: 'walk', slot };
    },

    /** The helper reached its waiting spot beside the lead. */
    arrive(helperId) {
      const h = byHelper.get(helperId);
      if (h && h.phase === 'walk') { h.phase = 'wait'; h.order = order++; }
    },

    /** The lead ended: every handover it was part of stops. Returns the helpers that were still on their way or waiting. */
    cancelLead(leadId) {
      const dropped = ofLead(leadId);
      for (const h of dropped) byHelper.delete(h.helperId);
      bubbles.delete(leadId);
      return dropped.map((h) => ({ helperId: h.helperId, phase: h.phase, item: h.item }));
    },

    /** Moves the clock on. Returns the beats that started: { type: take | thank | release | read | done, ... }. */
    tick(dt, canServe = () => true) {
      const events = [];
      for (const [leadId, left] of bubbles) {
        if (left - dt <= 0) bubbles.delete(leadId); else bubbles.set(leadId, left - dt);
      }
      const leads = new Set([...byHelper.values()].map((h) => h.leadId));
      for (const leadId of leads) {
        const list = ofLead(leadId);
        let active = list.find((h) => h.phase === 'take' || h.phase === 'thank' || h.phase === 'read');
        if (!active) {
          const next = list.filter((h) => h.phase === 'wait').sort((a, b) => a.order - b.order)[0];
          if (!next || !canServe(leadId)) continue;
          active = next;
          active.phase = 'take'; active.t = 0;
          events.push({ type: 'take', helperId: active.helperId, leadId, item: active.item });
        }
        active.t += dt;
        for (let guard = 0; guard < 3; guard++) {
          const span = HANDOVER_TIMING[active.phase];
          if (active.t < span) break;
          active.t -= span;
          if (active.phase === 'take') {
            active.phase = 'thank';
            events.push({ type: 'thank', helperId: active.helperId, leadId, item: active.item });
          } else if (active.phase === 'thank') {
            active.phase = 'read';
            events.push({ type: 'release', helperId: active.helperId, leadId, item: active.item });
            events.push({ type: 'read', helperId: active.helperId, leadId, item: active.item });
          } else {
            byHelper.delete(active.helperId);
            events.push({ type: 'done', helperId: active.helperId, leadId, item: active.item });
            break;
          }
        }
      }
      return events;
    },

    /** The phase of one helper's handover, or null. */
    phaseOf(helperId) { return byHelper.get(helperId)?.phase || null; },
    /** The slot beside its lead that a helper waits at. */
    slotOf(helperId) { return byHelper.get(helperId)?.slot ?? null; },
    /** The thank-you bubble a lead shows right now, or null. It shows during the thanks. */
    bubbleFor(leadId) {
      if (bubbles.has(leadId)) return THANKS_TEXT;
      return ofLead(leadId).some((h) => h.phase === 'thank') ? THANKS_TEXT : null;
    },
    /** True while a lead is taking, thanking or reading: it stays put and keeps its handover pose. */
    busy(leadId) { return ofLead(leadId).some((h) => h.phase === 'take' || h.phase === 'thank' || h.phase === 'read'); },
    get size() { return byHelper.size; },
  };
}
