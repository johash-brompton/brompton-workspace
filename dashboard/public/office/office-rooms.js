// Agent Office rooms (DASH-1): one builder per room. Each room's boards draw the workspace data.
// Ported from the approved mockup (.scratch/work/DASH-1/mockup/agent-office.html).
// Phase 5: every board reads the live data (`ctx.officeData`) when it paints and names the data slices it
// reads, so `applyData` repaints only what changed. The books, rule slabs and case files follow the data too.
// Phase 6 step 3: each room has four stations (office-layout.js), and `setFocus` makes the boards pick out the ticket
// or case file a Brommie is working on.

import { OFFICE_ACCENT } from './office-layout.js';
import { UI, INK, PAPER_INK, F, fit, roundRect, screenBg, ticketChip, badge } from './office-displays.js';
import { ticketsInStage, changedSlices } from './office-data.js';
import { caseFileView, sameFocus } from './office-stations.js';
import { STATION_KINDS } from './office-layout.js';

/**
 * Builds every room's furniture and boards. Returns the animated parts the view loop drives, plus
 * `applyData(next)`: it swaps in new board data, updates the books, slabs and case files, repaints the boards
 * whose slices changed, and returns those slice names. `setFocus({ tickets, repos })` repaints the ticket boards or
 * the case files when the tickets or repositories being worked on change, and returns the slices it repainted.
 */
export function buildRoomContents(ctx, data) {
  ctx.officeData = data;
  ctx.focus = { tickets: [], repos: [] };
  const D = () => ctx.officeData;
  const anim = {};
  const props = makeProps(ctx);
  stationProps(ctx);
  const byStage = (s) => ticketsInStage(D(), s);
  const follow = {
    wiki: library(ctx, props, D),
    rules: workflow(ctx, props, D),
    security: security(ctx, props, D),
  };
  refine(ctx, props, byStage);
  spec(ctx, props, byStage);
  workshop(ctx, props, byStage);
  review(ctx, props, byStage);
  general(ctx, props, D, byStage);
  anim.applyData = (next) => {
    const changed = changedSlices(ctx.officeData, next);
    ctx.officeData = next;
    for (const k of changed) follow[k]?.();
    ctx.displays.redrawSlices(changed);
    return changed;
  };
  anim.setFocus = (next) => {
    const prev = ctx.focus;
    if (sameFocus(prev, next)) return [];
    const slices = [];
    if (!sameFocus(prev.tickets, next.tickets)) slices.push('tickets');
    if (!sameFocus(prev.repos, next.repos)) slices.push('security');
    ctx.focus = next;
    ctx.displays.redrawSlices(slices);
    return slices;
  };
  return anim;
}

function makeProps(ctx) {
  const { THREE, M, add, rbox, cyl, world, contact } = ctx;
  return {
    chair(x, z, rot = 0, mat = M.fabric) {
      const g = new THREE.Group(); g.position.set(x, 0, z); g.rotation.y = rot; world.add(g);
      rbox(0.5, 0.08, 0.5, mat, 0, 0.42, 0, 0.04, { parent: g });
      rbox(0.5, 0.5, 0.08, mat, 0, 0.5, -0.21, 0.04, { parent: g });
      cyl(0.03, 0.03, 0.42, M.anodised, 0, 0, 0, 8, { parent: g });
      cyl(0.22, 0.22, 0.03, M.anodised, 0, 0, 0, 20, { parent: g });
      contact(0.42, 0.42, 0, 0, g);
    },
    table(w, d, x, z, h = 0.74) {
      rbox(w, 0.05, d, M.top, x, h - 0.05, z, 0.025);
      for (const [dx, dz] of [[-w / 2 + 0.08, -d / 2 + 0.08], [w / 2 - 0.08, -d / 2 + 0.08], [-w / 2 + 0.08, d / 2 - 0.08], [w / 2 - 0.08, d / 2 - 0.08]]) {
        add(new THREE.Mesh(new THREE.BoxGeometry(0.04, h - 0.05, 0.04), M.anodised), x + dx, (h - 0.05) / 2, z + dz);
      }
      contact(w * 0.9, d * 0.9, x, z, world, true); // a table top shades a wide, faint patch
    },
    laptop(x, y, z, rot = 0, accent = UI.blue) {
      const g = new THREE.Group(); g.position.set(x, y, z); g.rotation.y = rot; world.add(g);
      rbox(0.4, 0.018, 0.28, M.metal, 0, 0, 0, 0.008, { parent: g });
      const lid = new THREE.Group(); lid.position.set(0, 0.018, -0.14); lid.rotation.x = -0.25; g.add(lid);
      rbox(0.4, 0.27, 0.012, M.metal, 0, 0, 0, 0.006, { parent: lid });
      add(new THREE.Mesh(new THREE.PlaneGeometry(0.36, 0.22), new THREE.MeshBasicMaterial({ color: accent, transparent: true, opacity: 0.55 })), 0, 0.135, 0.008, { parent: lid, cast: false });
    },
    mug(x, y, z) { cyl(0.045, 0.04, 0.1, M.ceramic, x, y, z, 16); },
    plant(x, z, s = 1, pot = M.top) {
      cyl(0.24 * s, 0.19 * s, 0.48 * s, pot, x, 0, z);
      contact(0.4 * s, 0.4 * s, x, z);
      for (let i = 0; i < 8; i++) {
        const m = add(new THREE.Mesh(new THREE.SphereGeometry(0.24 * s, 14, 10), M.leaf), x + Math.cos(i * 2.4) * 0.2 * s, 0.75 * s + (i % 3) * 0.2 * s, z + Math.sin(i * 2.4) * 0.2 * s);
        m.scale.set(1, 1.4, 0.6); m.rotation.y = i;
      }
    },
    floorLamp(x, z) {
      cyl(0.16, 0.18, 0.03, M.anodised, x, 0, z); cyl(0.015, 0.015, 1.55, M.metal, x, 0.03, z, 8);
      contact(0.3, 0.3, x, z);
      cyl(0.12, 0.2, 0.22, M.ceramic, x, 1.5, z, 24);
      const l = new THREE.PointLight(0xffe2b8, 1.6, 3.5, 2); l.position.set(x, 1.45, z); world.add(l);
    },
    rug(w, d, x, z) { return rbox(w, 0.012, d, M.rug, x, 0.02, z, 0.006, { cast: false }); },
  };
}

