// Pure Brommie model: tiers, lamp, ritual, poses, face expressions and dock layout.
// No React and no three.js, so it is easy to reason about.
// Behaviour follows .wiki/architecture/dashboard-robot.md; the V2 look and gestures are described in index.tsx.

export type TierName = 'selected' | 'lead' | 'helper' | 'static';

export interface Tier {
  dprCap: number;
  fps: number;
  detail: 'full' | 'simple';
  pmrem: boolean;
  continuous: boolean;
}

export const RENDER_TIERS: Record<TierName, Tier> = {
  selected: { dprCap: 2, fps: 60, detail: 'full', pmrem: true, continuous: true },
  lead: { dprCap: 2, fps: 30, detail: 'full', pmrem: true, continuous: true },
  helper: { dprCap: 1, fps: 24, detail: 'simple', pmrem: false, continuous: true },
  static: { dprCap: 1, fps: 0, detail: 'simple', pmrem: false, continuous: false },
};

export function selectTier(o: {
  selected?: boolean;
  helper?: boolean;
  visible?: boolean;
  documentHidden?: boolean;
  reduceMotion?: boolean;
  frozen?: boolean;
}): TierName {
  if (o.visible === false || o.documentHidden || o.reduceMotion || o.frozen) return 'static';
  if (o.helper) return 'helper';
  return o.selected ? 'selected' : 'lead';
}

export function cappedPixelRatio(dpr: number, tier: TierName): number {
  const safe = Number.isFinite(dpr) && dpr > 0 ? dpr : 1;
  return Math.min(Math.max(safe, 1), RENDER_TIERS[tier].dprCap);
}

/* ------------------------------------------------------------------ server data */

export interface AgentRole {
  id: string;
  label?: string;
  shortName?: string;
  accent?: string;
  prop?: string;
}

export interface Zone {
  id: string;
  label?: string;
  description?: string;
}

export interface TimelineStep {
  at?: string;
  label?: string;
}

export interface ChatLine {
  role?: string;
  text?: string;
}

export interface PendingQuestion {
  question?: string;
  options?: Array<{ id: string; label: string }>;
  malformed?: boolean;
}

export interface Agent {
  id: string;
  name: string;
  role: string;
  primary?: boolean;
  source?: string;
  ticketId?: string | null;
  zone?: string;
  activityState?: string;
  action?: string | null;
  actionLabel?: string;
  filePath?: string;
  message?: string;
  runStatus?: string;
  reconnecting?: boolean;
  parentId?: string | null;
  subagentType?: string;
  slashCommand?: string | null;
  chatId?: string | null;
  runMode?: string | null;
  timeline?: TimelineStep[];
  messages?: ChatLine[];
  pendingQuestion?: PendingQuestion | null;
  updatedAt?: string;
}

export interface AgentState {
  agents: Agent[];
  roles: AgentRole[];
  zones: Zone[];
}

export const STATES = ['idle', 'refining', 'scanning', 'coding', 'reviewing', 'stowing', 'blocked', 'celebrating'] as const;
export const ACTIONS = [
  'reading', 'searching', 'editing', 'testing', 'terminal', 'consulting', 'delegating', 'thinking', 'waiting', 'replying',
] as const;

export const FALLBACK_ROLE: AgentRole = { id: 'lead-liaison', accent: '#3b82f6', prop: 'blueprint-cube' };

export function normaliseAgentState(raw: unknown): AgentState {
  const r = (raw && typeof raw === 'object' ? raw : {}) as Partial<AgentState>;
  return {
    agents: Array.isArray(r.agents) ? r.agents.filter((a) => a && typeof a.id === 'string') : [],
    roles: Array.isArray(r.roles) ? r.roles : [],
    zones: Array.isArray(r.zones) ? r.zones : [],
  };
}

/** What the run is, in one word, for chips and the live region. Empty when there is nothing to flag. */
export function statusOf(a: Agent): '' | 'reconnecting' | 'waiting' | 'error' | 'done' | 'stopped' | 'running' {
  if (a.reconnecting) return 'reconnecting';
  const s = a.runStatus || '';
  if (s === 'waiting' || s === 'error' || s === 'done' || s === 'stopped' || s === 'running') return s;
  return '';
}

