// The small items a finished helper hands to its lead (DASH-5 D16): a brief folder, a review sheet, a map, or a plain
// folder. Built once per kind from shared geometry and basic materials, so a handover adds a few cheap draws for a few
// seconds and nothing when idle. Which item comes from the helper's type (office-agents.js HANDOVER_ITEM), never its content.

import { HANDOVER_ITEMS } from './office-agents.js';

const BLUE = 0x4f7bff;
const PAPER = 0xf3efe6;
const FOLDER = 0x8aa0d6;

export function createHandoverItems(THREE) {
  const box = (w, h, d) => new THREE.BoxGeometry(w, h, d);
  const mat = (color) => new THREE.MeshBasicMaterial({ color });
  const shared = {
    paper: mat(PAPER), blue: mat(BLUE), folder: mat(FOLDER),
    sheet: box(0.2, 0.018, 0.27), folderBody: box(0.26, 0.02, 0.2), tab: box(0.09, 0.02, 0.03), strip: box(0.16, 0.022, 0.03),
    roll: new THREE.CylinderGeometry(0.035, 0.035, 0.3, 10),
  };
  const mesh = (geo, material, x = 0, y = 0, z = 0) => { const m = new THREE.Mesh(geo, material); m.position.set(x, y, z); m.userData.noPick = true; return m; };
  const builders = {
    brief: () => [mesh(shared.folderBody, shared.folder), mesh(shared.tab, shared.folder, -0.06, 0, -0.115), mesh(shared.strip, shared.paper, 0, 0.012, 0.02), mesh(shared.strip, shared.blue, 0, 0.013, -0.04)],
    review: () => [mesh(shared.sheet, shared.paper), mesh(shared.strip, shared.blue, 0, 0.012, -0.08), mesh(shared.strip, shared.folder, 0, 0.012, 0.0), mesh(shared.strip, shared.folder, 0, 0.012, 0.07)],
    map: () => {
      const roll = mesh(shared.roll, shared.paper);
      roll.rotation.z = Math.PI / 2;
      const band = mesh(shared.tab, shared.blue, 0, 0.0, 0); band.scale.set(0.5, 2.2, 3.2);
      return [roll, band];
    },
    folder: () => [mesh(shared.folderBody, shared.folder), mesh(shared.tab, shared.folder, -0.06, 0, -0.115)],
  };
  return {
    /** A new group for one item; the caller adds it to the scene and calls `dispose` when the handover ends. */
    make(kind) {
      const group = new THREE.Group();
      for (const m of (builders[kind] || builders.folder)()) group.add(m);
      group.rotation.x = -0.9; // held up and leaning towards whoever looks at it
      const holder = new THREE.Group();
      holder.add(group);
      holder.userData.noPick = true;
      holder.userData.kind = HANDOVER_ITEMS.includes(kind) ? kind : 'folder';
      return holder;
    },
    dispose() {
      for (const v of Object.values(shared)) v.dispose?.();
    },
  };
}
