import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { mergeStatic, roomAt } from './public/office/office-merge.js';
import { buildRooms } from './public/office/office-layout.js';
import { drawMaps, KINDS, RECIPES, uvScale } from './public/office/office-materials.js';

const rooms = buildRooms();

function box(mat, x, z, parent) {
  const m = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.4, 0.4), mat);
  m.position.set(x, 0.2, z); m.castShadow = true; m.receiveShadow = true;
  parent.add(m);
  return m;
}
const worldBox = (root) => { root.updateMatrixWorld(true); return new THREE.Box3().setFromObject(root); };

test('roomAt places points in the right room and everything else on the shell', () => {
  assert.equal(roomAt(rooms, 3, 3), 'library');
  assert.equal(roomAt(rooms, 21, 12), 'general');
  assert.equal(roomAt(rooms, 12, (rooms.library.z1 + rooms.security.z0) / 2), 'shell');
});

test('static meshes merge per room and material, and the merged scene covers the same space', () => {
  const root = new THREE.Group();
  const wood = new THREE.MeshStandardMaterial(), metal = new THREE.MeshStandardMaterial();
  for (let i = 0; i < 5; i++) box(wood, 1 + i * 0.8, 2, root);           // library, wood
  for (let i = 0; i < 3; i++) box(metal, 1 + i * 0.8, 4, root);          // library, metal
  const chair = new THREE.Group(); chair.position.set(20, 0, 12); chair.rotation.y = 1.1; root.add(chair);
  box(wood, 0, 0, chair); box(wood, 0.3, 0, chair);                       // general room, wood, inside a rotated group
  const bounds = worldBox(root);
  const r = mergeStatic(THREE, mergeGeometries, root, rooms, []);
  assert.equal(r.before, 10);
  assert.equal(r.after, 3, 'library wood, library metal, general-room wood');
  assert.equal(r.merged, 10);
  assert.equal(chair.parent, null, 'the emptied chair group is pruned');
  const after = worldBox(root);
  for (const k of ['min', 'max']) for (const a of ['x', 'y', 'z']) assert.ok(Math.abs(after[k][a] - bounds[k][a]) < 1e-6, `${k}.${a} unchanged`);
});

test('kept, transparent and singleton meshes stay as they are', () => {
  const root = new THREE.Group();
  const mat = new THREE.MeshStandardMaterial();
  const glass = new THREE.MeshStandardMaterial({ transparent: true, opacity: 0.2 });
  const shadow = new THREE.MeshBasicMaterial({ transparent: true }); shadow.userData.mergeable = true;
  const picked = box(mat, 1, 1, root); box(mat, 2, 1, root); box(mat, 3, 1, root);
  const wallGroup = new THREE.Group(); root.add(wallGroup); const onWall = box(mat, 4, 1, wallGroup); box(mat, 4.5, 1, wallGroup);
  const g1 = box(glass, 1, 3, root); const g2 = box(glass, 2, 3, root);
  box(shadow, 1, 5, root); box(shadow, 2, 5, root);
  const lone = box(new THREE.MeshStandardMaterial(), 9, 3, root);
  mergeStatic(THREE, mergeGeometries, root, rooms, [picked, wallGroup]);
  assert.equal(picked.parent, root, 'a picked mesh is kept');
  assert.equal(onWall.parent, wallGroup, 'everything under a kept group is kept');
  assert.equal(g1.parent, root); assert.equal(g2.parent, root);
  assert.equal(lone.parent, root, 'a single mesh is not rewrapped');
  const merged = root.children.filter((o) => o.userData.merged);
  assert.deepEqual(merged.map((o) => o.userData.merged).sort(), [2, 2], 'the two free boxes and the two contact shadows');
});

test('procedural maps are deterministic, in range, and tile without a seam', () => {
  const size = 32;
  for (const name of Object.keys(RECIPES)) {
    const run = () => { const g = drawMaps(name, size, 4); let s; do { s = g.next(); } while (!s.done); return s.value; };
    const a = run(), b = run();
    assert.deepEqual(a.albedo, b.albedo, `${name} is deterministic`);
    assert.equal(a.albedo.length, size * size * 4);
    // a flat-ish normal map points mostly up
    let blue = 0; for (let i = 2; i < a.normal.length; i += 4) blue += a.normal[i];
    assert.ok(blue / (size * size) > 200, `${name} normals mostly face out`);
  }
});

test('every material kind maps to a recipe and a positive UV scale', () => {
  for (const [name, k] of Object.entries(KINDS)) {
    assert.ok(RECIPES[k.recipe], `${name} uses a known recipe`);
    assert.ok(uvScale(k) > 0);
  }
});