// ---------- Wiki Library ----------
function library(ctx, P, D) {
  const { THREE, M, add, rbox, cyl, world, screenMesh, displays } = ctx;
  // books: one per wiki page, coloured by trust status
  const statusOrder = ['current', 'reference', 'none', 'provisional', 'drifted'];
  const known = new Set(statusOrder);
  const tone = { current: [0x6d7a8f, 0x7f8aa0, 0x5b6678, 0x8e97a8], reference: [0x5e80ff], none: [0x4b5462], provisional: [0xf0b429], drifted: [0xf05252] };
  const bookMat = new THREE.MeshStandardMaterial({ roughness: 0.6 });
  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), zAxis = new THREE.Vector3(0, 0, 1), colour = new THREE.Color();
  let inst = null;
  // Shelves the books again from the wiki counts. The buffer holds twice the pages it was built for, so a
  // new page rarely needs a new one; when it does, the mesh is swapped (same material, no new shader).
  function shelveBooks() {
    const byStatus = D().wiki.byStatus;
    const pages = statusOrder.flatMap((s) => Array(byStatus[s] || 0).fill(s));
    for (const [s, k] of Object.entries(byStatus)) if (!known.has(s)) pages.push(...Array(k).fill('none'));
    if (!inst || inst.instanceMatrix.count < pages.length) {
      if (inst) { world.remove(inst); inst.dispose(); }
      inst = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), bookMat, Math.max(64, pages.length * 2));
      inst.castShadow = true; world.add(inst);
    }
    let n = 0;
    const perShelf = Math.ceil(pages.length / 2);
    for (const x0 of [0.5, 3.1]) {
      const stop = Math.min(pages.length, n + perShelf);
      for (let row = 0; row < 4 && n < stop; row++) {
        let x = x0 + 0.12;
        while (x < x0 + 2.2 && n < stop && n < (row + 1) * Math.ceil(perShelf / 4) + (stop - perShelf)) {
          const w = 0.07 + ((n * 7) % 5) * 0.012, h = 0.4 + ((n * 3) % 4) * 0.04;
          const lean = pages[n] === 'drifted' ? 0.18 : 0; // a drifted page leans: it needs re-shelving
          q.setFromAxisAngle(zAxis, -lean);
          m4.compose(new THREE.Vector3(x + w / 2 + lean * 0.2, 0.14 + row * 0.62 + h / 2, 0.36), q, new THREE.Vector3(w, h, 0.38));
          inst.setMatrixAt(n, m4);
          const list = tone[pages[n]];
          inst.setColorAt(n, colour.setHex(list[n % list.length]));
          x += w + 0.014 + lean * 0.12; n++;
        }
      }
    }
    inst.count = n; // books that don't fit the shelves stay off them rather than drawn at the origin
    inst.instanceMatrix.needsUpdate = true;
    if (inst.instanceColor) inst.instanceColor.needsUpdate = true;
    inst.computeBoundingSphere();
  }
  for (const x0 of [0.5, 3.1]) {
    rbox(2.4, 2.6, 0.06, M.wood, x0 + 1.2, 0, 0.06, 0.02);
    for (const sx of [x0 + 0.03, x0 + 2.37]) rbox(0.06, 2.6, 0.55, M.wood, sx, 0, 0.32, 0.02);
    for (let row = 0; row < 4; row++) add(new THREE.Mesh(new THREE.BoxGeometry(2.3, 0.04, 0.5), M.wood), x0 + 1.2, row * 0.62 + 0.12, 0.35);
    rbox(2.4, 0.06, 0.55, M.wood, x0 + 1.2, 2.56, 0.32, 0.02);
  }
  shelveBooks();
  // brass plaque above the shelves: the library's health in one line
  const plaque = displays.display(5.0, 0.42, 260, (g, w, h) => {
    const data = D();
    g.fillStyle = '#1a1712'; g.fillRect(0, 0, w, h);
    g.strokeStyle = '#b8883a'; g.lineWidth = 4; g.strokeRect(6, 6, w - 12, h - 12);
    const s = data.wiki.byStatus;
    g.textBaseline = 'middle';
    const parts = [[`${data.wiki.pages} pages`, '#e8d3a8'], [`${s.current || 0} current`, '#9fd8b4'], [`${s.drifted || 0} drifted`, s.drifted ? '#ff8a8a' : '#e8d3a8'], [`${s.provisional || 0} provisional`, s.provisional ? '#f6cf6c' : '#e8d3a8'], [`${data.wiki.unverified} open claims`, '#e8d3a8']];
    let size = Math.round(h * 0.42); g.font = F(600, size);
    const total = () => parts.reduce((a, [t]) => a + g.measureText(t).width, 0) + w * 0.035 * (parts.length - 1);
    while (total() > w * 0.94 && size > 8) { size -= 1; g.font = F(600, size); }
    let x = (w - total()) / 2;
    for (const [t, c] of parts) { g.fillStyle = c; g.fillText(t, x, h / 2); x += g.measureText(t).width + w * 0.035; }
  }, ['wiki'], { wiki: '.wiki/INDEX.md' });
  screenMesh(5.0, 0.42, plaque, 3.0, 3.05, 0.04, 0, M.brass);
  // reading table with the open log book
  P.rug(3.0, 2.0, 3.0, 3.8);
  P.table(2.2, 1.1, 3.0, 3.8);
  const ledger = displays.display(1.0, 0.66, 600, (g, w, h) => {
    g.fillStyle = '#f4efe4'; g.fillRect(0, 0, w, h);
    g.fillStyle = '#d9cfbb'; g.fillRect(w / 2 - 2, 0, 4, h);
    g.font = F(700, h * 0.07); g.fillStyle = '#3b3229'; g.fillText('LOG.md', w * 0.05, h * 0.12);
    g.font = F(400, h * 0.05);
    D().wiki.recent.forEach((l, i) => {
      const col = i < 3 ? 0 : 1, row = i < 3 ? i : i - 3;
      g.fillStyle = '#5c5145';
      g.fillText(fit(g, l.replace(/^\[([^\]]+)\]\s*/, '$1  '), w * 0.42), w * (0.05 + col * 0.5), h * (0.26 + row * 0.24));
      g.fillStyle = '#9b8f7d'; g.fillRect(w * (0.05 + col * 0.5), h * (0.3 + row * 0.24), w * 0.36, 2);
    });
  }, ['wiki'], { wiki: '.wiki/LOG.md' });
  const book = new THREE.Mesh(new THREE.PlaneGeometry(1.0, 0.66), new THREE.MeshStandardMaterial({ map: ledger, roughness: 0.9 }));
  book.rotation.x = -Math.PI / 2; ctx.board(add(book, 2.8, 0.745, 3.75, { cast: false }), ledger);
  P.chair(2.4, 4.7, Math.PI, M.leather); P.chair(3.6, 4.7, Math.PI, M.leather);
  ctx.spill(0xffd08a, 3.2, 2.2, 3.0, 3.8, 0.7); // the reading table under its lamp
  // globe and reading lamp
  cyl(0.12, 0.16, 0.7, M.wood, 5.2, 0, 4.9);
  add(new THREE.Mesh(new THREE.SphereGeometry(0.26, 32, 20), new THREE.MeshStandardMaterial({ color: 0x5e80ff, roughness: 0.4 })), 5.2, 0.98, 4.9);
  const ring = add(new THREE.Mesh(new THREE.TorusGeometry(0.3, 0.012, 8, 40), M.brass), 5.2, 0.98, 4.9); ring.rotation.y = 0.6;
  P.floorLamp(0.6, 5.2);
  return shelveBooks;
}

