// Post-processing and quality tiers for the Agent Office (DASH-1 Phase 3 mockup).
// Chain: Render -> GTAO (High) -> selective bloom mix -> tilt-shift (optional) -> vignette -> Output (tone map) -> SMAA.
// Bloom is selective (decision D4): only emissive materials glow, so screens and white
// light-theme surfaces never flare, and there is no transparent canvas for bloom to stamp.
import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { GTAOPass } from 'three/addons/postprocessing/GTAOPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { SMAAPass } from 'three/addons/postprocessing/SMAAPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { HorizontalTiltShiftShader } from 'three/addons/shaders/HorizontalTiltShiftShader.js';
import { VerticalTiltShiftShader } from 'three/addons/shaders/VerticalTiltShiftShader.js';
import { VignetteShader } from 'three/addons/shaders/VignetteShader.js';

// Same shape as robot-render-policy.js RENDER_TIERS: a pure table the stage applies.
export const OFFICE_TIERS = {
  low: { dprCap: 1, post: false, ao: false, bloom: false, smaa: false, shadow: 'pcf', shadowSize: 1024, mapSize: 256 },
  // Medium is the default (smoothness over detail, 2026-11-13): drawn at 1x and sharpened by SMAA,
  // which on a 1.5x screen is 56% fewer pixels than native.
  medium: { dprCap: 1, post: true, ao: false, bloom: true, smaa: true, shadow: 'pcfsoft', shadowSize: 2048, mapSize: 512 },
  high: { dprCap: 2, post: true, ao: true, bloom: true, smaa: true, shadow: 'vsm', shadowSize: 2048, mapSize: 512 },
};
export const TIER_ORDER = ['low', 'medium', 'high'];

// Auto starts at Medium, never climbs to High on its own, and steps down one tier when the
// 95th-percentile frame interval stays over budget for 1 s. It never steps back up, so a slow
// machine settles once instead of flickering between tiers.
// rAF intervals sit at ~16.7 ms on a 60 Hz screen even when idle, so a frame counts as slow
// only past budget + 2 ms of vsync jitter, which means it really missed a refresh.
export const AUTO = { startTier: 'medium', budgetMs: 16.7, jitterMs: 2, holdSeconds: 1, windowFrames: 60 };

export function percentile(values, p) {
  if (!values.length) return 0;
  const s = [...values].sort((a, b) => a - b);
  return s[Math.min(s.length - 1, Math.floor(p * s.length))];
}

/** Pure auto-tier step: feed one frame interval; returns the new state and whether to drop a tier. */
export function autoStep(state, intervalMs, nowS) {
  const frames = [...state.frames, intervalMs].slice(-AUTO.windowFrames);
  const p95 = percentile(frames, 0.95);
  const over = frames.length >= 30 && p95 > AUTO.budgetMs + AUTO.jitterMs;
  const overSince = over ? (state.overSince ?? nowS) : null;
  const drop = over && nowS - overSince >= AUTO.holdSeconds;
  return { frames: drop ? [] : frames, overSince: drop ? null : overSince, p95, drop };
}

const MixShader = {
  uniforms: { tDiffuse: { value: null }, bloomTexture: { value: null }, strength: { value: 1 } },
  vertexShader: 'varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
  fragmentShader: `uniform sampler2D tDiffuse; uniform sampler2D bloomTexture; uniform float strength; varying vec2 vUv;
    void main() { vec4 base = texture2D(tDiffuse, vUv); gl_FragColor = vec4(base.rgb + strength * texture2D(bloomTexture, vUv).rgb, base.a); }`,
};

// A mesh blooms when its material emits: LEDs, door strips, stack lights, the charging pad, Brommie's eyes and lamp.
export function emits(material) {
  if (!material || !material.emissive || material.emissiveIntensity < 0.3) return false;
  const e = material.emissive;
  return e.r + e.g + e.b > 0.05;
}