export const STATUS_LABELS: Record<string, string> = {
  reconnecting: 'Reconnecting', waiting: 'Needs you', error: 'Error', done: 'Done', stopped: 'Stopped', running: 'Working',
};

/** Dashboard colour token for a status. */
export function statusToken(a: Agent): string {
  const s = statusOf(a);
  if (s === 'error') return 'red';
  if (s === 'waiting' || s === 'reconnecting') return 'amber';
  if (s === 'done') return 'green';
  if (s === 'running') return 'accent';
  return 'grey';
}

export function sourceLabel(a: Agent): string {
  if (a.parentId) return 'Helper';
  if (a.source === 'bot') return 'Bot';
  if (a.source === 'cursor') return 'Cursor';
  if (a.source === 'claude') return 'Claude';
  return 'Standby';
}

export const isWorking = (a: Agent) =>
  (a.activityState || 'idle') !== 'idle' || a.runStatus === 'running' || a.runStatus === 'waiting';

/** "3 s", "4 min", "2 h" since an ISO timestamp. Empty for a missing or future time. */
export function ago(iso: string | undefined, now: number): string {
  const at = iso ? Date.parse(iso) : NaN;
  if (!Number.isFinite(at)) return '';
  const s = Math.max(0, Math.round((now - at) / 1000));
  if (s < 5) return 'now';
  if (s < 60) return `${s} s`;
  if (s < 3600) return `${Math.round(s / 60)} min`;
  if (s < 86400) return `${Math.round(s / 3600)} h`;
  return `${Math.round(s / 86400)} d`;
}

/* ------------------------------------------------------------------ palette */

export const PALETTE = {
  // Pearl ceramic on the dark dashboard, a cooler satin on the light one so the outline holds on white.
  dark: { shell: 0xe6e9ef, plate: 0xb9c0cc, trim: 0xaab3c2, rubber: 0x16181d, gap: 0x0a0c11, glass: 0x05070b, exposure: 1.0 },
  light: { shell: 0xcdd3dd, plate: 0xa3acba, trim: 0x6f7a8c, rubber: 0x2a2f3a, gap: 0x141821, glass: 0x070a10, exposure: 0.92 },
  amber: 0xff9f0a,
  red: 0xff453a,
  green: 0x30d158,
};

/* ------------------------------------------------------------------ lamp */

export type LampColor = 'accent' | 'amber' | 'red' | 'green';
export interface Lamp {
  color: LampColor;
  pulse: 'none' | 'breathe' | 'double';
  ring: boolean;
}

/** Waiting breathes amber, an error blinks red twice, done holds green while celebrating. */
export function lampForStatus(o: { status?: string; state?: string; action?: string | null }): Lamp {
  const { status = '', state = '', action = null } = o;
  if (status === 'error') return { color: 'red', pulse: 'double', ring: true };
  if (status === 'waiting' || action === 'waiting') return { color: 'amber', pulse: 'breathe', ring: true };
  if (status === 'done' && state === 'celebrating') return { color: 'green', pulse: 'none', ring: true };
  if (state === 'blocked') return { color: 'amber', pulse: 'none', ring: false };
  return { color: 'accent', pulse: 'none', ring: false };
}

/** 0..1 intensity multiplier for a lamp pulse at time t (seconds). */
export function lampPulse(pulse: Lamp['pulse'], t: number): number {
  if (pulse === 'breathe') return 0.65 + 0.35 * Math.sin(t * 2.2);
  if (pulse === 'double') {
    const c = t % 1.6;
    return (c < 0.15 || (c > 0.3 && c < 0.45)) ? 0.15 : 1;
  }
  return 1;
}

/* ------------------------------------------------------------------ ritual */

export const RITUAL_ACTIONS: readonly string[] = ['reading', 'searching', 'consulting'];
export const RITUAL_TIMING = { arrive: 0.5, inspect: 1.8, file: 0.55, rest: 0.35 } as const;
export const RITUAL_PHASES = ['arrive', 'inspect', 'file', 'rest'] as const;
export type RitualPhaseName = (typeof RITUAL_PHASES)[number];
export const RITUAL_CYCLE = RITUAL_PHASES.reduce((s, p) => s + RITUAL_TIMING[p], 0); // 3.2 s

