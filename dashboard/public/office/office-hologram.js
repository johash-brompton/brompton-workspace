// Agent Office room hologram (DASH-1): hovering a room raises a hologram over its centre with the room's
// name, in place of the floor name plates. A beam rises from a small floor emitter, the panel opens as a
// line and then grows tall, flickers once, and always faces the camera. Leaving the room folds it away.
// Each room has its own hologram, so moving between rooms cross-fades. Every material here matches a
// program the scene already compiles (map + transparent + toneMapped off), so hovering never compiles a shader.

import { ROLES } from './office-layout.js';
import { F } from './office-displays.js';

export const HOLO = {
  panelW: 3.4, panelH: 0.8, // metres
  lowY: 1.75, highY: 2.35, // panel centre height while folded and open
  rateIn: 9, rateOut: 14, // 1/s: opening is a touch slower than closing
  hidden: 0.002,
};

const clamp01 = (v) => Math.min(1, Math.max(0, v));
const easeOut = (v) => 1 - (1 - v) ** 3;

/** Moves the open amount `t` toward `goal` (0 or 1), frame-rate independent; reduced motion snaps. */
export function stepHolo(t, goal, dt, reduced = false) {
  if (reduced) return goal;
  const rate = goal > t ? HOLO.rateIn : HOLO.rateOut;
  const next = t + (goal - t) * (1 - Math.exp(-rate * dt));
  return Math.abs(goal - next) < 1e-3 ? goal : next;
}

/**
 * The hologram's shape for an open amount `t` in 0..1: the panel opens as a thin line first (scaleX),
 * then grows tall (scaleY) while it rises from `lowY` to `highY`. `visible` is false once it is folded away.
 */
export function holoEnvelope(t) {
  const u = clamp01(t);
  return {
    visible: u > HOLO.hidden,
    scaleX: easeOut(clamp01(u / 0.55)),
    scaleY: Math.max(0.03, easeOut(clamp01((u - 0.35) / 0.65))),
    y: HOLO.lowY + (HOLO.highY - HOLO.lowY) * easeOut(u),
    opacity: clamp01(u * 1.6),
    beam: 0.32 * easeOut(u),
  };
}

/**
 * How much bigger than its 3.4 m size the panel is drawn at camera zoom `zoom`, so the name stays a
 * readable size on screen: about 2.2× at the overview, shrinking (not as fast as the zoom) to 0.9× close up.
 */
export function holoScale(zoom) {
  const z = Number.isFinite(zoom) && zoom > 0 ? zoom : 1;
  return Math.min(2.2, Math.max(0.9, 2.2 / z ** 0.8));
}

/** A brief flicker while the panel opens, then a slow shimmer. Reduced motion holds it steady. */
export function holoFlicker(t, goal, time, reduced = false) {
  if (reduced) return 1;
  const shimmer = 0.95 + 0.05 * Math.sin(time * 3.1);
  return goal === 1 && t < 0.85 ? shimmer * (0.85 + 0.15 * Math.sin(time * 47)) : shimmer;
}