export function createOfficePost(renderer, scene, camera) {
  const size = renderer.getDrawingBufferSize(new THREE.Vector2());
  const target = new THREE.WebGLRenderTarget(size.x, size.y, { type: THREE.HalfFloatType });
  const composer = new EffectComposer(renderer, target);
  composer.addPass(new RenderPass(scene, camera));

  const gtao = new GTAOPass(scene, camera, size.x, size.y);
  // World-unit radius in metres: corners, under desks, where shelves meet the wall.
  gtao.updateGtaoMaterial({ radius: 0.45, distanceExponent: 1.4, thickness: 1.2, scale: 1.1, samples: 12, distanceFallOff: 1 });
  gtao.updatePdMaterial({ lumaPhi: 10, depthPhi: 2, normalPhi: 3, radius: 6, rings: 2, samples: 12 });
  gtao.blendIntensity = 0.85;
  // GTAO's depth-normal pass draws every mesh opaque. Glass, decals and floor plates would cast
  // false occlusion, so hide transparent meshes for that pass only.
  const hidden = [];
  const gtaoRender = gtao.render.bind(gtao);
  gtao.render = (...args) => {
    scene.traverse((o) => { if ((o.isMesh || o.isSprite) && o.visible && o.material?.transparent) { o.visible = false; hidden.push(o); } });
    try { gtaoRender(...args); } finally { for (const o of hidden) o.visible = true; hidden.length = 0; }
  };
  composer.addPass(gtao);

  // Selective bloom: a second composer renders the scene with non-emitters swapped to black.
  const bloomComposer = new EffectComposer(renderer, new THREE.WebGLRenderTarget(size.x, size.y, { type: THREE.HalfFloatType }));
  bloomComposer.renderToScreen = false;
  bloomComposer.addPass(new RenderPass(scene, camera));
  const bloom = new UnrealBloomPass(new THREE.Vector2(size.x, size.y), 0.9, 0.55, 0);
  bloomComposer.addPass(bloom);
  const mix = new ShaderPass(new THREE.ShaderMaterial({ ...MixShader, uniforms: THREE.UniformsUtils.clone(MixShader.uniforms) }));
  mix.material.uniforms.bloomTexture.value = bloomComposer.renderTarget2.texture;
  mix.needsSwap = true;
  composer.addPass(mix);

  const tiltH = new ShaderPass(HorizontalTiltShiftShader);
  const tiltV = new ShaderPass(VerticalTiltShiftShader);
  for (const t of [tiltH, tiltV]) t.uniforms.r.value = 0.5;
  composer.addPass(tiltH); composer.addPass(tiltV);

  const vignette = new ShaderPass(VignetteShader);
  vignette.uniforms.offset.value = 0.95;
  vignette.uniforms.darkness.value = 0.85;
  composer.addPass(vignette);

  composer.addPass(new OutputPass());
  const smaa = new SMAAPass();
  composer.addPass(smaa);

  const black = new THREE.MeshBasicMaterial({ color: 0x000000 });
  const swapped = new Map();
  function darkenNonEmitters() {
    scene.traverse((o) => {
      if (o.isSprite || (o.isMesh && o.material?.transparent && !emits(o.material))) {
        if (o.visible) { swapped.set(o, 'hide'); o.visible = false; }
        return;
      }
      if (!o.isMesh || Array.isArray(o.material) || emits(o.material)) return;
      swapped.set(o, o.material);
      o.material = black;
    });
  }
  function restore() {
    for (const [o, m] of swapped) { if (m === 'hide') o.visible = true; else o.material = m; }
    swapped.clear();
  }

  const state = { tier: 'high', tilt: false };
  function configure(tier, { tilt = state.tilt } = {}) {
    const t = OFFICE_TIERS[tier];
    state.tier = tier; state.tilt = tilt;
    gtao.enabled = t.ao;
    mix.enabled = t.bloom;
    smaa.enabled = t.smaa;
    tiltH.enabled = tiltV.enabled = tilt;
  }

  function setSize(w, h) {
    const dpr = renderer.getPixelRatio();
    composer.setPixelRatio(dpr); bloomComposer.setPixelRatio(dpr);
    composer.setSize(w, h); bloomComposer.setSize(w, h);
    tiltH.uniforms.h.value = 1.6 / (w * dpr);
    tiltV.uniforms.v.value = 1.6 / (h * dpr);
  }

  function render(dt) {
    if (mix.enabled) {
      const bg = scene.background;
      scene.background = null;
      darkenNonEmitters();
      try { bloomComposer.render(dt); } finally { restore(); scene.background = bg; }
    }
    composer.render(dt);
  }

  return { configure, setSize, render, state, composer, bloomComposer, passes: { gtao, bloom, mix, tiltH, tiltV, vignette, smaa } };
}
