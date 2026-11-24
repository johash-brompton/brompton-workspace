// Live agents in the Agent Office (DASH-1 Phase 6). Pure data and maths: no Three.js, no DOM, so node tests
// can import it. office-view.js turns each agent from GET /api/agents (or the SSE `agent-state-updated`
// event) into one Brommie, and this module decides where that Brommie stands and how it looks.

import { CORRIDOR, inRect } from './office-layout.js';
import { officePoseFor } from '../robot-companion.js';

// The rooms are the session model's zones made visible (dashboard/session-model.mjs SKILL_AGENT_PROFILE and
// WATCH_ONLY_SKILL_PROFILE). The Codebase Vault has no room of its own: reading code and explaining it
// happens among the books.
export const ZONE_ROOM = {
  'refinement-studio': 'refine',
  'spec-forge': 'spec',
  'workflow-lab': 'workflow',
  'wiki-library': 'library',
  'codebase-vault': 'library',
  'security-lab': 'security',
  workshop: 'workshop',
  'review-room': 'review',
  // The server still names the no-skill zone `idle-lounge` (session-model.mjs); the Office shows it as the General room.
  'idle-lounge': 'general',
  general: 'general',
};

// Dashboard role ids (server.mjs AGENT_ROLES) to the Office role keys (office-layout.js ROLES).
export const ROLE_KEY = {
  'lead-liaison': 'liaison',
  'ba-refinement-analyst': 'analyst',
  'codebase-navigator': 'navigator',
  'blast-radius-auditor': 'auditor',
  'wiki-cartographer': 'cartographer',
  'colleague-teacher': 'teacher',
};

// The item a finished helper hands to its lead (DASH-5 D16), typed by subagent type and never by what the helper found,
// so telemetry stays structural. Any type not listed hands over a plain folder.
export const HANDOVER_ITEM = {
  'ba-refinement-analyst': 'brief', // a brief folder
  'spec-reviewer': 'review', // a review sheet
  'blast-radius-auditor': 'review',
  'codebase-navigator': 'map', // a map
};
export const HANDOVER_ITEMS = ['brief', 'review', 'map', 'folder'];
export const handoverItemFor = (subagentType) => (Object.hasOwn(HANDOVER_ITEM, subagentType) ? HANDOVER_ITEM[subagentType] : 'folder');

const ROBOT_STATES = new Set(['idle', 'refining', 'scanning', 'coding', 'reviewing', 'stowing', 'celebrating', 'blocked']);
const FINISHED = new Set(['done', 'stopped']);

/**
 * True when an agent has a Brommie in the Office. A finished, stopped or idle session has none: its Brommie walks
 * out through the entrance, and an idle workspace is an empty office. A helper is present while it runs.
 */
export function isPresent(agent) {
  const a = agent || {};
  const status = String(a.runStatus || '');
  if (FINISHED.has(status)) return false;
  return !(status === 'idle' && a.activityState === 'idle') && !(a.primary && a.activityState === 'idle');
}

// The station each Office pose works at (DASH-5 D15): Read at the shelf, a search at the board, Edit and Write at the
// main surface, Bash and tests at the console. Rest, waiting and delegating stay at the surface. A tool changes the
// station inside the room; it never changes the room.
export const STATION_OF_POSE = { read: 'shelf', search: 'board', write: 'surface', run: 'console', rest: 'surface' };

/** The station a tool action (session-model.mjs actionForTool) works at. */
export const stationForAction = (action) => STATION_OF_POSE[officePoseFor(action)];

/**
 * Where one agent belongs and how it looks there. It always stands at the room's work spot: a lead that waits for
 * the developer stays at its own desk with the amber lamp, and tool activity never moves it out of its room.
 */