// ---------- Refinement Studio ----------
function refine(ctx, P, byStage) {
  const { THREE, M, add, rbox, cyl, screenMesh, displays } = ctx;
  const board = displays.display(4.2, 2.0, 300, (g, w, h, hit) => {
    const blocked = byStage('BLOCKED_ON_PO'), refining = byStage('REFINING');
    const openQ = blocked.reduce((s, t) => s + t.po, 0);
    g.fillStyle = '#f7f8fa'; g.fillRect(0, 0, w, h);
    const cols = [['REFINING', refining, '#cfe0ff'], ['BLOCKED ON PO', blocked, '#fde3a7']];
    const colW = [w * 0.3, w * 0.66];
    let x0 = w * 0.03;
    cols.forEach(([title, list, note], ci) => {
      g.letterSpacing = '3px'; g.font = F(700, h * 0.05); g.fillStyle = '#4b5462';
      g.fillText(`${title} · ${list.length}`, x0, h * 0.09); g.letterSpacing = '0px';
      if (ci === 1) { g.font = F(600, h * 0.045); g.fillStyle = PAPER_INK.warn; g.textAlign = 'right'; g.fillText(`${openQ} questions waiting on Product`, x0 + colW[ci] - w * 0.01, h * 0.09); g.textAlign = 'left'; }
      const per = ci === 0 ? 1 : 3, nw = (colW[ci] - w * 0.02 * per) / per, nh = h * 0.16;
      list.slice(0, ci === 0 ? 5 : 15).forEach((t, i) => {
        const cx = x0 + (i % per) * (nw + w * 0.02), cy = h * 0.14 + Math.floor(i / per) * (nh + h * 0.03);
        hit(cx, cy, nw, nh, { ticket: t.id });
        g.save(); g.translate(cx + nw / 2, cy + nh / 2); g.rotate((((i * 37) % 7) - 3) * 0.006);
        g.shadowColor = 'rgba(0,0,0,.12)'; g.shadowBlur = 8; g.shadowOffsetY = 3;
        g.fillStyle = t.devops ? '#ebe6da' : note; g.fillRect(-nw / 2, -nh / 2, nw, nh); g.shadowColor = 'transparent';
        if (ctx.focus.tickets.includes(t.id)) { g.strokeStyle = OFFICE_ACCENT; g.lineWidth = Math.max(4, nh * 0.05); g.strokeRect(-nw / 2, -nh / 2, nw, nh); } // a Brommie is working on this ticket
        g.font = F(700, nh * 0.3, true); g.fillStyle = '#12161c'; g.fillText(t.id, -nw / 2 + nh * 0.18, -nh * 0.08);
        g.font = F(400, nh * 0.2); g.fillStyle = '#4b5462'; g.fillText(fit(g, t.title, nw - nh * 0.36), -nw / 2 + nh * 0.18, nh * 0.3);
        if (t.po) badge(g, nw / 2 - nh * 0.12, -nh * 0.14, `${t.po}?`, '#f0b429', Math.round(nh * 0.24));
        if (t.devops) { g.font = F(600, nh * 0.18); g.fillStyle = PAPER_INK.warn; g.textAlign = 'right'; g.fillText('DevOps', nw / 2 - nh * 0.12, nh * 0.34); g.textAlign = 'left'; }
        g.restore();
      });
      x0 += colW[ci] + w * 0.02;
      if (ci === 0) { g.fillStyle = '#d8dce3'; g.fillRect(x0 - w * 0.012, h * 0.04, 3, h * 0.92); }
    });
  }, ['tickets'], { view: 'tickets' });
  screenMesh(4.2, 2.0, board, 9, 2.55, 0.08, 0, M.metal);
  ctx.spill(0xe8eeff, 4.6, 1.8, 9, 0.9, 0.6);
  // marker tray
  rbox(1.2, 0.04, 0.12, M.metal, 9, 0.5, 0.18, 0.01);
  [UI.red, UI.blue, '#12161c'].forEach((c, i) => cyl(0.015, 0.015, 0.12, new THREE.MeshStandardMaterial({ color: c }), 8.7 + i * 0.12, 0.54, 0.18, 8));
  P.rug(2.6, 2.4, 9, 3.9);
  add(new THREE.Mesh(new THREE.CylinderGeometry(0.9, 0.9, 0.05, 40), M.top), 9, 0.74, 3.9);
  cyl(0.05, 0.05, 0.72, M.metal, 9, 0, 3.9); cyl(0.4, 0.4, 0.03, M.metal, 9, 0, 3.9, 30);
  P.laptop(8.7, 0.765, 3.7, 0.4, UI.blue); P.mug(9.4, 0.765, 3.6); P.mug(9.1, 0.765, 4.3);
  add(new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.01, 0.4), M.paper), 9.5, 0.77, 4.1);
  P.chair(8, 4.6, Math.PI * 0.8); P.chair(10, 4.6, -Math.PI * 0.8); P.chair(9, 5.1, Math.PI);
  P.plant(11.5, 0.6, 0.85);
}

