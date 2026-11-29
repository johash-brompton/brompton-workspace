// Pure Brommie model: tiers, lamp, ritual, poses. No React and no three.js, so it is easy to reason about.
// Behaviour follows .wiki/architecture/dashboard-robot.md.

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

export interface Agent {
  id: string;
  name: string;
  role: string;
  primary?: boolean;
  source?: string;
  ticketId?: string | null;
  activityState?: string;
  action?: string | null;
  actionLabel?: string;
  filePath?: string;
  message?: string;
  runStatus?: string;
  reconnecting?: boolean;
  parentId?: string | null;
  subagentType?: string;
}

export interface AgentState {
  agents: Agent[];
  roles: AgentRole[];
}

export const STATES = ['idle', 'refining', 'scanning', 'coding', 'reviewing', 'stowing', 'blocked', 'celebrating'] as const;
export const ACTIONS = [
  'reading', 'searching', 'editing', 'testing', 'terminal', 'consulting', 'delegating', 'thinking', 'waiting', 'replying',
] as const;

export const FALLBACK_ROLE: AgentRole = { id: 'lead-liaison', accent: '#3b82f6', prop: 'blueprint-cube' };

/* ------------------------------------------------------------------ palette */

export const PALETTE = {
  dark: { shell: 0x3e4a5c, plate: 0x313c4e, trim: 0x9aa6b8, rubber: 0x1a1f29, gap: 0x070b12, exposure: 1.05 },
  // A step darker than the page chrome so the silhouette holds on a white dashboard.
  light: { shell: 0xbcc6d3, plate: 0x9eabbc, trim: 0x52627a, rubber: 0x3d4a5c, gap: 0x101722, exposure: 0.96 },
  brass: 0xb8883a,
  brassDark: 0x8a6230,
  obsidian: 0x0b1220,
  amber: 0xc4842a,
  red: 0xe5484d,
  green: 0x2fb36d,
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
const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));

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

/** Arm: fwd (raise forward), out (away from the body), elbow (bend forward). Radians. */
export interface ArmPose { fwd: number; out: number; elbow: number }
export interface Pose {
  left: ArmPose; // the hologram hand (screen left)
  right: ArmPose; // the prop hand (screen right)
  headPitch: number;
  headYaw: number;
  lean: number;
  /** Tapping or typing: adds a small oscillation to the forearms. */
  tap: number;
  /** Sweep the head left and right by this many radians. */
  pan: number;
  eye: number; // eye openness 0..1
}

const arm = (fwd: number, out: number, elbow: number): ArmPose => ({ fwd, out, elbow });
const base = (): Pose => ({
  left: arm(0.08, 0.14, 0.2), right: arm(0.08, 0.14, 0.2), headPitch: 0, headYaw: 0, lean: 0, tap: 0, pan: 0, eye: 1,
});
const make = (p: Partial<Pose>): Pose => ({ ...base(), ...p });

export const FOLDED_ARMS = { left: arm(0.55, -0.05, 1.7), right: arm(0.55, -0.05, 1.7) };

export const STATE_POSES: Record<string, Pose> = {
  idle: make({}),
  refining: make({ left: arm(0.95, 0.12, 1.05), right: arm(0.55, 0.2, 0.9), headPitch: 0.08 }),
  scanning: make({ right: arm(1.05, 0.28, 0.3), pan: 0.1, headYaw: 0 }),
  coding: make({ left: arm(0.85, 0.1, 1.35), right: arm(0.85, 0.1, 1.35), headPitch: 0.12, tap: 1 }),
  reviewing: make({ left: arm(0.95, 0.12, 1.0), right: arm(1.25, 0.15, 0.55), headPitch: 0.05 }),
  stowing: make({ left: arm(0.45, 0.05, 1.2), right: arm(0.45, 0.05, 1.2), headPitch: 0.15 }),
  blocked: make({ left: arm(0.7, -0.2, 1.55), right: arm(0.7, -0.2, 1.55), headPitch: 0.1, eye: 0.7 }),
  celebrating: make({ left: arm(2.6, 0.55, 0.15), right: arm(2.6, 0.55, 0.15), headPitch: -0.12, tap: 0.6 }),
};

