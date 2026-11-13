// Static geometry merge for the Agent Office (DASH-1 Phase 3).
// The office is built from about a thousand small meshes. Everything that never moves, never hides and
// is never picked is baked into one mesh per (room, material, shadow flags), which cuts draw calls in
// every pass (main, shadow, bloom, AO) without changing a pixel.

/** The room a point stands in, or 'shell' for the corridor, walls and slab. */
export function roomAt(rooms, x, z) {
  for (const r of Object.values(rooms)) if (x >= r.x0 && x <= r.x1 && z >= r.z0 && z <= r.z1) return r.id;
  return 'shell';
}

/**
 * Merges the static meshes under `root`.
 * - `keep`: objects that must stay separate, with everything under them (animated, picked, hidden with a wall).
 * - Transparent materials stay separate unless the material sets `userData.mergeable` (the contact shadows).
 * Returns { before, after, merged } mesh counts.
 */
export function mergeStatic(THREE, mergeGeometries, root, rooms, keep) {
  root.updateMatrixWorld(true);
  const kept = new Set(keep.filter(Boolean));
  const groups = new Map();
  let before = 0;
  const center = new THREE.Vector3();

  const visit = (o) => {
    if (kept.has(o)) return;
    if (o.isMesh) {
      before++;
      const m = o.material;
      const ok = !o.isInstancedMesh && !o.isSkinnedMesh && !Array.isArray(m) && o.visible
        && (!m.transparent || m.userData.mergeable) && o.geometry.attributes.position && !o.geometry.morphAttributes?.position;
      if (ok) {
        o.geometry.computeBoundingBox();
        o.geometry.boundingBox.getCenter(center).applyMatrix4(o.matrixWorld);
        const key = `${roomAt(rooms, center.x, center.z)}|${m.uuid}|${o.castShadow ? 1 : 0}${o.receiveShadow ? 1 : 0}|${o.renderOrder}`;
        if (!groups.has(key)) groups.set(key, []);
        groups.get(key).push(o);
      }
    }
    for (const c of o.children) visit(c);
  };
  for (const c of root.children) visit(c);

  let merged = 0;
  for (const list of groups.values()) {
    if (list.length < 2) continue;
    const geos = list.map((o) => {
      let g = o.geometry.clone();
      for (const name of Object.keys(g.attributes)) if (!['position', 'normal', 'uv'].includes(name)) g.deleteAttribute(name);
      g.clearGroups();
      g.applyMatrix4(o.matrixWorld);
      return g;
    });
    // mergeGeometries needs every input indexed or none; the office's primitives are all indexed.
    const allIndexed = geos.every((g) => g.index);
    const ready = allIndexed ? geos : geos.map((g) => (g.index ? g.toNonIndexed() : g));
    const sameAttrs = ready.every((g) => Object.keys(g.attributes).sort().join() === Object.keys(ready[0].attributes).sort().join());
    if (!sameAttrs) continue;
    const geo = mergeGeometries(ready, false);
    if (!geo) continue;
    const first = list[0];
    const mesh = new THREE.Mesh(geo, first.material);
    mesh.castShadow = first.castShadow; mesh.receiveShadow = first.receiveShadow; mesh.renderOrder = first.renderOrder;
    mesh.userData.merged = list.length;
    root.add(mesh);
    for (const o of list) { o.parent.remove(o); o.geometry.dispose(); }
    for (const g of geos) g.dispose();
    merged += list.length;
  }

  // Drop groups the merge emptied, so the scene graph stays small to traverse.
  const prune = (o) => {
    for (const c of [...o.children]) prune(c);
    if (o !== root && o.isGroup && o.children.length === 0 && !kept.has(o)) o.parent?.remove(o);
  };
  prune(root);

  let after = 0;
  root.traverse((o) => { if (o.isMesh) after++; });
  return { before, after, merged };
}