// ---------- Spec Forge ----------
function spec(ctx, P, byStage) {
  const { THREE, M, add, rbox, cyl, world, screenMesh, displays } = ctx;
  const wall = displays.display(3.8, 1.9, 300, (g, w, h, hit) => {
    const queue = byStage('READY_FOR_TECH_SPEC');
    screenBg(g, w, h, 'READY FOR TECH SPEC', queue.length, UI.blue);
    g.strokeStyle = 'rgba(94,128,255,0.12)'; g.lineWidth = 1;
    for (let x = 0; x < w; x += 28) { g.beginPath(); g.moveTo(x, h * 0.2); g.lineTo(x, h); g.stroke(); }
    for (let y = h * 0.2; y < h; y += 28) { g.beginPath(); g.moveTo(0, y); g.lineTo(w, y); g.stroke(); }
    queue.slice(0, 4).forEach((t, i) => ticketChip(g, w * 0.045, h * (0.22 + i * 0.19), w * 0.55, h * 0.16, t, { accent: UI.blue, hit, focused: ctx.focus.tickets.includes(t.id) }));
    if (!queue.length) { g.font = F(400, h * 0.06); g.fillStyle = INK.muted; g.fillText('Nothing waiting', w * 0.045, h * 0.32); }
    // blueprint sketch on the right
    g.strokeStyle = '#8ea6ff'; g.lineWidth = 3; g.globalAlpha = 0.8;
    g.strokeRect(w * 0.66, h * 0.26, w * 0.14, h * 0.2); g.strokeRect(w * 0.78, h * 0.56, w * 0.17, h * 0.26);
    g.beginPath(); g.moveTo(w * 0.8, h * 0.36); g.lineTo(w * 0.86, h * 0.56); g.stroke(); g.globalAlpha = 1;
    g.font = F(400, h * 0.045, true); g.fillStyle = '#8b939f'; g.fillText('9-point agent spec · blueprint audit', w * 0.62, h * 0.94);
  }, ['tickets'], { view: 'tickets' });
  screenMesh(3.8, 1.9, wall, 15, 2.5, 0.1);
  ctx.spill(OFFICE_ACCENT, 4.4, 1.8, 15, 0.9);
  const t = new THREE.Group(); t.position.set(15.6, 0, 3.8); world.add(t);
  cyl(0.05, 0.05, 0.9, M.metal, -0.8, 0, 0, 12, { parent: t }); cyl(0.05, 0.05, 0.9, M.metal, 0.8, 0, 0, 12, { parent: t });
  const top = new THREE.Group(); top.position.set(0, 0.95, 0); top.rotation.x = -0.35; t.add(top);
  rbox(2.0, 0.05, 1.2, M.top, 0, -0.025, 0, 0.02, { parent: top });
  const bpTex = displays.display(1.8, 1.0, 300, (g, w, h) => {
    g.fillStyle = '#0f2a6e'; g.fillRect(0, 0, w, h);
    g.strokeStyle = 'rgba(255,255,255,.18)';
    for (let x = 0; x < w; x += 24) { g.beginPath(); g.moveTo(x, 0); g.lineTo(x, h); g.stroke(); }
    for (let y = 0; y < h; y += 24) { g.beginPath(); g.moveTo(0, y); g.lineTo(w, y); g.stroke(); }
    g.strokeStyle = '#dbe4ff'; g.lineWidth = 3; g.strokeRect(w * 0.1, h * 0.2, w * 0.3, h * 0.35); g.strokeRect(w * 0.55, h * 0.45, w * 0.3, h * 0.35);
    g.beginPath(); g.moveTo(w * 0.4, h * 0.38); g.lineTo(w * 0.55, h * 0.62); g.stroke();
  });
  const bp = new THREE.Mesh(new THREE.PlaneGeometry(1.8, 1.0), new THREE.MeshBasicMaterial({ map: bpTex, toneMapped: false }));
  bp.rotation.x = -Math.PI / 2; add(bp, 0, 0.03, 0, { parent: top, cast: false });
  P.chair(15.6, 5.0, Math.PI);
  // blueprint roll bin
  cyl(0.22, 0.2, 0.55, M.furniture2, 17.4, 0, 1.0);
  for (let i = 0; i < 5; i++) {
    const m = cyl(0.035, 0.035, 0.9, new THREE.MeshStandardMaterial({ color: i % 2 ? 0xdbe4ff : 0x8ea6ff }), 17.4 + Math.cos(i * 1.3) * 0.08, 0.15, 1.0 + Math.sin(i * 1.3) * 0.08, 10);
    m.rotation.z = (i - 2) * 0.06;
  }
  P.plant(12.5, 5.3, 0.75);
}