export function poseForAgent(agent) {
  const a = agent || {};
  const helper = Boolean(a.parentId);
  const status = String(a.runStatus || '');
  const activity = ROBOT_STATES.has(a.activityState) ? a.activityState : 'scanning';
  const role = ROLE_KEY[a.role] || 'liaison';
  // The skill's room, or the General room for a chat with no skill. A `.wiki/` file sends a skill's agent to the
  // Library; the General room's agent stays put.
  const home = ZONE_ROOM[a.zone] || 'general';
  const file = String(a.filePath || '').replace(/\\/g, '/');
  const room = file.startsWith('.wiki/') && home !== 'general' ? 'library' : home;
  // Helpers never wait for the developer (session-model.mjs), so only a lead shows the waiting pose.
  if (!helper && (status === 'waiting' || a.action === 'waiting')) {
    return { room, at: 'surface', officePose: 'rest', state: 'blocked', action: 'waiting', label: a.actionLabel || '', status: 'waiting', role };
  }
  return {
    room,
    at: stationForAction(a.action),
    officePose: officePoseFor(a.action),
    state: activity,
    action: a.action || null,
    label: a.actionLabel || '',
    status: status === 'error' ? 'error' : '',
    role,
  };
}

// Offsets from a room's work spot, so several Brommies in one room stand side by side, not in one place.
const SLOT_OFFSETS = [[0, 0], [1.0, 0.55], [-1.0, 0.55], [0, 1.15], [1.0, -0.55], [-1.0, -0.55], [2.0, 0.2], [-2.0, 0.2]];
export const ROOM_MARGIN = 0.45;

/** The k-th standing point near `base`, kept `ROOM_MARGIN` inside the room. */
export function slotPoint(room, base, k) {
  const [dx, dz] = SLOT_OFFSETS[k % SLOT_OFFSETS.length];
  const ring = Math.floor(k / SLOT_OFFSETS.length) * 0.35;
  return clampToRoom(room, { x: base.x + dx + ring, z: base.z + dz + ring });
}

export function clampToRoom(room, p) {
  return {
    x: Math.min(room.x1 - ROOM_MARGIN, Math.max(room.x0 + ROOM_MARGIN, p.x)),
    z: Math.min(room.z1 - ROOM_MARGIN, Math.max(room.z0 + ROOM_MARGIN, p.z)),
  };
}

/** The station a pose works at in its room; an unknown station is the main surface. */
export function stationOf(room, at) {
  return room.stations[at] || room.stations.surface;
}

/** The point an agent stands on for its pose. `k` is its slot among the agents sharing that station. */
export function standPoint(rooms, pose, k) {
  const room = rooms[pose.room] || rooms.general;
  return slotPoint(room, stationOf(room, pose.at).stand, k);
}

/**
 * The whole cast for one agent list: one entry per agent, with its pose and its slot. Leads keep the
 * order the server sends; helpers follow their parent. Slots are counted per room, so two leads in the
 * Refinement Studio take slots 0 and 1. An agent that is not present (see isPresent) is left out.
 */
export function castAgents(agents, max = 8) {
  const list = Array.isArray(agents) ? agents : [];
  const leads = list.filter((a) => !a.parentId && isPresent(a));
  const helpers = list.filter((a) => a.parentId && isPresent(a) && leads.some((l) => l.id === a.parentId));
  const ordered = [];
  for (const lead of leads) {
    ordered.push(lead);
    for (const h of helpers) if (h.parentId === lead.id) ordered.push(h);
  }
  const used = new Map();
  return ordered.slice(0, max * 2).map((agent) => {
    const pose = poseForAgent(agent);
    const key = `${pose.room}|${pose.at}`;
    const k = used.get(key) || 0;
    used.set(key, k + 1);
    return { id: agent.id, helper: Boolean(agent.parentId), parentId: agent.parentId || null, pose, slot: k, agent };
  });
}

/** True for any field that changes how a Brommie looks or where it goes. */
export function castChanged(a, b) {
  if (!a || !b) return true;
  const p = a.pose, q = b.pose;
  return a.slot !== b.slot || p.room !== q.room || p.at !== q.at || p.state !== q.state || p.action !== q.action || p.label !== q.label || p.status !== q.status || p.role !== q.role;
}

/** The room a point lies in, 'corridor', or null (outside the plan). Doorways count as their room. */
export function regionAt(rooms, p) {
  for (const r of Object.values(rooms)) if (inRect(r, p)) return r.id;
  if (p.z >= CORRIDOR.z0 && p.z <= CORRIDOR.z1 && p.x >= CORRIDOR.x0 && p.x <= CORRIDOR.x1) return 'corridor';
  return null;
}

