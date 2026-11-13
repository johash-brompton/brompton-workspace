// Procedural PBR material library for the Agent Office (DASH-1 Phase 3 mockup).
// Every surface map is drawn once on a canvas, cached, and shared by both themes:
// a theme changes only the material's base colour, never the maps.
// No image files, no downloads: decision D3 (procedural) as recommended.
import * as THREE from 'three';

// ---------- tileable noise ----------
function mulberry32(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// Value noise on a lattice that wraps at `period`, so the result tiles.
function latticeNoise(period, seed) {
  const r = mulberry32(seed);
  const v = new Float32Array(period * period);
  for (let i = 0; i < v.length; i++) v[i] = r();
  return (u, w) => {
    const x = u * period, y = w * period;
    const x0 = Math.floor(x), y0 = Math.floor(y);
    const fx = x - x0, fy = y - y0;
    const sx = fx * fx * (3 - 2 * fx), sy = fy * fy * (3 - 2 * fy);
    const i0 = ((x0 % period) + period) % period, j0 = ((y0 % period) + period) % period;
    const i1 = (i0 + 1) % period, j1 = (j0 + 1) % period;
    const a = v[j0 * period + i0], b = v[j0 * period + i1], c = v[j1 * period + i0], d = v[j1 * period + i1];
    return a + (b - a) * sx + (c - a) * sy + (a - b - c + d) * sx * sy;
  };
}

function fbm(basePeriod, octaves, seed) {
  const layers = [];
  for (let o = 0; o < octaves; o++) layers.push(latticeNoise(basePeriod << o, seed + o * 101));
  return (u, w) => {
    let sum = 0, amp = 0.5, norm = 0;
    for (const n of layers) { sum += n(u, w) * amp; norm += amp; amp *= 0.5; }
    return sum / norm;
  };
}

// ---------- map building ----------
// A generator returns { height, albedo, rough } for each texel (all 0..1).
function buildMaps(size, sample, { normalStrength = 2, anisotropy = 8 } = {}) {
  const h = new Float32Array(size * size);
  const albedo = new Uint8ClampedArray(size * size * 4);
  const rough = new Uint8ClampedArray(size * size * 4);
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const i = y * size + x;
      const s = sample(x / size, y / size);
      h[i] = s.height;
      const a = Math.round(Math.min(1, Math.max(0, s.albedo)) * 255);
      const tint = s.tint || [1, 1, 1];
      albedo[i * 4] = a * tint[0]; albedo[i * 4 + 1] = a * tint[1]; albedo[i * 4 + 2] = a * tint[2]; albedo[i * 4 + 3] = 255;
      // roughness lives in the green channel, as three.js reads it
      const r = Math.round(Math.min(1, Math.max(0, s.rough)) * 255);
      rough[i * 4] = r; rough[i * 4 + 1] = r; rough[i * 4 + 2] = r; rough[i * 4 + 3] = 255;
    }
  }
  // Normal map from the height field (central differences, wrapped so it tiles).
  const normal = new Uint8ClampedArray(size * size * 4);
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const l = h[y * size + ((x - 1 + size) % size)], r = h[y * size + ((x + 1) % size)];
      const u = h[((y - 1 + size) % size) * size + x], d = h[((y + 1) % size) * size + x];
      const nx = (l - r) * normalStrength, ny = (d - u) * normalStrength, nz = 1;
      const len = Math.hypot(nx, ny, nz);
      const i = (y * size + x) * 4;
      normal[i] = (nx / len * 0.5 + 0.5) * 255;
      normal[i + 1] = (ny / len * 0.5 + 0.5) * 255;
      normal[i + 2] = (nz / len * 0.5 + 0.5) * 255;
      normal[i + 3] = 255;
    }
  }
  const tex = (data, srgb) => {
    const c = document.createElement('canvas');
    c.width = c.height = size;
    c.getContext('2d').putImageData(new ImageData(data, size, size), 0, 0);
    const t = new THREE.CanvasTexture(c);
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.anisotropy = anisotropy;
    t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace;
    return t;
  };
  return { map: tex(albedo, true), normalMap: tex(normal, false), roughnessMap: tex(rough, false) };
}

