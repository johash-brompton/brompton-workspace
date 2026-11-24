import assert from 'node:assert/strict';
import test from 'node:test';
import {
  podsShown,
  cappedPixelRatio,
  roleUpdatePlan,
  selectRenderTier,
  tierBudget,
} from './public/robot-render-policy.js';

test('hidden, reduced motion, and frozen previews stop the continuous loop', () => {
  assert.equal(selectRenderTier({ selected: true }), 'selected');
  assert.equal(selectRenderTier({ helper: true, selected: true }), 'helper');
  assert.equal(selectRenderTier({}), 'lead');
  assert.equal(selectRenderTier({ selected: true, visible: false }), 'static');
  assert.equal(selectRenderTier({ selected: true, documentHidden: true }), 'static');
  assert.equal(selectRenderTier({ selected: true, reduceMotion: true }), 'static');
  assert.equal(selectRenderTier({ selected: true, frozen: true }), 'static');
});

test('full-size robots stay sharp and post-process glare stays off', () => {
  for (const tier of ['selected', 'lead', 'helper', 'static']) {
    assert.equal(tierBudget(tier).bloom, false, tier);
  }
  assert.equal(tierBudget('selected').dprCap, 2);
  assert.equal(tierBudget('selected').fps, 60);
  assert.equal(tierBudget('selected').detail, 'full');
  assert.equal(tierBudget('selected').pmrem, true);
  assert.equal(tierBudget('lead').dprCap, 2);
  assert.equal(tierBudget('lead').fps, 30);
  assert.equal(tierBudget('lead').detail, 'full');
  assert.equal(tierBudget('lead').pmrem, true);
  assert.equal(tierBudget('helper').dprCap, 1);
  assert.equal(tierBudget('helper').fps, 24);
  assert.equal(tierBudget('helper').detail, 'simple');
  assert.equal(tierBudget('helper').pmrem, false);
  assert.equal(tierBudget('static').dprCap, 1);
  assert.equal(tierBudget('static').continuous, false);
  assert.equal(cappedPixelRatio(3, 'selected'), 2);
  assert.equal(cappedPixelRatio(3, 'lead'), 2);
  assert.equal(cappedPixelRatio(1.2, 'lead'), 1.2);
  assert.equal(cappedPixelRatio(2, 'helper'), 1);
  assert.equal(cappedPixelRatio(2, 'static'), 1);
});

test('an unchanged role does not rebuild the prop', () => {
  const current = { accent: '#3b82f6', prop: 'blueprint-cube' };
  assert.deepEqual(roleUpdatePlan(current, { accent: '#3b82f6', prop: 'blueprint-cube' }), {
    recolor: false,
    rebuildProp: false,
  });
  assert.deepEqual(roleUpdatePlan(current, { accent: '#10b981', prop: 'blueprint-cube' }), {
    recolor: true,
    rebuildProp: false,
  });
  assert.deepEqual(roleUpdatePlan(current, { prop: 'hex-shield' }), {
    recolor: false,
    rebuildProp: true,
  });
});

test('the floating robot pods stop while the 3D Office scene is on screen, so one renderer runs there (DASH-5 D5)', () => {
  assert.equal(podsShown({ wanted: true, officeSceneActive: false }), true);
  assert.equal(podsShown({ wanted: true, officeSceneActive: true }), false, 'hidden over the Office scene');
  assert.equal(podsShown({ wanted: false, officeSceneActive: false }), false, 'the developer\'s own Spawn Bot choice still hides them');
  assert.equal(podsShown({ wanted: false, officeSceneActive: true }), false);
  assert.equal(podsShown({ wanted: true }), true, 'no Office signal: shown');
  assert.equal(podsShown({ officeSceneActive: false }), true, 'wanted defaults to shown');
  assert.equal(podsShown(), true);
});