// ---------- Workflow Lab ----------
function workflow(ctx, P, D) {
  const { THREE, M, add, rbox, cyl, world, glow, screenMesh, displays, rooms } = ctx;
  const r = rooms.workflow;
  cyl(0.75, 0.9, 0.7, M.furniture2, 21, 0, 2.6, 40);
  r.ring = add(new THREE.Mesh(new THREE.TorusGeometry(0.62, 0.03, 12, 64), glow(0x5e80ff, 1.2)), 21, 0.72, 2.6, { cast: false });
  r.ring.rotation.x = Math.PI / 2;
  ctx.spill(0x5e80ff, 3.2, 3.2, 21, 2.6, 1.2);
  // one glass slab per always-on rule file, showing its line budget against the 75-line cap
  r.slabs = [];
  const slab = (i) => {
    const tex = displays.display(0.62, 0.82, 600, (g, w, h) => {
      const rule = D().rules[i];
      if (!rule) return; // a removed rule file: its slab is hidden
      g.fillStyle = 'rgba(14,17,22,0.92)'; g.fillRect(0, 0, w, h);
      g.fillStyle = '#5e80ff'; g.fillRect(0, 0, w, 6);
      g.font = F(600, h * 0.075, true); g.fillStyle = '#b4bac4'; g.fillText(rule.name.split('-').slice(0, 2).join('-'), w * 0.08, h * 0.16);
      const pct = rule.lines / 75, col = pct > 0.9 ? UI.red : pct > 0.75 ? UI.amber : UI.green;
      g.font = F(700, h * 0.2); g.fillStyle = '#f2f4f7'; g.fillText(String(rule.lines), w * 0.08, h * 0.5);
      g.font = F(400, h * 0.08); g.fillStyle = INK.muted; g.fillText('/ 75 lines', w * 0.08 + g.measureText('00').width * 2.6, h * 0.5);
      roundRect(g, w * 0.08, h * 0.62, w * 0.84, h * 0.05, h * 0.025, 'rgba(255,255,255,.08)');
      roundRect(g, w * 0.08, h * 0.62, w * 0.84 * Math.min(1, pct), h * 0.05, h * 0.025, col);
      g.font = F(400, h * 0.06); g.fillStyle = '#8b939f'; g.fillText(`${75 - rule.lines} lines of headroom`, w * 0.08, h * 0.82);
    }, ['rules']);
    const m = new THREE.Mesh(new THREE.PlaneGeometry(0.62, 0.82), new THREE.MeshBasicMaterial({ map: tex, transparent: true, toneMapped: false, side: THREE.DoubleSide }));
    m.userData.i = i; world.add(m);
    return m;
  };
  // A new rule file gets a new slab (same material type, so no new shader); a removed one hides its slab.
  function placeSlabs() {
    const n = D().rules.length;
    while (r.slabs.length < n) r.slabs.push(slab(r.slabs.length));
    for (const m of r.slabs) { m.visible = m.userData.i < n; m.userData.n = n; }
  }
  placeSlabs();
  // workbench with the recent upgrades screen
  rbox(1.8, 0.75, 0.75, M.furniture, 22.6, 0, 4.9, 0.05);
  const log = displays.display(1.5, 0.85, 500, (g, w, h) => {
    screenBg(g, w, h, 'RECENT UPGRADES', undefined, '#5e80ff');
    g.font = F(400, h * 0.068);
    D().evolve.slice(0, 4).forEach((t, i) => { g.fillStyle = i ? '#8b939f' : '#f2f4f7'; g.fillText('· ' + fit(g, t, w * 0.86), w * 0.05, h * (0.3 + i * 0.17)); });
  }, ['evolve'], { wiki: '.wiki/LOG.md' });
  screenMesh(1.5, 0.85, log, 22.6, 1.65, 4.95, 0);
  P.laptop(22.1, 0.75, 5.0, 0, '#5e80ff');
  // cable channel to the pedestal
  rbox(0.12, 0.02, 2.0, M.metal, 21, 0.02, 4.1, 0.01, { cast: false });
  P.floorLamp(23.5, 0.6);
  return placeSlabs;
}