const smooth = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

// Each recipe: one tile covers `tile` metres of surface.
const RECIPES = {
  // Polished concrete: broad cloudy variation, fine aggregate speckle, soft saw-cut seams at the tile edge.
  concrete: { tile: 3, normalStrength: 1.4, make(seed) {
    const cloud = fbm(4, 5, seed), grit = latticeNoise(128, seed + 7), pores = latticeNoise(64, seed + 9);
    return (u, w) => {
      const c = cloud(u, w), g = grit(u, w), p = pores(u, w);
      const seam = Math.min(smooth(0, 0.006, u), smooth(0, 0.006, 1 - u), smooth(0, 0.006, w), smooth(0, 0.006, 1 - w));
      const pit = p > 0.86 ? (p - 0.86) * 4 : 0;
      return { albedo: 0.82 + c * 0.16 + (g - 0.5) * 0.05 - pit * 0.25 - (1 - seam) * 0.12, height: c * 0.25 + g * 0.05 - pit * 0.3 - (1 - seam) * 0.6, rough: 0.38 + c * 0.22 + pit * 0.3 + (1 - seam) * 0.3 };
    };
  } },
  // Brushed aluminium: streaks along U, each row its own brightness, a slow cloud on top.
  brushed: { tile: 0.6, normalStrength: 0.8, make(seed) {
    const r = mulberry32(seed), rows = new Float32Array(512);
    for (let i = 0; i < rows.length; i++) rows[i] = r();
    const cloud = fbm(3, 3, seed + 3), fine = latticeNoise(256, seed + 5);
    return (u, w) => {
      const row = rows[Math.floor(w * rows.length) % rows.length];
      const streak = row * 0.7 + fine(u * 0.02, w) * 0.3;
      return { albedo: 0.86 + streak * 0.12 + cloud(u, w) * 0.04, height: streak * 0.4, rough: 0.28 + streak * 0.14 + cloud(u, w) * 0.06 };
    };
  } },
  // Oak veneer: warped growth rings stretched along U, open pores, flecks.
  oak: { tile: 1.2, normalStrength: 1.6, make(seed) {
    const warp = fbm(2, 4, seed), pores = latticeNoise(192, seed + 11), fleck = latticeNoise(48, seed + 13);
    const streak = latticeNoise(64, seed + 17);
    return (u, w) => {
      // two ring sets at different scales, so the figure varies instead of reading as stripes
      const wp = warp(u * 0.5, w);
      const ring = Math.sin((w * 6 + wp * 2.0) * Math.PI * 2) * 0.6 + Math.sin((w * 17 + wp * 3.1) * Math.PI * 2) * 0.4;
      const late = smooth(0.2, 1.0, ring);
      const fibre = streak(u * 0.05, w) - 0.5; // long fibres along the grain
      const p = pores(u * 0.25, w) > 0.78 ? 1 : 0;
      const f = fleck(u, w) > 0.93 ? 0.04 : 0;
      return { albedo: 0.86 + (1 - late) * 0.09 + fibre * 0.06 - p * 0.05 + f, height: late * 0.25 + fibre * 0.2 - p * 0.3, rough: 0.5 + late * 0.1 + p * 0.2, tint: [1, 0.96, 0.9] };
    };
  } },
  // Woven fabric: over-under threads in both directions, slub noise along the yarn.
  fabric: { tile: 0.18, normalStrength: 2.4, make(seed) {
    const slub = latticeNoise(16, seed), fuzz = latticeNoise(128, seed + 3);
    const N = 24;
    return (u, w) => {
      const x = u * N, y = w * N;
      const over = (Math.floor(x) + Math.floor(y)) % 2 === 0;
      const tx = Math.sin((x % 1) * Math.PI), ty = Math.sin((y % 1) * Math.PI);
      const thread = over ? tx * 0.9 + ty * 0.25 : ty * 0.9 + tx * 0.25;
      const s = slub(u, w) * 0.15 + fuzz(u, w) * 0.1;
      return { albedo: 0.78 + thread * 0.16 + s, height: thread * 0.6 + s * 0.4, rough: 0.9 + (1 - thread) * 0.08 };
    };
  } },
  // Matte painted wall: roller stipple and faint vertical laps.
  paint: { tile: 1.6, normalStrength: 0.9, make(seed) {
    const stipple = latticeNoise(160, seed), lap = latticeNoise(6, seed + 2), cloud = fbm(3, 3, seed + 4);
    return (u, w) => {
      const s = stipple(u, w), l = lap(u, w * 0.15);
      return { albedo: 0.93 + (s - 0.5) * 0.04 + (l - 0.5) * 0.03 + (cloud(u, w) - 0.5) * 0.03, height: s * 0.5 + l * 0.2, rough: 0.82 + s * 0.12 };
    };
  } },
  // Rubber: fine dense grain, very rough.
  rubber: { tile: 0.3, normalStrength: 1.2, make(seed) {
    const grain = latticeNoise(96, seed);
    return (u, w) => { const g = grain(u, w); return { albedo: 0.9 + g * 0.08, height: g, rough: 0.86 + g * 0.1 }; };
  } },
  // Leather: pebbled cells and soft creases.
  leather: { tile: 0.35, normalStrength: 2.2, make(seed) {
    const cells = latticeNoise(40, seed), crease = fbm(4, 3, seed + 5);
    return (u, w) => {
      const c = Math.abs(cells(u, w) - 0.5) * 2, k = crease(u, w);
      return { albedo: 0.84 + c * 0.1 + k * 0.06, height: c * 0.6 + k * 0.2, rough: 0.5 + (1 - c) * 0.2 };
    };
  } },
};