/** Corridor lane for the n-th walker, so walkers in the corridor pass side by side (±1 m at most). */
export function laneFor(n) {
  if (!n) return 0;
  const step = Math.ceil(n / 2) * 0.35;
  return Math.min(1, step) * (n % 2 ? 1 : -1);
}

/**
 * Separation steering: the push that moves `p` away from every neighbour closer than `radius`, stronger
 * the closer it is. Returns { x, z } in metres per second at `strength`.
 */
export function separation(p, others, radius = 0.9, strength = 1.2) {
  let x = 0, z = 0;
  for (const o of others) {
    const dx = p.x - o.x, dz = p.z - o.z;
    const d = Math.hypot(dx, dz);
    if (d >= radius) continue;
    if (d < 1e-4) { x += strength; continue; } // two on one spot: step sideways, deterministically
    const w = (radius - d) / radius;
    x += (dx / d) * w * strength;
    z += (dz / d) * w * strength;
  }
  return { x, z };
}

/**
 * Which Brommies a focused chat panel lights up (DASH-2 Phase 5): its lead, whose id is one of the chat's
 * session ids, and every helper whose parent is one of them. Empty sets when no panel is focused.
 */
export function highlightFor(agents, sessionIds) {
  const ids = new Set((Array.isArray(sessionIds) ? sessionIds : []).filter(Boolean));
  const lead = new Set(), helpers = new Set();
  if (!ids.size) return { lead, helpers };
  for (const a of Array.isArray(agents) ? agents : []) {
    if (!a?.id) continue;
    if (a.parentId) { if (ids.has(a.parentId)) helpers.add(a.id); }
    else if (ids.has(a.id)) lead.add(a.id);
  }
  return { lead, helpers };
}

/** One line per hover card field. Never prompt text: the server only sends structural summaries. */
export function agentCard(agent) {
  const a = agent || {};
  const who = a.parentId ? `${a.name || 'Helper'}${a.subagentType ? ` (${a.subagentType})` : ''}` : a.name || 'Brommie';
  const source = a.parentId ? 'Helper' : a.source === 'bot' ? 'Bot run' : a.source === 'cursor' ? 'IDE chat' : 'Standby';
  const status = { running: 'Working', waiting: 'Waiting for you', done: 'Done', error: 'Stopped with an error', stopped: 'Stopped', idle: 'Standing by' }[a.runStatus] || 'Working';
  return {
    title: who,
    meta: [source, a.slashCommand || '', a.ticketId && !(a.slashCommand || '').includes(a.ticketId) ? a.ticketId : ''].filter(Boolean).join(' · '),
    status,
    message: a.message || '',
    file: a.filePath || '',
  };
}

/**
 * Whether a helper that just left the cast hands over to its lead. `helper` is the last agent seen for that helper,
 * `now` the agent list the server sent after it, `leadIds` the leads that still have a Brommie in the office. A
 * helper that finished (done, or gone from the list) with its lead still at work hands over; a helper whose lead ended
 * first, or that was stopped, leaves with nothing to hand over.
 */
export function handoverFor(helper, now, leadIds) {
  if (!helper?.parentId) return null;
  const same = (Array.isArray(now) ? now : []).find((a) => a.id === helper.id);
  if (same && same.runStatus !== 'done') return null;
  if (!(leadIds instanceof Set ? leadIds : new Set(leadIds || [])).has(helper.parentId)) return null;
  return { leadId: helper.parentId, item: handoverItemFor(helper.subagentType) };
}

// Where the k-th waiting helper stands beside its lead: side by side, then behind.
const HANDOVER_OFFSETS = [[0.8, 0.6], [-0.8, 0.6], [0, 1.3], [1.5, 1.0], [-1.5, 1.0]];
export function handoverSpot(room, lead, k) {
  const [dx, dz] = HANDOVER_OFFSETS[k % HANDOVER_OFFSETS.length];
  const p = { x: lead.x + dx, z: lead.z + dz };
  return room ? clampToRoom(room, p) : p;
}
