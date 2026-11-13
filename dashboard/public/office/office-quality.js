// Agent Office render quality (DASH-1 Phase 3). Pure: no Three.js, no DOM, so the tests import it.
// Smoothness comes before detail (plan.md decision D7): Auto starts at Medium, drops fast, never climbs.

// Same shape as robot-render-policy.js RENDER_TIERS: a table the stage applies.
// Low and Medium share the PCF shadow type (three r186 removed PCFSoftShadowMap; PCF is soft via radius), so Auto's Medium -> Low step changes only map
// sizes and passes and never recompiles a material. High's VSM shadows are opt-in.
// botShadows: Brommies cast sun shadows only on High. Each full Brommie is about 120 meshes, so its
// shadow pass is the single largest cost; below High the soft blob under each robot stands in.
export const OFFICE_TIERS = {
  low: { dprCap: 1, post: false, ao: false, bloom: false, smaa: false, shadow: 'pcf', shadowSize: 1024, botShadows: false },
  medium: { dprCap: 1, post: true, ao: false, bloom: true, smaa: true, shadow: 'pcf', shadowSize: 2048, botShadows: false },
  high: { dprCap: 2, post: true, ao: true, bloom: true, smaa: true, shadow: 'vsm', shadowSize: 2048, botShadows: true },
};
export const TIER_ORDER = ['low', 'medium', 'high'];
export const QUALITY_CHOICES = ['auto', ...TIER_ORDER];

// rAF intervals sit at ~16.7 ms on a 60 Hz screen even when idle, so a frame counts as slow
// only past budget + 2 ms of vsync jitter, which means it really missed a refresh.
export const AUTO = { startTier: 'medium', budgetMs: 16.7, jitterMs: 2, holdSeconds: 1, windowFrames: 60, minFrames: 30 };

export function percentile(values, p) {
  if (!values.length) return 0;
  const s = [...values].sort((a, b) => a - b);
  return s[Math.min(s.length - 1, Math.floor(p * s.length))];
}

export function initialAutoState() {
  return { frames: [], overSince: null, p95: 0, drop: false };
}

/**
 * One Auto step: feed a frame interval (ms) and the clock (s). `drop` is true when the
 * 95th percentile has stayed over budget for AUTO.holdSeconds; the window then restarts so
 * the next tier is judged on its own frames.
 */
export function autoStep(state, intervalMs, nowS) {
  const frames = [...state.frames, intervalMs].slice(-AUTO.windowFrames);
  const p95 = percentile(frames, 0.95);
  const over = frames.length >= AUTO.minFrames && p95 > AUTO.budgetMs + AUTO.jitterMs;
  const overSince = over ? (state.overSince ?? nowS) : null;
  const drop = over && nowS - overSince >= AUTO.holdSeconds;
  return { frames: drop ? [] : frames, overSince: drop ? null : overSince, p95, drop };
}

/** The tier one step below, or the same tier at the bottom. Auto never steps up. */
export function lowerTier(tier) {
  const i = TIER_ORDER.indexOf(tier);
  return i > 0 ? TIER_ORDER[i - 1] : 'low';
}

/** The tier a quality choice starts on. Unknown choices fall back to Auto. */
export function startTier(choice) {
  return OFFICE_TIERS[choice] ? choice : AUTO.startTier;
}

export function parseQualityChoice(raw) {
  return QUALITY_CHOICES.includes(raw) ? raw : 'auto';
}

/** Device pixel ratio the renderer should use for this tier. */
export function tierPixelRatio(tier, devicePixelRatio) {
  const dpr = Number.isFinite(devicePixelRatio) && devicePixelRatio > 0 ? devicePixelRatio : 1;
  return Math.min(OFFICE_TIERS[tier]?.dprCap ?? 1, dpr);
}

/** True when the material emits enough to glow: LEDs, door strips, the charging pad, Brommie's eyes. */
export function emits(material) {
  if (!material || !material.emissive || !(material.emissiveIntensity >= 0.3)) return false;
  const e = material.emissive;
  return e.r + e.g + e.b > 0.05;
}
