import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  OFFICE_TIERS, TIER_ORDER, AUTO, percentile, initialAutoState, autoStep, lowerTier, startTier,
  parseQualityChoice, tierPixelRatio, emits,
} from './public/office/office-quality.js';

test('smoothness first: Auto starts at Medium, and Medium renders at 1x with bloom and SMAA but no AO', () => {
  assert.equal(AUTO.startTier, 'medium');
  assert.equal(startTier('auto'), 'medium');
  const m = OFFICE_TIERS.medium;
  assert.equal(m.dprCap, 1);
  assert.equal(m.ao, false);
  assert.ok(m.bloom && m.smaa && m.post);
  assert.equal(OFFICE_TIERS.low.post, false);
  assert.ok(OFFICE_TIERS.high.ao, 'ambient occlusion is High only');
});

test('Low and Medium share a shadow type, so the Auto step between them never recompiles materials', () => {
  assert.equal(OFFICE_TIERS.low.shadow, OFFICE_TIERS.medium.shadow);
  assert.ok(OFFICE_TIERS.low.shadowSize < OFFICE_TIERS.medium.shadowSize);
});

test('every tier is listed once, lowest first, and lowerTier never climbs', () => {
  assert.deepEqual(TIER_ORDER, ['low', 'medium', 'high']);
  assert.deepEqual(Object.keys(OFFICE_TIERS).sort(), [...TIER_ORDER].sort());
  assert.equal(lowerTier('high'), 'medium');
  assert.equal(lowerTier('medium'), 'low');
  assert.equal(lowerTier('low'), 'low');
});

test('percentile picks the right rank and copes with an empty window', () => {
  assert.equal(percentile([], 0.95), 0);
  const v = Array.from({ length: 100 }, (_, i) => i + 1);
  assert.equal(percentile(v, 0.95), 96);
  assert.equal(percentile(v, 0.5), 51);
});

function feed(intervalMs, seconds, start = initialAutoState(), t0 = 0) {
  let s = start, t = t0, drops = 0;
  while (t < t0 + seconds) { t += intervalMs / 1000; s = autoStep(s, intervalMs, t); if (s.drop) drops++; }
  return { s, drops, t };
}

test('Auto holds a smooth 60 Hz stream, including vsync jitter, without dropping', () => {
  assert.equal(feed(16.7, 10).drops, 0);
  assert.equal(feed(18.5, 10).drops, 0, 'within the 2 ms jitter allowance');
});

test('Auto drops once after one second over budget, then judges the next tier afresh', () => {
  // 30 frames to judge (0.75 s at 40 fps), then one second over budget: the drop lands near 1.75 s.
  assert.equal(feed(25, 1.6).drops, 0, 'needs enough frames to judge, then the full hold time');
  assert.equal(feed(25, 1.9).drops, 1, 'drops exactly once');
  const s = autoStep({ frames: Array(59).fill(25), overSince: 0, p95: 25 }, 25, 1.01);
  assert.ok(s.drop);
  assert.deepEqual(s.frames, [], 'the window restarts after a drop');
  assert.equal(s.overSince, null);
});

test('a short hitch inside a smooth stream does not drop the tier', () => {
  let s = initialAutoState(), t = 0, drops = 0;
  for (let i = 0; i < 600; i++) { const ms = i % 100 === 50 ? 80 : 16.7; t += ms / 1000; s = autoStep(s, ms, t); if (s.drop) drops++; }
  assert.equal(drops, 0);
});

test('quality choices parse safely and tier pixel ratios respect the cap and the device', () => {
  assert.equal(parseQualityChoice('high'), 'high');
  assert.equal(parseQualityChoice('ultra'), 'auto');
  assert.equal(parseQualityChoice(null), 'auto');
  assert.equal(tierPixelRatio('medium', 1.5), 1);
  assert.equal(tierPixelRatio('high', 1.5), 1.5);
  assert.equal(tierPixelRatio('high', 3), 2);
  assert.equal(tierPixelRatio('high', undefined), 1);
});

test('only real emitters bloom', () => {
  const c = (r, g, b) => ({ r, g, b });
  assert.equal(emits({ emissive: c(1, 0, 0), emissiveIntensity: 1.5 }), true);
  assert.equal(emits({ emissive: c(1, 0, 0), emissiveIntensity: 0.25 }), false, 'window glass glow stays under the gate');
  assert.equal(emits({ emissive: c(0, 0, 0), emissiveIntensity: 2 }), false);
  assert.equal(emits({ color: c(1, 1, 1) }), false, 'basic materials (screens) never bloom');
  assert.equal(emits(null), false);
});
