// Pure render policy for the dashboard robots. The browser stage applies these
// decisions; the tests import this file without WebGL.

// bloom is the post-process glare gate. It stays off for every tier: highlights are
// emissive materials and soft sprites, which do not stamp a rectangle onto the page.
export const RENDER_TIERS = {
  selected: { dprCap: 2, fps: 60, bloom: false, detail: 'full', pmrem: true, continuous: true },
  lead: { dprCap: 2, fps: 30, bloom: false, detail: 'full', pmrem: true, continuous: true },
  helper: { dprCap: 1, fps: 24, bloom: false, detail: 'simple', pmrem: false, continuous: true },
  static: { dprCap: 1, fps: 0, bloom: false, detail: 'simple', pmrem: false, continuous: false },
};

export const MOTION = {
  transitionSeconds: 0.38,
  settleSeconds: 0.22,
  idleAmplitude: 0.35,
  expressiveAmplitude: 1,
  jointOmega: 12,
  anticipationSeconds: 0.12,
};

const TIER_NAMES = new Set(Object.keys(RENDER_TIERS));

/**
 * Picks the stage tier from visibility, motion preference, and the pod's role.
 * An explicit quality name wins over selected/helper, except static always wins
 * when the stage should not keep drawing.
 */
export function selectRenderTier({
  selected = false,
  helper = false,
  visible = true,
  documentHidden = false,
  reduceMotion = false,
  frozen = false,
  quality,
} = {}) {
  if (visible === false || documentHidden || reduceMotion || frozen || quality === 'static') return 'static';
  if (TIER_NAMES.has(quality) && quality !== 'static') return quality;
  if (helper) return 'helper';
  return selected ? 'selected' : 'lead';
}

export function tierBudget(tier) {
  return RENDER_TIERS[tier] || RENDER_TIERS.lead;
}

export function cappedPixelRatio(devicePixelRatio, tier) {
  const cap = tierBudget(tier).dprCap;
  const ratio = Number(devicePixelRatio);
  const safe = Number.isFinite(ratio) && ratio > 0 ? ratio : 1;
  return Math.min(Math.max(safe, 1), cap);
}

/** Accent recolour and prop rebuild are separate so an unchanged role does not allocate. */
export function roleUpdatePlan(current = {}, role = {}) {
  const nextAccent = role.accent || '';
  const nextProp = role.prop || '';
  return {
    recolor: Boolean(nextAccent) && nextAccent !== current.accent,
    rebuildProp: Boolean(nextProp) && nextProp !== current.prop,
  };
}

/**
 * Whether the floating robot pods draw. `wanted` is the developer's own Agent Bot / Spawn Bot choice;
 * `officeSceneActive` is true while the Office tab shows its 3D scene (DASH-5 D5, DASH-1 D6). The pods
 * each own a WebGL renderer, so over the Office they stop and one renderer runs there.
 */
export function podsShown({ wanted = true, officeSceneActive = false } = {}) {
  return Boolean(wanted) && !officeSceneActive;
}
