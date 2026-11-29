// The visor is a small display. This file paints it: eyes, mouth, mood glyphs and the scan line.
// Pure canvas 2D, no three.js. The mesh redraws only when faceKey() changes.

import type { EyeShape, Glyph, Mouth } from './model';

export const FACE_W = 256;
export const FACE_H = 160;

export interface FaceFrame {
  shape: EyeShape;
  /** Eye height multiplier after blinking, 0..1.25. */
  open: number;
  wide: number;
  tilt: number;
  /** Gaze, -1..1. */
  gx: number;
  gy: number;
  mouth: Mouth;
  glyph: Glyph;
  /** Scan line position 0..1, or -1 for none. */
  beam: number;
  /** Seconds, for the animated parts. */
  t: number;
  /** Eye colour (role accent, or the status colour). */
  color: string;
  /** Glyph colour. */
  alert: string;
  /** 0..1 cheek blush. */
  blush: number;
}

const ANIMATED_GLYPHS: readonly Glyph[] = ['dots', 'question', 'alert', 'zzz'];

/** A string that changes only when the painted face would change. */
export function faceKey(f: FaceFrame): string {
  const q = (n: number) => Math.round(n * 40);
  const moving = f.shape === 'spiral' || f.mouth === 'talk' || ANIMATED_GLYPHS.includes(f.glyph);
  return [
    f.shape, q(f.open), q(f.wide), q(f.tilt), q(f.gx), q(f.gy), f.mouth, f.glyph, f.beam < 0 ? -1 : q(f.beam),
    moving ? Math.floor(f.t * 24) : 0, f.color, f.alert, q(f.blush),
  ].join('|');
}

function roundRect(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  const rr = Math.max(0, Math.min(r, w / 2, h / 2));
  ctx.beginPath();
  ctx.moveTo(x + rr, y);
  ctx.arcTo(x + w, y, x + w, y + h, rr);
  ctx.arcTo(x + w, y + h, x, y + h, rr);
  ctx.arcTo(x, y + h, x, y, rr);
  ctx.arcTo(x, y, x + w, y, rr);
  ctx.closePath();
}

function heart(ctx: CanvasRenderingContext2D, cx: number, cy: number, s: number) {
  ctx.beginPath();
  ctx.moveTo(cx, cy + s * 0.9);
  ctx.bezierCurveTo(cx - s * 1.5, cy - s * 0.1, cx - s * 0.8, cy - s * 1.2, cx, cy - s * 0.35);
  ctx.bezierCurveTo(cx + s * 0.8, cy - s * 1.2, cx + s * 1.5, cy - s * 0.1, cx, cy + s * 0.9);
  ctx.closePath();
}