// ---------- library ----------
// kinds map a scene material name to a recipe and PBR settings.
const KINDS = {
  floor: { recipe: 'concrete', rough: 1, metal: 0, normalScale: 0.6 },
  corridor: { recipe: 'concrete', rough: 1, metal: 0, normalScale: 0.5, repeat: 0.8 },
  slab: { recipe: 'concrete', rough: 1, metal: 0, normalScale: 0.8, repeat: 0.5 },
  slabSide: { recipe: 'concrete', rough: 1, metal: 0, normalScale: 0.8, repeat: 0.5 },
  wall: { recipe: 'paint', rough: 1, metal: 0, normalScale: 0.5 },
  wallTop: { recipe: 'paint', rough: 1, metal: 0, normalScale: 0.4 },
  metal: { recipe: 'brushed', rough: 1, metal: 0.92, normalScale: 0.25 },
  anodised: { recipe: 'brushed', rough: 1.5, metal: 0.85, normalScale: 0.3 },
  wood: { recipe: 'oak', rough: 1, metal: 0, normalScale: 0.5 },
  top: { recipe: 'oak', rough: 0.9, metal: 0, normalScale: 0.35, repeat: 0.8 },
  fabric: { recipe: 'fabric', rough: 1, metal: 0, normalScale: 0.8 },
  rug: { recipe: 'fabric', rough: 1, metal: 0, normalScale: 1.0, repeat: 0.6 },
  furniture: { recipe: 'paint', rough: 0.7, metal: 0, normalScale: 0.3, repeat: 2 },
  furniture2: { recipe: 'paint', rough: 0.75, metal: 0, normalScale: 0.3, repeat: 2 },
  rubber: { recipe: 'rubber', rough: 1, metal: 0, normalScale: 0.6 },
  leather: { recipe: 'leather', rough: 1, metal: 0, normalScale: 0.7 },
};

export const MATERIAL_KINDS = Object.keys(KINDS);

/**
 * Creates the shared texture set. `size` is the map resolution (512 on High and Medium, 256 on Low).
 * Returns { apply(material, kind), strip(material), worldUV(root), kinds }.
 */
