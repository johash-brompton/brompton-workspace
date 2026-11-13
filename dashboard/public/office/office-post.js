// Agent Office post-processing (DASH-1 Phase 3).
// Chain: Render -> GTAO (High) -> selective bloom mix -> tilt-shift (toggle) -> vignette -> Output (tone map) -> SMAA.
// A pipeline is built for one tier and disposed when the tier changes, so a lower tier never
// holds the buffers of a higher one. Bloom is selective (decision D4): only emissive materials
// glow, so screens and white light-theme surfaces never flare.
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
import { OFFICE_TIERS, emits } from './office-quality.js';

const MixShader = {
  uniforms: { tDiffuse: { value: null }, bloomTexture: { value: null }, strength: { value: 1 } },
  vertexShader: 'varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
  fragmentShader: `uniform sampler2D tDiffuse; uniform sampler2D bloomTexture; uniform float strength; varying vec2 vUv;
    void main() { vec4 base = texture2D(tDiffuse, vUv); gl_FragColor = vec4(base.rgb + strength * texture2D(bloomTexture, vUv).rgb, base.a); }`,
};

function buildPipeline(renderer, scene, camera, tier, { tilt, vignetteDarkness }) {
  const t = OFFICE_TIERS[tier];
  const size = renderer.getDrawingBufferSize(new THREE.Vector2());
  const disposables = [];
  const composer = new EffectComposer(renderer, new THREE.WebGLRenderTarget(size.x, size.y, { type: THREE.HalfFloatType }));
  disposables.push(composer);
  composer.addPass(new RenderPass(scene, camera));

  let gtao = null;
  if (t.ao) {
    gtao = new GTAOPass(scene, camera, size.x, size.y);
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
    disposables.push(gtao);
  }

  let bloomComposer = null, mix = null;
  if (t.bloom) {
    bloomComposer = new EffectComposer(renderer, new THREE.WebGLRenderTarget(size.x, size.y, { type: THREE.HalfFloatType }));
    bloomComposer.renderToScreen = false;
    bloomComposer.addPass(new RenderPass(scene, camera));
    const bloom = new UnrealBloomPass(new THREE.Vector2(size.x, size.y), 0.9, 0.55, 0);
    bloomComposer.addPass(bloom);
    disposables.push(bloomComposer, bloom);
    mix = new ShaderPass(new THREE.ShaderMaterial({ ...MixShader, uniforms: THREE.UniformsUtils.clone(MixShader.uniforms) }));
    mix.material.uniforms.bloomTexture.value = bloomComposer.renderTarget2.texture;
    composer.addPass(mix);
    disposables.push(mix);
  }

  const tiltH = new ShaderPass(HorizontalTiltShiftShader);
  const tiltV = new ShaderPass(VerticalTiltShiftShader);
  for (const p of [tiltH, tiltV]) { p.uniforms.r.value = 0.5; p.enabled = tilt; composer.addPass(p); disposables.push(p); }

  const vignette = new ShaderPass(VignetteShader);
  vignette.uniforms.offset.value = 0.95;
  vignette.uniforms.darkness.value = vignetteDarkness;
  composer.addPass(vignette);
  const output = new OutputPass();
  composer.addPass(output);
  disposables.push(vignette, output);
  if (t.smaa) { const smaa = new SMAAPass(); composer.addPass(smaa); disposables.push(smaa); }

  return { tier, composer, bloomComposer, gtao, tiltH, tiltV, vignette, disposables };
}

/**
 * Post-processing for the Office. `setTier` rebuilds the pipeline (or drops it on Low);
 * `render` falls back to a plain render when the tier has no post-processing.
 */
export function createOfficePost(renderer, scene, camera) {
  const state = { tier: null, tilt: false, vignetteDarkness: 0.9, pipe: null };
  const black = new THREE.MeshBasicMaterial({ color: 0x000000 });
  const swapped = new Map();

  function dispose() {
    if (!state.pipe) return;
    for (const d of state.pipe.disposables) d.dispose?.();
    state.pipe = null;
  }

  function setSize() {
    if (!state.pipe) return;
    const size = renderer.getSize(new THREE.Vector2());
    const dpr = renderer.getPixelRatio();
    const { composer, bloomComposer, tiltH, tiltV } = state.pipe;
    for (const c of [composer, bloomComposer]) { if (!c) continue; c.setPixelRatio(dpr); c.setSize(size.x, size.y); }
    tiltH.uniforms.h.value = 1.6 / (size.x * dpr);
    tiltV.uniforms.v.value = 1.6 / (size.y * dpr);
  }

  function setTier(tier) {
    if (tier === state.tier) return;
    dispose();
    state.tier = tier;
    if (OFFICE_TIERS[tier]?.post) { state.pipe = buildPipeline(renderer, scene, camera, tier, state); setSize(); }
  }

  function setTilt(on) {
    state.tilt = Boolean(on);
    if (state.pipe) state.pipe.tiltH.enabled = state.pipe.tiltV.enabled = state.tilt;
  }

  function setVignette(darkness) {
    state.vignetteDarkness = darkness;
    if (state.pipe) state.pipe.vignette.uniforms.darkness.value = darkness;
  }

  // The bloom pass draws only emitters. Static scenery that doesn't emit is skipped outright (a
  // floor strip seen past a desk at the iso angle loses nothing). Objects under a holder marked
  // `userData.bloomOccluder` (each Brommie) draw black instead, so the eyes never glow through the head.
  // Transparent non-emitters and sprites are hidden.
  function darkenNonEmitters() {
    const visit = (o, occluder) => {
      const occ = occluder || o.userData.bloomOccluder === true;
      if (o.isSprite || (o.isMesh && (o.material?.transparent || !occ) && !emits(o.material))) {
        if (o.visible) { swapped.set(o, 'hide'); o.visible = false; }
        return;
      }
      if (o.isMesh && !Array.isArray(o.material) && !emits(o.material)) { swapped.set(o, o.material); o.material = black; }
      for (const c of o.children) visit(c, occ);
    };
    visit(scene, false);
  }
  function restore() {
    for (const [o, m] of swapped) { if (m === 'hide') o.visible = true; else o.material = m; }
    swapped.clear();
  }

  function render(dt) {
    const pipe = state.pipe;
    if (!pipe) { renderer.render(scene, camera); return; }
    if (pipe.bloomComposer) {
      const bg = scene.background;
      scene.background = null;
      darkenNonEmitters();
      try { pipe.bloomComposer.render(dt); } finally { restore(); scene.background = bg; }
    }
    pipe.composer.render(dt);
  }

  /** Every render target the current pipeline holds, for the bench's memory count. */
  function targets() {
    const pipe = state.pipe;
    if (!pipe) return [];
    const found = new Set();
    const scan = (o) => { for (const v of Object.values(o || {})) { if (v?.isWebGLRenderTarget) found.add(v); else if (Array.isArray(v)) for (const x of v) if (x?.isWebGLRenderTarget) found.add(x); } };
    for (const d of pipe.disposables) scan(d);
    scan(pipe.composer); scan(pipe.bloomComposer);
    return [...found];
  }

  return { setTier, setTilt, setVignette, setSize, render, dispose, targets, state };
}