// ---------- Security Lab ----------
// One case file per repository sec-baseline knows (a fixed list), standing on a counter along the west wall (DASH-5 D14).
// A file shows a stacked severity bar and its fix-unit count, is dimmed when its scan is stale or missing, shows red only
// for P0, and opens the Security view on a click. A scan in flight lifts its file open (`ctx.focus.repos`).
const FOLDER = { paper: '#ece7db', tab: '#d9d2c0', ink: '#12161c', soft: '#5b5448', blue: OFFICE_ACCENT, tier: { P0: UI.red, P1: '#7d8794', P2: '#a3abb7', P3: '#c4c9d1' } };
function security(ctx, P, D) {
  const { THREE, M, add, rbox, displays } = ctx;
  rbox(0.7, 0.95, 4.9, M.furniture, 0.4, 0, 12.7, 0.04);
  D().security.slice(0, 3).forEach((_, i) => {
    const z = 11.1 + i * 1.6;
    const tex = displays.display(1.25, 1.1, 500, (g, w, h) => {
      const sec = D().security[i];
      if (!sec) return;
      const v = caseFileView(sec);
      const open = ctx.focus.repos.includes(sec.repo);
      g.fillStyle = FOLDER.paper; g.fillRect(0, 0, w, h);
      g.fillStyle = FOLDER.tab; g.fillRect(0, 0, w * 0.4, h * 0.09);
      g.fillStyle = FOLDER.ink; g.font = F(700, h * 0.065, true); g.fillText(v.repo.toUpperCase(), w * 0.06, h * 0.065);
      if (v.p0) { g.fillStyle = UI.red; g.beginPath(); g.arc(w * 0.92, h * 0.045, h * 0.03, 0, Math.PI * 2); g.fill(); } // P0 is the only red
      g.font = F(400, h * 0.06); g.fillStyle = FOLDER.soft; g.fillText(open ? 'Scan running' : v.when, w * 0.06, h * 0.22);
      // the stacked severity bar, P0 to P3
      const bx = w * 0.06, bw = w * 0.88, by = h * 0.3, bh = h * 0.1;
      g.fillStyle = FOLDER.tab; g.fillRect(bx, by, bw, bh);
      let x = bx;
      for (const s of v.segments) { g.fillStyle = FOLDER.tier[s.tier]; g.fillRect(x, by, bw * s.frac, bh); x += bw * s.frac; }
      if (v.dashed) { g.save(); g.strokeStyle = FOLDER.soft; g.lineWidth = 3; g.setLineDash([10, 8]); g.strokeRect(bx, by, bw, bh); g.restore(); }
      g.font = F(600, h * 0.07, true); g.fillStyle = FOLDER.ink;
      g.fillText(v.total ? v.segments.map((s) => `${s.tier} ${s.count}`).join('  ') : 'no findings recorded', w * 0.06, h * 0.55);
      g.font = F(400, h * 0.07); g.fillStyle = FOLDER.soft; g.fillText(v.units ? `${v.units} fix unit${v.units === 1 ? '' : 's'}` : 'no fix units', w * 0.06, h * 0.7);
      if (open) { g.fillStyle = FOLDER.blue; g.fillRect(0, h * 0.88, w, h * 0.12); g.font = F(600, h * 0.06); g.fillStyle = '#ffffff'; g.fillText('Open on the counter', w * 0.06, h * 0.955); }
      if (v.dim && !open) { g.fillStyle = 'rgba(236,231,219,0.55)'; g.fillRect(0, 0, w, h); } // stale or never scanned: dimmed
      g.save();
      g.strokeStyle = open ? FOLDER.blue : v.dashed ? FOLDER.soft : FOLDER.tab; g.lineWidth = open ? 10 : 4;
      if (v.dashed) g.setLineDash([14, 10]);
      g.strokeRect(2, 2, w - 4, h - 4);
      g.restore();
    }, ['security'], { view: 'security' });
    const scr = new THREE.Mesh(new THREE.PlaneGeometry(1.25, 1.1), new THREE.MeshBasicMaterial({ map: tex, toneMapped: false }));
    scr.rotation.y = Math.PI / 2; ctx.board(add(scr, 0.78, 1.5, z, { cast: false }), tex);
  });
  ctx.spill(OFFICE_ACCENT, 1.6, 4.8, 1.6, 12.7, 0.6);
  // analyst desk with the open SEC tickets
  P.table(1.3, 0.7, 4.6, 15.1);
  P.laptop(4.5, 0.74, 15.05, Math.PI, UI.blue);
  P.chair(4.6, 14.4, 0);
  // A new scan result reaches the case files through the board data, so nothing else follows it.
  return () => {};
}

// ---------- Station props: a shelf or a console where a room had no furniture for that station ----------
// office-layout.js marks the stations that need one (`prop`); the prop's front sits at the station's face point and
// its body behind it, away from the Brommie. Every console shares one terminal texture.
function stationProps(ctx) {
  const { THREE, M, add, rbox, displays, rooms } = ctx;
  const term = displays.display(0.8, 0.44, 300, (g, w, h) => {
    screenBg(g, w, h, null, undefined, UI.blue);
    g.font = F(400, h * 0.075, true);
    [['>', 'git fetch --all --prune', '#b4bac4'], ['>', 'node scripts/check-contracts.mjs', '#b4bac4'], ['ok', '0 drift', UI.green]].forEach(([p, t, c], i) => {
      g.fillStyle = UI.blue; g.fillText(p, w * 0.06, h * (0.28 + i * 0.17)); g.fillStyle = c; g.fillText(t, w * 0.14, h * (0.28 + i * 0.17));
    });
  });
  const termMat = new THREE.MeshBasicMaterial({ map: term, toneMapped: false });
  for (const room of Object.values(rooms)) {
    for (const kind of STATION_KINDS) {
      const pr = room.stations[kind].prop;
      if (!pr) continue;
      const g = new THREE.Group(); g.position.set(pr.x, 0, pr.z); g.rotation.y = pr.ry; ctx.world.add(g);
      if (pr.kind === 'shelf') {
        rbox(pr.w, pr.h, 0.04, M.wood, 0, 0, -pr.d / 2 + 0.02, 0.01, { parent: g });
        for (const sx of [-pr.w / 2 + 0.02, pr.w / 2 - 0.02]) rbox(0.04, pr.h, pr.d, M.wood, sx, 0, 0, 0.01, { parent: g });
        for (let row = 0; row < 3; row++) {
          rbox(pr.w - 0.08, 0.03, pr.d - 0.04, M.wood, 0, 0.12 + row * 0.5, 0.02, 0.005, { parent: g });
          for (let k = 0; k < 7; k++) rbox(0.06 + (k % 3) * 0.02, 0.28 + ((k + row) % 3) * 0.04, 0.2, k % 2 ? M.paper : M.leather, -pr.w / 2 + 0.12 + k * 0.22, 0.15 + row * 0.5, 0.02, 0.005, { parent: g });
        }
      } else {
        rbox(pr.w * 0.9, 0.78, pr.d, M.furniture, 0, 0, 0, 0.04, { parent: g });
        rbox(pr.w * 0.95, 0.5, 0.06, M.screen, 0, 0.8, pr.d / 2 - 0.1, 0.02, { parent: g });
        add(new THREE.Mesh(new THREE.PlaneGeometry(pr.w * 0.85, 0.44), termMat), 0, 1.05, pr.d / 2 - 0.065, { parent: g, cast: false });
      }
    }
  }
}