export function createMaterialLibrary({ size = 512, anisotropy = 8 } = {}) {
  const sets = {};
  const started = performance.now();
  for (const [name, r] of Object.entries(RECIPES)) {
    sets[name] = buildMaps(size, r.make(name.length * 977 + 31), { normalStrength: r.normalStrength * (size / 512), anisotropy });
  }
  const buildMs = performance.now() - started;

  // One texture clone per kind so each can carry its own repeat; clones share the canvas.
  const clones = {};
  const forKind = (kind) => {
    if (clones[kind]) return clones[kind];
    const k = KINDS[kind], r = RECIPES[k.recipe], base = sets[k.recipe];
    const rep = (k.repeat || 1) / r.tile; // UVs are in metres (see worldUV), so repeat = 1 / tile size
    const c = {};
    for (const key of ['map', 'normalMap', 'roughnessMap']) {
      c[key] = base[key].clone();
      c[key].repeat.set(rep, rep);
      c[key].needsUpdate = true;
    }
    clones[kind] = c;
    return c;
  };

  function apply(material, kind) {
    const k = KINDS[kind];
    if (!k) return material;
    const maps = forKind(kind);
    material.map = maps.map;
    material.normalMap = maps.normalMap;
    material.normalScale = new THREE.Vector2(k.normalScale, k.normalScale);
    material.roughnessMap = maps.roughnessMap;
    material.roughness = k.rough;
    material.metalness = k.metal;
    material.userData.pbrKind = kind;
    material.needsUpdate = true;
    return material;
  }

  function strip(material) {
    material.map = null; material.normalMap = null; material.roughnessMap = null;
    material.needsUpdate = true;
  }

  /**
   * Box-projects UVs in world metres for every mesh whose material carries a pbrKind,
   * so a 6 m floor and a 0.5 m chair seat show the same texel size. Run once after the
   * static scene is built and its matrices are current. Geometry is shared nowhere in
   * the office, so rewriting it in place is safe; already-projected geometry is skipped.
   */
  function worldUV(root) {
    root.updateMatrixWorld(true);
    const p = new THREE.Vector3(), n = new THREE.Vector3(), nm = new THREE.Matrix3();
    root.traverse((o) => {
      if (!o.isMesh || o.isInstancedMesh) return;
      const mat = Array.isArray(o.material) ? o.material[0] : o.material;
      if (!mat?.userData?.pbrKind) return;
      const g = o.geometry;
      if (g.userData.worldUV || !g.attributes.normal || !g.attributes.uv) return;
      const pos = g.attributes.position, nor = g.attributes.normal, uv = g.attributes.uv;
      nm.getNormalMatrix(o.matrixWorld);
      for (let i = 0; i < pos.count; i++) {
        p.fromBufferAttribute(pos, i).applyMatrix4(o.matrixWorld);
        n.fromBufferAttribute(nor, i).applyMatrix3(nm).normalize();
        const ax = Math.abs(n.x), ay = Math.abs(n.y), az = Math.abs(n.z);
        // grain and brushing run along the longer horizontal axis of each face
        if (ay >= ax && ay >= az) uv.setXY(i, p.x, p.z);
        else if (ax >= az) uv.setXY(i, p.z, p.y);
        else uv.setXY(i, p.x, p.y);
      }
      uv.needsUpdate = true;
      g.userData.worldUV = true;
    });
  }

  return { apply, strip, worldUV, buildMs, kinds: KINDS };
}

/** Frosted manifestation band for glass partitions: an alpha map, clear above and below, frosted in the middle. */
export function frostedBandTexture() {
  const c = document.createElement('canvas');
  c.width = 4; c.height = 256;
  const g = c.getContext('2d');
  const grd = g.createLinearGradient(0, 0, 0, 256);
  grd.addColorStop(0, 'rgb(40,40,40)');
  grd.addColorStop(0.42, 'rgb(40,40,40)');
  grd.addColorStop(0.44, 'rgb(255,255,255)');
  grd.addColorStop(0.62, 'rgb(255,255,255)');
  grd.addColorStop(0.64, 'rgb(40,40,40)');
  grd.addColorStop(1, 'rgb(40,40,40)');
  g.fillStyle = grd; g.fillRect(0, 0, 4, 256);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.NoColorSpace;
  return t;
}