export function ritualPhase(elapsed: number, quiet = false): { phase: RitualPhaseName; progress: number } {
  if (quiet) return { phase: 'inspect', progress: 1 };
  const local = ((Math.max(0, elapsed) % RITUAL_CYCLE) + RITUAL_CYCLE) % RITUAL_CYCLE;
  let edge = 0;
  for (const phase of RITUAL_PHASES) {
    const span = RITUAL_TIMING[phase];
    if (local < edge + span) return { phase, progress: (local - edge) / span };
    edge += span;
  }
  return { phase: 'rest', progress: 1 };
}

/** Start time of the ritual after a setAgent-style update; a repeated action keeps its cycle. */
export function nextRitualStart(o: {
  action: string | null; label: string; nextAction: string | null; nextLabel: string; start: number; now: number;
}): number {
  if (o.nextAction === o.action && o.nextLabel === o.label) return o.start;
  if (o.nextAction !== o.action || !o.nextAction || !RITUAL_ACTIONS.includes(o.nextAction)) return o.now;
  const { phase } = ritualPhase(o.now - o.start);
  if (phase === 'arrive' || phase === 'inspect') return o.now - (RITUAL_TIMING.arrive + RITUAL_TIMING.inspect);
  return o.start;
}

export const PACKET_POINTER_REACH = 0.12;
export const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));

export function packetPointerOffset(lookX: number, lookY: number, near: number) {
  const pull = clamp(near || 0, 0, 1) * PACKET_POINTER_REACH;
  return { x: clamp(lookX || 0, -1, 1) * pull, y: -clamp(lookY || 0, -1, 1) * pull };
}

/** 0..1: how close a pointer is, falling to 0 at 1.5 canvas widths. */
export function pointerNearness(dx: number, dy: number, width: number): number {
  const d = Math.hypot(dx, dy);
  return clamp(1 - d / (1.5 * Math.max(1, width)), 0, 1);
}

/* ------------------------------------------------------------------ fold */

export const FOLD_STOW_AT = 0.35;
export const FOLD_OMEGA = 7;

/** A finished robot folds once idle; an error robot stays standing so the red lamp shows. */
export function restingFold(status: string | undefined, state: string): number {
  return (status === 'done' || status === 'stopped') && state === 'idle' ? 0.85 : 0;
}

/* ------------------------------------------------------------------ poses */

/** Arm: fwd (raise forward), out (away from the body), elbow (bend forward), roll (forearm sideways). Radians. */
export interface ArmPose { fwd: number; out: number; elbow: number; roll?: number }
export interface Pose {
  left: ArmPose; // the hologram hand (screen left)
  right: ArmPose; // the prop hand (screen right)
  headPitch: number;
  headYaw: number;
  /** Head roll: the quizzical tilt. */
  headTilt: number;
  lean: number;
  /** Tapping or typing: adds a small oscillation to the forearms. */
  tap: number;
  /** Sweep the head left and right by this many radians. */
  pan: number;
  /** Slow sweep of the right arm, for scanning and talking with the hands. */
  swing: number;
  /** Nod amplitude. */
  nod: number;
}

const arm = (fwd: number, out: number, elbow: number, roll = 0): ArmPose => ({ fwd, out, elbow, roll });
const base = (): Pose => ({
  // At rest the right hand presents the role prop, which floats above the palm.
  left: arm(0.1, 0.16, 0.25), right: arm(0.62, 0.2, 1.0),
  headPitch: 0, headYaw: 0, headTilt: 0, lean: 0, tap: 0, pan: 0, swing: 0, nod: 0,
});
const make = (p: Partial<Pose>): Pose => ({ ...base(), ...p });

export const FOLDED_ARMS = { left: arm(0.5, -0.08, 1.9), right: arm(0.5, -0.08, 1.9) };
export const WAVE_ARM = arm(0.2, 1.3, 0.15, 1.55);
export const DRAG_ARMS = { left: arm(0.2, 0.75, 0.5), right: arm(0.2, 0.75, 0.5) };
export const CHEER_ARMS = { left: arm(0.3, 2.3, 0.3), right: arm(0.3, 2.3, 0.3) };