// ---------- Workshop ----------
function workshop(ctx, P, byStage) {
  const { THREE, M, add, rbox, cyl, world, screenMesh, displays, rooms } = ctx;
  const r = rooms.workshop;
  // queue board standing against the left partition, facing the room
  const board = displays.display(2.4, 1.45, 340, (g, w, h, hit) => {
    const ready = byStage('READY_TO_IMPLEMENT');
    screenBg(g, w, h, 'READY TO IMPLEMENT', ready.length, UI.blue);
    const cols = 3, cw = (w * 0.91 - (cols - 1) * w * 0.02) / cols, ch = h * 0.115;
    ready.slice(0, 18).forEach((t, i) => {
      const x = w * 0.045 + (i % cols) * (cw + w * 0.02), y = h * 0.21 + Math.floor(i / cols) * (ch + h * 0.018);
      ticketChip(g, x, y, cw, ch, t, { accent: t.devops ? UI.amber : UI.blue, sub: false, hit, focused: ctx.focus.tickets.includes(t.id) });
      if (t.devops) { g.font = F(600, ch * 0.3); g.fillStyle = UI.amber; g.textAlign = 'right'; g.fillText('DevOps', x + cw - ch * 0.2, y + ch * 0.62); g.textAlign = 'left'; }
      else if (t.sp) { g.font = F(400, ch * 0.3); g.fillStyle = '#8b939f'; g.textAlign = 'right'; g.fillText(`${t.sp} SP`, x + cw - ch * 0.2, y + ch * 0.62); g.textAlign = 'left'; }
    });
  }, ['tickets'], { view: 'tickets' });
  const st = new THREE.Group(); st.position.set(7.55, 0, 9.66); world.add(st);
  for (const dx of [-1.15, 1.15]) add(new THREE.Mesh(new THREE.BoxGeometry(0.06, 2.3, 0.06), M.metal), dx, 1.15, 0, { parent: st });
  screenMesh(2.4, 1.45, board, 0, 2.3, 0.04, 0, M.screen, st);
  ctx.spill(OFFICE_ACCENT, 2.8, 1.6, 7.55, 10.5, 0.8);
  // workbench with dual monitors
  P.rug(2.6, 2.6, 8.0, 14.4);
  rbox(1.4, 0.06, 2.0, M.top, 7.4, 0.72, 14.4, 0.03);
  for (const [dx, dz] of [[-0.6, -0.9], [0.6, -0.9], [-0.6, 0.9], [0.6, 0.9]]) add(new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.72, 0.05), M.metal), 7.4 + dx, 0.36, 14.4 + dz);
  const code = (accent) => displays.display(0.85, 0.5, 500, (g, w, h) => {
    screenBg(g, w, h, null, undefined, accent);
    for (let i = 0; i < 9; i++) {
      const fill = i === 5 ? UI.green : i === 3 ? '#8ea6ff' : '#4b5462';
      g.globalAlpha = 0.9;
      roundRect(g, w * (0.08 + (i % 3) * 0.05), h * (0.12 + i * 0.09), w * (0.25 + ((i * 53) % 40) / 100), h * 0.04, 3, fill);
    }
    g.globalAlpha = 1;
  });
  screenMesh(0.85, 0.5, code(UI.blue), 7.0, 1.42, 13.93, Math.PI / 2);
  screenMesh(0.85, 0.5, code(UI.blue), 7.0, 1.42, 14.87, Math.PI / 2);
  add(new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.02, 0.7), M.metal), 7.5, 0.79, 14.4);
  P.mug(7.6, 0.78, 15.15);
  P.chair(8.5, 14.4, -Math.PI / 2);
  // tool cart
  rbox(0.9, 0.85, 0.55, M.furniture2, 12.2, 0, 15.3, 0.04);
  for (let i = 0; i < 3; i++) rbox(0.8, 0.02, 0.02, M.metal, 12.2, 0.2 + i * 0.25, 15.58, 0.005);
  // stack light: red, amber, green
  cyl(0.035, 0.035, 1.6, M.metal, 12.3, 0, 10.3, 10);
  r.lights = [0xf05252, 0xf0b429, 0x22c55e].map((c, i) => {
    const m = new THREE.MeshStandardMaterial({ color: c, emissive: c, emissiveIntensity: 0.05, transparent: true, opacity: 0.85, roughness: 0.3 });
    cyl(0.13, 0.13, 0.22, m, 12.3, 1.64 - i * 0.24, 10.3, 24, { cast: false });
    return m;
  });
  cyl(0.14, 0.14, 0.04, M.metal, 12.3, 1.86, 10.3);
  r.doorMat = new THREE.MeshStandardMaterial({ color: 0xf05252, emissive: 0xf05252, emissiveIntensity: 0.6, transparent: true, opacity: 0, depthWrite: false });
  add(new THREE.Mesh(new THREE.BoxGeometry(2.0, 1.2, 0.05), r.doorMat), r.doorX, 0.7, r.doorZ, { cast: false });
}