export const ACTION_POSES: Record<string, Pose> = {
  reading: make({ left: arm(0.95, 0.14, 1.1), headPitch: 0.1 }),
  searching: make({ right: arm(1.2, 0.2, 0.25), pan: 0.1 }),
  editing: make({ left: arm(0.85, 0.1, 1.35), right: arm(0.85, 0.1, 1.35), headPitch: 0.12, tap: 1 }),
  testing: make({ left: arm(0.95, 0.14, 1.05), right: arm(0.9, 0.1, 1.2), headPitch: 0.06, tap: 0.6 }),
  terminal: make({ left: arm(0.85, 0.1, 1.35), right: arm(0.85, 0.1, 1.35), headPitch: 0.1, tap: 1 }),
  consulting: make({ right: arm(1.0, 0.3, 1.7), headYaw: -0.12 }),
  delegating: make({ right: arm(1.5, 0.5, 0.12), headYaw: 0.1 }),
  thinking: make({ right: arm(0.9, -0.05, 2.0), headPitch: 0.08, headYaw: 0.12 }),
  waiting: make({ left: arm(0.5, 0.0, 1.5), right: arm(0.5, 0.0, 1.5), eye: 0.85 }),
  replying: make({ right: arm(0.9, 0.4, 0.8), headPitch: -0.04 }),
};

export const ACTION_EXPRESSION: Record<string, string> = {
  reading: 'reading', searching: 'scanning', editing: 'coding', testing: 'reviewing', terminal: 'terminal',
  consulting: 'consulting', delegating: 'delegating', thinking: 'thinking', waiting: 'waiting', replying: 'replying',
};

/** Hologram the left hand shows, if any. */
export type Holo = 'doc' | 'code' | 'tests' | 'terminal' | null;
export function holoFor(action: string | null | undefined, state: string): Holo {
  switch (action) {
    case 'reading': case 'consulting': return 'doc';
    case 'editing': return 'code';
    case 'testing': return 'tests';
    case 'terminal': return 'terminal';
    default: break;
  }
  if (action) return null;
  if (state === 'refining') return 'doc';
  if (state === 'coding') return 'code';
  if (state === 'reviewing') return 'tests';
  return null;
}

export function poseFor(action: string | null | undefined, state: string): Pose {
  if (action && ACTION_POSES[action]) return ACTION_POSES[action];
  return STATE_POSES[state] || STATE_POSES.idle;
}

/** Where the role prop rides while the hands are busy. */
export const HOLSTER_SPOTS = {
  shoulder: { x: -0.74, y: 1.3, z: 0.06 },
  back: { x: 0.72, y: 1.32, z: -0.2 },
} as const;
export const HOLSTER_SCALE = { full: 0.45, simple: 0.6 } as const;

export function holsterSpot(action: string | null | undefined): keyof typeof HOLSTER_SPOTS {
  return action === 'reading' || action === 'testing' ? 'back' : 'shoulder';
}

/** Action poses holster the prop; state poses hold it. */
export const isHolstered = (action: string | null | undefined) => Boolean(action);

/* ------------------------------------------------------------------ misc */

export const lerp = (a: number, b: number, t: number) => a + (b - a) * t;

/** Critically-damped-style exponential approach, with a per-frame step cap so throttled tabs play slower. */
export function approach(cur: number, target: number, omega: number, dt: number): number {
  return cur + (target - cur) * (1 - Math.exp(-omega * Math.min(dt, 0.05)));
}

export function normaliseAgentState(raw: unknown): AgentState {
  const r = (raw && typeof raw === 'object' ? raw : {}) as Partial<AgentState>;
  return {
    agents: Array.isArray(r.agents) ? r.agents.filter((a) => a && typeof a.id === 'string') : [],
    roles: Array.isArray(r.roles) ? r.roles : [],
  };
}