export const STATE_POSES: Record<string, Pose> = {
  idle: make({}),
  refining: make({ left: arm(0.9, 0.3, 1.0), right: arm(0.7, 0.22, 1.0), headPitch: 0.08, headTilt: -0.05, nod: 0.04, swing: 0.06 }),
  scanning: make({ left: arm(0.25, 0.2, 0.5), right: arm(1.0, 0.3, 0.45), pan: 0.12, swing: 0.16 }),
  coding: make({ left: arm(0.35, 0.1, 1.15), right: arm(0.35, 0.1, 1.15), headPitch: 0.14, tap: 1, nod: 0.02 }),
  reviewing: make({ left: arm(0.9, 0.3, 1.0), right: arm(0.95, 0.24, 0.8), headPitch: 0.06, nod: 0.06, swing: 0.08 }),
  stowing: make({ left: arm(0.7, 0.08, 1.1), right: arm(0.7, 0.08, 1.1), headPitch: 0.14, nod: 0.05 }),
  blocked: make({ left: arm(0.15, 0.25, 0.6), right: arm(0.8, 0.4, 1.9), headPitch: 0.06, headTilt: 0.2, pan: 0.06 }),
  celebrating: make({ left: CHEER_ARMS.left, right: CHEER_ARMS.right, headPitch: -0.14, tap: 0.5 }),
};

export const ACTION_POSES: Record<string, Pose> = {
  reading: make({ left: arm(0.95, 0.34, 1.05), right: arm(0.2, 0.18, 0.5), headPitch: 0.1, headTilt: -0.04 }),
  searching: make({ left: arm(0.25, 0.2, 0.55), right: arm(0.95, 0.16, 0.6), pan: 0.1, swing: 0.1 }),
  editing: make({ left: arm(0.35, 0.1, 1.15), right: arm(0.35, 0.1, 1.15), headPitch: 0.14, tap: 1, nod: 0.02 }),
  testing: make({ left: arm(0.95, 0.34, 1.05), right: arm(0.8, 0.26, 1.2), headPitch: 0.06, tap: 0.4, nod: 0.05 }),
  terminal: make({ left: arm(0.25, 0.18, 0.5), right: arm(0.95, 0.3, 1.0), headPitch: 0.06, headYaw: 0.12, tap: 0.7 }),
  consulting: make({ left: arm(0.9, 0.22, 1.0), right: arm(0.9, 0.22, 1.0), headPitch: 0.04 }),
  delegating: make({ left: arm(0.2, 0.2, 0.5), right: arm(1.0, 0.2, 0.9), headYaw: 0.14, headPitch: -0.1, swing: 0.06 }),
  thinking: make({ left: arm(0.5, -0.12, 1.5), right: arm(0.95, -0.1, 2.15), headPitch: -0.04, headYaw: 0.1, headTilt: 0.14 }),
  waiting: make({ left: arm(0.2, 0.2, 0.45), right: arm(0.3, 1.5, 0.2, 1.4), headPitch: -0.06 }),
  replying: make({ left: arm(0.25, 0.2, 0.55), right: arm(0.75, 0.4, 1.0), headPitch: -0.04, swing: 0.18 }),
};

export function poseFor(action: string | null | undefined, state: string): Pose {
  if (action && ACTION_POSES[action]) return ACTION_POSES[action];
  return STATE_POSES[state] || STATE_POSES.idle;
}

/* ------------------------------------------------------------------ holograms and props */

/** What floats in front of the robot. Canvas screens: doc, code, tests, terminal. 3D objects: orb, drone, radar. */
export type Holo = 'doc' | 'code' | 'tests' | 'terminal' | 'orb' | 'drone' | 'radar' | null;
export const SCREEN_HOLOS: readonly string[] = ['doc', 'code', 'tests', 'terminal'];

export function holoFor(action: string | null | undefined, state: string): Holo {
  switch (action) {
    case 'reading': return 'doc';
    case 'consulting': return 'orb';
    case 'searching': return 'radar';
    case 'editing': return 'code';
    case 'testing': return 'tests';
    case 'terminal': return 'terminal';
    case 'delegating': return 'drone';
    default: break;
  }
  if (action) return null;
  if (state === 'refining') return 'doc';
  if (state === 'coding') return 'code';
  if (state === 'reviewing') return 'tests';
  return null;
}

/** The key deck shows while the robot types. */
export const showsKeyDeck = (action: string | null | undefined, state: string) =>
  action === 'editing' || (!action && state === 'coding');

/** Where the role prop rides while the hands are busy. */
export const HOLSTER_SPOTS = {
  shoulder: { x: -0.86, y: 1.56, z: 0.02 },
  back: { x: 0.86, y: 1.6, z: -0.12 },
} as const;
export const HOLSTER_SCALE = { full: 0.5, simple: 0.62 } as const;

