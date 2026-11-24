// Agent Office station patches (DASH-5 Phase 6 step 3, D17): the glow a station shows while a Brommie uses it, and the
// dashed draft outline a main surface shows while it is written on. A fixed pool of one glow and one outline per
// Brommie (POOL_SIZE), built once and added to the scene after the static merge, so the draw calls stay flat: an unused
// patch is invisible and costs nothing. Which patch shows where comes from office-stations.js and each station's `fx`.

import { POOL_SIZE } from './office-stations.js';

const BLUE = 0x4f7bff; // Brompton Blue, lifted so it reads on the dark boards and on paper

function softPatch(THREE) {
  const c = document.createElement('canvas');
  c.width = c.height = 128;
  const g = c.getContext('2d');
  g.shadowColor = '#ffffff'; g.shadowBlur = 16; g.fillStyle = '#ffffff';
  g.beginPath(); g.roundRect(18, 18, 92, 92, 14); g.fill();
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

function padPatch(THREE) {
  const c = document.createElement('canvas');
  c.width = c.height = 128;
  const g = c.getContext('2d');
  const r = g.createRadialGradient(64, 64, 8, 64, 64, 62);
  r.addColorStop(0, 'rgba(255,255,255,0.95)'); r.addColorStop(0.55, 'rgba(255,255,255,0.45)'); r.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = r; g.fillRect(0, 0, 128, 128);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

function draftPatch(THREE) {
  const c = document.createElement('canvas');
  c.width = c.height = 128;
  const g = c.getContext('2d');
  g.fillStyle = 'rgba(255,255,255,0.18)'; g.beginPath(); g.roundRect(8, 8, 112, 112, 8); g.fill();
  g.strokeStyle = '#ffffff'; g.lineWidth = 6; g.setLineDash([14, 9]);
  g.beginPath(); g.roundRect(8, 8, 112, 112, 8); g.stroke();
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

/**
 * `apply(reactions)` shows one patch per reaction (office-stations.js `reactionsFor`) and a pad of light on the floor
 * where the Brommie stands, so the station in use reads from every camera quarter even when its back faces the
 * camera; `update(t)` makes the glow breathe; `dispose()` frees the textures and materials. Nothing here allocates per frame.
 */
export function createStationFx(THREE, { rooms, parent }) {
  const glowTex = softPatch(THREE), draftTex = draftPatch(THREE), padTex = padPatch(THREE);
  const mat = (map, opacity) => new THREE.MeshBasicMaterial({ map, color: BLUE, transparent: true, opacity, depthWrite: false, toneMapped: false, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
  const glowMat = mat(glowTex, 0.55), draftMat = mat(draftTex, 0.95), padMat = mat(padTex, 0.8);
  padMat.blending = THREE.AdditiveBlending; // light on the floor: it brightens the concrete rather than tinting it
  const geo = new THREE.PlaneGeometry(1, 1);
  const make = (m) => Array.from({ length: POOL_SIZE }, () => {
    const mesh = new THREE.Mesh(geo, m);
    mesh.visible = false; mesh.renderOrder = 5; mesh.frustumCulled = false;
    parent.add(mesh);
    return mesh;
  });
  const glows = make(glowMat), drafts = make(draftMat), pads = make(padMat);
  let lit = 0, shown = 0;
  function place(mesh, fx) {
    mesh.position.set(fx.x, fx.y, fx.z);
    mesh.rotation.set(fx.rx, fx.ry, 0);
    mesh.scale.set(fx.w, fx.h, 1);
    mesh.visible = true;
  }
  return {
    apply(reactions) {
      let g = 0, d = 0, p = 0;
      for (const r of reactions) {
        const st = rooms[r.room]?.stations[r.station];
        const fx = st?.fx;
        if (!fx) continue;
        if (p < POOL_SIZE) { const pad = pads[p++]; pad.position.set(st.stand.x, 0.05, st.stand.z); pad.rotation.set(-Math.PI / 2, 0, 0); pad.scale.set(2.3, 2.3, 1); pad.visible = true; }
        if (r.kind === 'draft') { if (d < POOL_SIZE) place(drafts[d++], fx); }
        else if (g < POOL_SIZE) place(glows[g++], fx);
      }
      for (let i = g; i < POOL_SIZE; i++) glows[i].visible = false;
      for (let i = d; i < POOL_SIZE; i++) drafts[i].visible = false;
      for (let i = p; i < POOL_SIZE; i++) pads[i].visible = false;
      lit = g; shown = d;
    },
    update(t) { const k = Math.sin(t * 3); glowMat.opacity = 0.5 + 0.12 * k; padMat.opacity = 0.75 + 0.15 * k; },
    /** How many patches show now: [glows, drafts]. */
    get active() { return [lit, shown]; },
    dispose() {
      for (const m of [...glows, ...drafts, ...pads]) parent.remove(m);
      geo.dispose(); glowMat.dispose(); draftMat.dispose(); padMat.dispose(); glowTex.dispose(); draftTex.dispose(); padTex.dispose();
    },
  };
}