function beamTexture(THREE) {
  const c = document.createElement('canvas');
  c.width = 64; c.height = 128;
  const g = c.getContext('2d');
  const grd = g.createLinearGradient(0, 0, 0, 128); // top of the canvas is the top of the beam
  grd.addColorStop(0, 'rgba(255,255,255,0.15)');
  grd.addColorStop(0.75, 'rgba(255,255,255,0.45)');
  grd.addColorStop(1, 'rgba(255,255,255,0.85)');
  g.fillStyle = grd; g.fillRect(0, 0, 64, 128);
  g.globalCompositeOperation = 'destination-out'; // faint vertical streaks
  for (let x = 0; x < 64; x += 8) { g.fillStyle = 'rgba(0,0,0,0.35)'; g.fillRect(x, 0, 3, 128); }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

// The panel: the room's name in capitals with the role colour's glow, inside a framed, scan-lined glass card.
function paintPanel(r) {
  const accent = ROLES[r.role].accent;
  return (g, w, h) => {
    const name = r.name.toUpperCase();
    let size = Math.round(h * 0.4);
    g.letterSpacing = `${Math.round(h * 0.05)}px`; g.font = F(650, size);
    while (g.measureText(name).width > w * 0.8 && size > 10) { size -= 2; g.font = F(650, size); }
    const tw = g.measureText(name).width;
    const cw = Math.min(w - 8, tw + h * 0.8), ch = h * 0.78, cx = (w - cw) / 2, cy = (h - ch) / 2;
    g.beginPath(); g.roundRect(cx, cy, cw, ch, h * 0.1);
    g.fillStyle = 'rgba(8,12,22,0.62)'; g.fill();
    g.save(); g.clip();
    g.fillStyle = 'rgba(255,255,255,0.05)';
    for (let y = cy; y < cy + ch; y += 5) g.fillRect(cx, y, cw, 1.5); // scanlines
    g.restore();
    g.strokeStyle = accent; g.globalAlpha = 0.55; g.lineWidth = 2; g.stroke(); g.globalAlpha = 1;
    // Corner brackets
    const k = h * 0.14; g.lineWidth = 4; g.strokeStyle = accent;
    for (const [x, y, sx, sy] of [[cx, cy, 1, 1], [cx + cw, cy, -1, 1], [cx, cy + ch, 1, -1], [cx + cw, cy + ch, -1, -1]]) {
      g.beginPath(); g.moveTo(x, y + sy * k); g.lineTo(x, y); g.lineTo(x + sx * k, y); g.stroke();
    }
    g.textAlign = 'center'; g.textBaseline = 'middle';
    g.shadowColor = accent; g.shadowBlur = h * 0.12;
    g.fillStyle = '#eef3ff';
    g.fillText(name, w / 2 + h * 0.025, h / 2 + h * 0.02); // the letter spacing trails the last letter
    g.shadowBlur = 0; g.textAlign = 'left'; g.textBaseline = 'alphabetic'; g.letterSpacing = '0px';
  };
}

/**
 * Builds one hologram per room under `parent` (the scene, after the static merge) and returns
 * `update(dt, hoveredRoom, camera, time)`; the panel size follows `camera.zoom`. Call it every frame; it hides each hologram once folded.
 */
export function createRoomHolograms(THREE, { rooms, displays, parent }) {
  const reducedQuery = typeof window !== 'undefined' ? window.matchMedia?.('(prefers-reduced-motion: reduce)') : null;
  const beamTex = beamTexture(THREE);
  const holos = Object.values(rooms).map((r) => {
    const accent = ROLES[r.role].accent;
    const group = new THREE.Group();
    group.position.set(r.cx, 0, r.cz);
    group.visible = false;
    const base = new THREE.Mesh(new THREE.PlaneGeometry(1.5, 1.5), new THREE.MeshBasicMaterial({ map: displays.radial, color: accent, transparent: true, opacity: 0, depthWrite: false, toneMapped: false }));
    base.rotation.x = -Math.PI / 2; base.position.y = 0.045;
    const beam = new THREE.Mesh(new THREE.CylinderGeometry(0.75, 0.1, 1, 24, 1, true), new THREE.MeshBasicMaterial({ map: beamTex, color: accent, transparent: true, opacity: 0, depthWrite: false, side: THREE.DoubleSide, toneMapped: false }));
    beam.renderOrder = 5;
    const tex = displays.display(HOLO.panelW, HOLO.panelH, 300, paintPanel(r));
    const panel = new THREE.Mesh(new THREE.PlaneGeometry(HOLO.panelW, HOLO.panelH), new THREE.MeshBasicMaterial({ map: tex, transparent: true, opacity: 0, depthWrite: false, depthTest: false, toneMapped: false }));
    panel.renderOrder = 10; // drawn last and over everything, so the name is never hidden behind furniture
    group.add(base, beam, panel);
    for (const m of [base, beam, panel]) { m.castShadow = false; m.receiveShadow = false; }
    parent.add(group);
    return { room: r, group, base, beam, panel, t: 0 };
  });

  return function update(dt, hovered, camera, time) {
    const reduced = Boolean(reducedQuery?.matches);
    for (const h of holos) {
      const goal = h.room === hovered ? 1 : 0;
      h.t = stepHolo(h.t, goal, dt, reduced);
      const e = holoEnvelope(h.t);
      h.group.visible = e.visible;
      if (!e.visible) continue;
      const f = holoFlicker(h.t, goal, time, reduced), s = holoScale(camera.zoom);
      const top = e.y - (HOLO.panelH / 2) * e.scaleY; // the beam meets the panel's lower edge, whatever its size
      h.panel.position.y = top + (HOLO.panelH / 2) * e.scaleY * s;
      h.panel.scale.set(e.scaleX * s, e.scaleY * s, 1);
      h.panel.quaternion.copy(camera.quaternion);
      h.panel.material.opacity = e.opacity * f;
      h.beam.scale.set(Math.max(0.05, e.scaleX), top - 0.05, Math.max(0.05, e.scaleX));
      h.beam.position.y = 0.05 + (top - 0.05) / 2;
      h.beam.material.opacity = e.beam * f;
      h.base.material.opacity = 0.7 * e.opacity;
    }
  };
}