export function holsterSpot(action: string | null | undefined): keyof typeof HOLSTER_SPOTS {
  return action === 'reading' || action === 'testing' ? 'back' : 'shoulder';
}

/** Action poses holster the prop; state poses hold it. Coding needs both hands for the key deck. */
export const isHolstered = (action: string | null | undefined, state = '') => Boolean(action) || state === 'coding' || state === 'celebrating';

/* ------------------------------------------------------------------ face */

export type EyeShape = 'pill' | 'arc' | 'closed' | 'heart' | 'spiral';
export type Mouth = 'none' | 'smile' | 'flat' | 'o' | 'grin' | 'frown' | 'talk';
export type Glyph = 'none' | 'dots' | 'question' | 'alert' | 'zzz';
export type Saccade = 'none' | 'read' | 'steps' | 'sweep' | 'type';

/** The face the visor shows for one expression. Eye numbers are multipliers of the resting eye. */
export interface Expression {
  shape: EyeShape;
  /** Eye height, 0 closed .. 1 resting. */
  open: number;
  /** Eye width multiplier. */
  wide: number;
  /** Positive leans the inner corners down (determined); negative leans the outer corners down (worried). */
  tilt: number;
  mouth: Mouth;
  glyph: Glyph;
  saccade: Saccade;
  /** A scan line sweeps the visor. */
  beam: boolean;
  /** Fixed gaze offset, -1..1. */
  gx: number;
  gy: number;
}

const face = (p: Partial<Expression>): Expression => ({
  shape: 'pill', open: 1, wide: 1, tilt: 0, mouth: 'smile', glyph: 'none', saccade: 'none', beam: false, gx: 0, gy: 0, ...p,
});

export const EXPRESSIONS: Record<string, Expression> = {
  idle: face({}),
  reading: face({ open: 0.86, mouth: 'flat', saccade: 'read' }),
  refining: face({ open: 0.84, mouth: 'flat', saccade: 'steps' }),
  scanning: face({ wide: 1.08, mouth: 'o', saccade: 'sweep', beam: true }),
  coding: face({ open: 0.74, tilt: 0.2, mouth: 'flat', saccade: 'type' }),
  reviewing: face({ open: 0.6, wide: 1.08, tilt: 0.08, mouth: 'flat', saccade: 'sweep', beam: true }),
  stowing: face({ open: 0.95, mouth: 'smile' }),
  terminal: face({ open: 0.82, mouth: 'flat', saccade: 'type' }),
  consulting: face({ wide: 1.06, mouth: 'o' }),
  delegating: face({ wide: 1.04, mouth: 'smile' }),
  thinking: face({ open: 0.9, mouth: 'flat', glyph: 'dots', gx: 0.5, gy: -0.6 }),
  waiting: face({ wide: 1.08, mouth: 'o', glyph: 'question' }),
  replying: face({ open: 0.96, mouth: 'talk' }),
  blocked: face({ open: 0.72, tilt: -0.16, mouth: 'frown', glyph: 'alert' }),
  celebrating: face({ shape: 'arc', mouth: 'grin' }),
  // Gesture and mood faces.
  drag: face({ open: 1.18, wide: 1.14, mouth: 'o' }),
  happy: face({ shape: 'arc', mouth: 'grin' }),
  pet: face({ shape: 'heart', mouth: 'grin' }),
  dizzy: face({ shape: 'spiral', mouth: 'o' }),
  asleep: face({ shape: 'closed', mouth: 'none', glyph: 'zzz' }),
  parked: face({ shape: 'closed', mouth: 'smile' }),
  error: face({ open: 0.8, tilt: -0.22, mouth: 'frown', glyph: 'alert' }),
  surprised: face({ open: 1.2, wide: 1.1, mouth: 'o' }),
};

export const ACTION_EXPRESSION: Record<string, string> = {
  reading: 'reading', searching: 'scanning', editing: 'coding', testing: 'reviewing', terminal: 'terminal',
  consulting: 'consulting', delegating: 'delegating', thinking: 'thinking', waiting: 'waiting', replying: 'replying',
};