function eye(ctx: CanvasRenderingContext2D, f: FaceFrame, side: -1 | 1) {
  const cx = FACE_W / 2 + side * 52 + f.gx * 13;
  const cy = 70 + f.gy * 9;
  ctx.save();
  ctx.translate(cx, cy);
  // Inner corners down for a positive tilt.
  ctx.rotate(-side * f.tilt);
  const w = 40 * f.wide;
  switch (f.shape) {
    case 'arc': {
      ctx.lineWidth = 10;
      ctx.beginPath();
      ctx.arc(0, 12, 20 * f.wide, Math.PI * 1.13, Math.PI * 1.87);
      ctx.stroke();
      break;
    }
    case 'closed': {
      ctx.lineWidth = 8;
      ctx.beginPath();
      ctx.arc(0, -14, 20 * f.wide, Math.PI * 0.2, Math.PI * 0.8);
      ctx.stroke();
      break;
    }
    case 'heart': {
      const beat = 1 + 0.08 * Math.sin(f.t * 9);
      heart(ctx, 0, 0, 19 * beat);
      ctx.fill();
      break;
    }
    case 'spiral': {
      ctx.lineWidth = 5;
      ctx.beginPath();
      const turn = f.t * 7 * side;
      for (let i = 0; i <= 44; i += 1) {
        const a = (i / 44) * Math.PI * 4.5 + turn;
        const r = 2 + (i / 44) * 20;
        const x = Math.cos(a) * r;
        const y = Math.sin(a) * r;
        if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
      }
      ctx.stroke();
      break;
    }
    default: {
      const h = Math.max(7, 52 * f.open);
      roundRect(ctx, -w / 2, -h / 2, w, h, Math.min(w, h) * 0.42);
      ctx.fill();
      if (h > 26) {
        // Catch-lights: a large one and a small one, so the eye reads as wet glass.
        ctx.save();
        ctx.shadowBlur = 0;
        ctx.fillStyle = 'rgba(255,255,255,0.92)';
        ctx.beginPath();
        ctx.arc(w * 0.2 - f.gx * 2, -h * 0.24 - f.gy * 2, 5.2, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = 'rgba(255,255,255,0.6)';
        ctx.beginPath();
        ctx.arc(-w * 0.22 - f.gx * 2, h * 0.22 - f.gy * 2, 2.6, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }
    }
  }
  ctx.restore();
}

function mouth(ctx: CanvasRenderingContext2D, f: FaceFrame) {
  const cx = FACE_W / 2 + f.gx * 7;
  const cy = 124 + f.gy * 4;
  ctx.lineWidth = 5;
  ctx.beginPath();
  switch (f.mouth) {
    case 'smile': ctx.arc(cx, cy - 9, 13, Math.PI * 0.2, Math.PI * 0.8); ctx.stroke(); break;
    case 'flat': ctx.moveTo(cx - 9, cy); ctx.lineTo(cx + 9, cy); ctx.stroke(); break;
    case 'o': ctx.arc(cx, cy, 5.5, 0, Math.PI * 2); ctx.stroke(); break;
    case 'grin': ctx.arc(cx, cy - 6, 13, 0, Math.PI); ctx.closePath(); ctx.fill(); break;
    case 'frown': ctx.arc(cx, cy + 12, 13, Math.PI * 1.22, Math.PI * 1.78); ctx.stroke(); break;
    case 'talk': {
      const openness = 2.5 + 5.5 * Math.abs(Math.sin(f.t * 9));
      ctx.ellipse(cx, cy, 8, openness, 0, 0, Math.PI * 2);
      ctx.fill();
      break;
    }
    default: break;
  }
}

function glyph(ctx: CanvasRenderingContext2D, f: FaceFrame) {
  if (f.glyph === 'none') return;
  ctx.save();
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  if (f.glyph === 'dots') {
    for (let i = 0; i < 3; i += 1) {
      const hop = Math.max(0, Math.sin(f.t * 5 - i * 0.9)) * 6;
      ctx.globalAlpha = 0.55 + 0.45 * Math.max(0, Math.sin(f.t * 5 - i * 0.9));
      ctx.beginPath();
      ctx.arc(196 + i * 15, 24 - hop, 4.2, 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (f.glyph === 'zzz') {
    ctx.fillStyle = f.color;
    for (let i = 0; i < 3; i += 1) {
      const p = (f.t * 0.45 + i / 3) % 1;
      ctx.globalAlpha = Math.sin(p * Math.PI) * 0.9;
      ctx.font = `700 ${14 + p * 14}px ui-sans-serif, system-ui, sans-serif`;
      ctx.fillText('z', 186 + p * 44, 50 - p * 38);
    }
  } else {
    ctx.fillStyle = f.alert;
    ctx.shadowColor = f.alert;
    ctx.globalAlpha = 0.72 + 0.28 * Math.sin(f.t * 4.4);
    ctx.font = '800 48px ui-sans-serif, system-ui, sans-serif';
    ctx.fillText(f.glyph === 'question' ? '?' : '!', 224, 34 + Math.sin(f.t * 2.2) * 2);
  }
  ctx.restore();
}

/** Paints one face frame on a FACE_W x FACE_H canvas with a transparent background. */
export function drawFace(ctx: CanvasRenderingContext2D, f: FaceFrame) {
  ctx.clearRect(0, 0, FACE_W, FACE_H);
  ctx.save();
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  // A fixed diagonal sheen, so the visor reads as glass without mirroring the room.
  const sheen = ctx.createLinearGradient(0, 0, FACE_W * 0.6, FACE_H);
  sheen.addColorStop(0, 'rgba(255,255,255,0.11)');
  sheen.addColorStop(0.32, 'rgba(255,255,255,0.03)');
  sheen.addColorStop(0.33, 'rgba(255,255,255,0)');
  ctx.save();
  // The canvas is a rectangle on a visor with round corners: keep the sheen inside the glass.
  roundRect(ctx, -7, 0, FACE_W + 14, FACE_H, 47);
  ctx.clip();
  ctx.fillStyle = sheen;
  ctx.fillRect(0, 0, FACE_W, FACE_H);
  ctx.restore();

  if (f.blush > 0.02) {
    for (const side of [-1, 1]) {
      const x = FACE_W / 2 + side * 84;
      const g = ctx.createRadialGradient(x, 104, 0, x, 104, 20);
      g.addColorStop(0, `rgba(255,105,150,${0.55 * f.blush})`);
      g.addColorStop(1, 'rgba(255,105,150,0)');
      ctx.fillStyle = g;
      ctx.fillRect(x - 22, 82, 44, 44);
    }
  }

  ctx.fillStyle = f.color;
  ctx.strokeStyle = f.color;
  ctx.shadowColor = f.color;
  ctx.shadowBlur = 16;
  eye(ctx, f, -1);
  eye(ctx, f, 1);
  ctx.shadowBlur = 8;
  mouth(ctx, f);
  glyph(ctx, f);

  if (f.beam >= 0) {
    const y = 14 + f.beam * (FACE_H - 28);
    const g = ctx.createLinearGradient(0, 0, FACE_W, 0);
    g.addColorStop(0, 'rgba(255,255,255,0)');
    g.addColorStop(0.5, 'rgba(255,255,255,0.75)');
    g.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.shadowBlur = 10;
    ctx.fillStyle = g;
    ctx.fillRect(10, y - 1.5, FACE_W - 20, 3);
  }
  ctx.restore();
}