// ---------- Review Room ----------
function review(ctx, P, byStage) {
  const { THREE, M, add, cyl, screenMesh, displays } = ctx;
  const tex = displays.display(3.0, 1.6, 320, (g, w, h, hit) => {
    const done = byStage('DONE'), closed = byStage('CLOSED');
    screenBg(g, w, h, 'REVIEW', undefined, UI.blue);
    // left: a diff
    for (let i = 0; i < 11; i++) {
      const c = i % 5 === 2 ? UI.red : i % 4 === 1 ? UI.green : '#4b5462';
      g.fillStyle = c; g.globalAlpha = c === '#4b5462' ? 0.6 : 0.9;
      g.fillRect(w * 0.045, h * (0.22 + i * 0.065), w * (0.18 + ((i * 71) % 26) / 100), h * 0.03);
    }
    g.globalAlpha = 1;
    g.fillStyle = 'rgba(255,255,255,.08)'; g.fillRect(w * 0.53, h * 0.2, 2, h * 0.72);
    g.letterSpacing = '2px'; g.font = F(600, h * 0.05); g.fillStyle = '#b4bac4'; g.fillText(`DONE · ${done.length}`, w * 0.57, h * 0.27); g.letterSpacing = '0px';
    done.slice(0, 3).forEach((t, i) => ticketChip(g, w * 0.57, h * (0.32 + i * 0.16), w * 0.39, h * 0.13, t, { accent: UI.green, hit, focused: ctx.focus.tickets.includes(t.id) }));
    g.font = F(400, h * 0.048); g.fillStyle = INK.muted;
    g.fillText(fit(g, `Closed in Jira: ${closed.map((t) => t.id).join(', ') || 'none'}`, w * 0.4), w * 0.57, h * 0.9);
  }, ['tickets'], { view: 'tickets' });
  add(new THREE.Mesh(new THREE.BoxGeometry(0.08, 1.3, 0.08), M.metal), 14.4, 0.65, 10.4);
  add(new THREE.Mesh(new THREE.BoxGeometry(0.08, 1.3, 0.08), M.metal), 16.0, 0.65, 10.4);
  screenMesh(3.0, 1.6, tex, 15.2, 2.2, 10.45);
  ctx.spill(OFFICE_ACCENT, 3.4, 1.6, 15.2, 11.2, 0.8);
  P.rug(3.6, 2.0, 15.6, 13.4);
  P.table(3.0, 1.0, 15.6, 13.4);
  P.laptop(15.0, 0.74, 13.25, Math.PI, UI.blue); P.laptop(16.3, 0.74, 13.25, Math.PI, UI.blue);
  cyl(0.07, 0.06, 0.24, new THREE.MeshPhysicalMaterial({ color: 0xdbe4ff, transparent: true, opacity: 0.4, roughness: 0.05 }), 15.65, 0.74, 13.5, 16);
  P.chair(14.6, 14.3, Math.PI); P.chair(15.6, 14.3, Math.PI); P.chair(16.6, 14.3, Math.PI);
  P.plant(18.5, 15.4, 0.8);
}

// ---------- General room (the old Lounge): the ticket pipeline board, a sofa and a coffee counter ----------
function general(ctx, P, D, byStage) {
  const { THREE, M, add, rbox, screenMesh, displays } = ctx;
  const stages = [['Refining', 'REFINING', UI.blue], ['Blocked on PO', 'BLOCKED_ON_PO', UI.amber], ['Tech spec', 'READY_FOR_TECH_SPEC', UI.blue], ['Ready to build', 'READY_TO_IMPLEMENT', UI.blue], ['Done', 'DONE', UI.green], ['Closed', 'CLOSED', INK.muted]];
  const tv = displays.display(2.3, 1.3, 320, (g, w, h) => {
    const data = D();
    const counts = stages.map(([, s]) => byStage(s).length);
    const stale = data.tickets.filter((t) => t.stale).length, devops = data.tickets.filter((t) => t.devops).length;
    screenBg(g, w, h, 'TICKET PIPELINE', data.tickets.length, '#5e80ff');
    const max = Math.max(...counts, 1);
    stages.forEach(([label, , c], i) => {
      const y = h * (0.25 + i * 0.095);
      g.font = F(400, h * 0.055); g.fillStyle = '#b4bac4'; g.fillText(label, w * 0.05, y + h * 0.02);
      roundRect(g, w * 0.36, y - h * 0.02, (w * 0.48 * counts[i]) / max + 4, h * 0.042, 4, c);
      g.font = F(600, h * 0.058); g.fillStyle = '#f2f4f7'; g.textAlign = 'right'; g.fillText(String(counts[i]), w * 0.95, y + h * 0.02); g.textAlign = 'left';
    });
    g.font = F(400, h * 0.05); g.fillStyle = stale ? UI.amber : INK.muted;
    g.fillText(`Jira drift: ${stale}   ·   Waiting on DevOps: ${devops}`, w * 0.05, h * 0.87);
    g.font = F(400, h * 0.045, true); g.fillStyle = INK.muted; g.fillText(fit(g, data.wiki.recent[0] || '', w * 0.9), w * 0.05, h * 0.95);
  }, ['tickets', 'wiki'], { view: 'tickets' });
  rbox(2.4, 0.5, 0.45, M.furniture2, 20.6, 0, 9.85, 0.05);
  screenMesh(2.3, 1.3, tv, 20.6, 1.95, 9.85);
  ctx.spill(0x5e80ff, 2.8, 1.6, 20.6, 10.6, 0.8);
  P.rug(3.4, 2.4, 20.9, 11.8);
  rbox(2.4, 0.42, 0.9, M.fabric, 20.6, 0, 12.5, 0.15);
  rbox(2.4, 0.55, 0.22, M.fabric, 20.6, 0.3, 12.95, 0.1);
  rbox(1.1, 0.34, 0.6, M.top, 20.6, 0, 11.2, 0.08);
  P.mug(20.4, 0.34, 11.1); add(new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.02, 0.36), M.paper), 20.85, 0.35, 11.25);
  // coffee counter
  rbox(0.6, 0.9, 1.4, M.furniture, 23.55, 0, 11.6, 0.04);
  rbox(0.32, 0.38, 0.3, M.metal, 23.55, 0.9, 11.3, 0.05); P.mug(23.5, 0.9, 11.85); P.mug(23.6, 0.9, 12.05);
  P.plant(19.6, 15.4, 0.95);
  P.floorLamp(19.4, 13.7);
}