/** Which face a robot shows. Gestures win over the run, and the run status wins over the activity. */
export function expressionFor(o: {
  action?: string | null; state?: string; status?: string;
  dragging?: boolean; petted?: boolean; dizzy?: boolean; happy?: boolean; surprised?: boolean; asleep?: boolean; parked?: boolean;
}): string {
  if (o.dizzy) return 'dizzy';
  if (o.dragging) return 'drag';
  if (o.petted) return 'pet';
  if (o.happy) return 'happy';
  if (o.surprised) return 'surprised';
  if (o.parked) return 'parked';
  if (o.status === 'error') return 'error';
  if (o.status === 'waiting') return 'waiting';
  if (o.action && ACTION_EXPRESSION[o.action]) return ACTION_EXPRESSION[o.action];
  if (o.asleep) return 'asleep';
  return o.state && EXPRESSIONS[o.state] ? o.state : 'idle';
}

/** Seconds a robot must stand idle, with nothing near it, before it dozes off. */
export const DOZE_AFTER = 75;

/* ------------------------------------------------------------------ dock layout */

export const POD_FULL = { width: 204, height: 216 } as const;
export const POD_HELPER = { width: 136, height: 144 } as const;
export const DOCK = { right: 14, bottom: 10, gap: 4, rowGap: 44, top: 56, edge: 6 } as const;

/** Distance from the right and bottom viewport edges, in CSS pixels. It survives a window resize. */
export interface PodPos { r: number; b: number }

export const podSize = (helper: boolean) => (helper ? POD_HELPER : POD_FULL);

export function clampPos(p: PodPos, helper: boolean, vw: number, vh: number): PodPos {
  const s = podSize(helper);
  return {
    r: clamp(p.r, DOCK.edge, Math.max(DOCK.edge, vw - s.width - DOCK.edge)),
    b: clamp(p.b, DOCK.edge, Math.max(DOCK.edge, vh - s.height - DOCK.top)),
  };
}

/**
 * Bottom-right dock: the first pod sits in the corner and the rest run to its left, wrapping upward.
 * Pods the developer dragged keep their own spot and take no dock cell.
 */
export function dockLayout(
  pods: Array<{ id: string; helper: boolean }>,
  saved: Record<string, PodPos | undefined>,
  vw: number,
  vh: number,
): Record<string, PodPos> {
  const out: Record<string, PodPos> = {};
  let r: number = DOCK.right;
  let b: number = DOCK.bottom;
  for (const p of pods) {
    const s = podSize(p.helper);
    const own = saved[p.id];
    if (own) { out[p.id] = clampPos(own, p.helper, vw, vh); continue; }
    if (r > DOCK.right && r + s.width > vw - DOCK.edge) { r = DOCK.right; b += POD_FULL.height + DOCK.rowGap; }
    out[p.id] = clampPos({ r, b }, p.helper, vw, vh);
    r += s.width + DOCK.gap;
  }
  return out;
}

/** Leads first, each followed by its helpers, so a helper docks beside its parent. */
export function dockOrder<T extends { id: string; parentId?: string | null }>(agents: T[]): T[] {
  const ids = new Set(agents.map((a) => a.id));
  const leads = agents.filter((a) => !a.parentId || !ids.has(a.parentId));
  const out: T[] = [];
  const seen = new Set<string>();
  const visit = (a: T) => {
    if (seen.has(a.id)) return;
    seen.add(a.id);
    out.push(a);
    for (const child of agents) if (child.parentId === a.id) visit(child);
  };
  leads.forEach(visit);
  // A parent cycle would leave agents unvisited; never drop one.
  agents.forEach(visit);
  return out;
}

/* ------------------------------------------------------------------ misc */

export const lerp = (a: number, b: number, t: number) => a + (b - a) * t;

/** Critically-damped-style exponential approach, with a per-frame step cap so throttled tabs play slower. */
export function approach(cur: number, target: number, omega: number, dt: number): number {
  return cur + (target - cur) * (1 - Math.exp(-omega * Math.min(dt, 0.05)));
}

/** One step of an under-damped spring (a little overshoot). Mutates and returns `s`. */
export function springStep(s: { x: number; v: number }, target: number, omega: number, zeta: number, dt: number) {
  const h = Math.min(dt, 0.05);
  s.v += (omega * omega * (target - s.x) - 2 * zeta * omega * s.v) * h;
  s.x += s.v * h;
  return s;
}
