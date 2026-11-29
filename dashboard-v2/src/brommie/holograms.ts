// Canvas art for the floating screens (doc, code, tests, terminal) and the key deck. Pure canvas 2D.

export const HOLO_W = 256;
export const HOLO_H = 192;
export const DECK_W = 192;
export const DECK_H = 72;

export type ScreenKind = 'doc' | 'code' | 'tests' | 'terminal';

function roundRect(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

/** A glass card: dark translucent body, a bright top edge, an accent outline. */
function card(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, accent: string, dark = 0.6) {
  roundRect(ctx, x, y, w, h, 18);
  const g = ctx.createLinearGradient(0, y, 0, y + h);
  g.addColorStop(0, `rgba(30,36,48,${dark})`);
  g.addColorStop(1, `rgba(10,13,20,${dark + 0.12})`);
  ctx.fillStyle = g;
  ctx.fill();
  ctx.lineWidth = 2.5;
  ctx.strokeStyle = accent;
  ctx.globalAlpha = 0.9;
  ctx.stroke();
  ctx.globalAlpha = 0.28;
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(x + 20, y + 2.5);
  ctx.lineTo(x + w - 20, y + 2.5);
  ctx.stroke();
  ctx.globalAlpha = 1;
}

const shorten = (s: string, n: number) => (s.length > n ? `${s.slice(0, n - 1)}…` : s);

/** File name of a path-like label, so "reading src/app/AppShell.tsx" shows "AppShell.tsx". */
export function labelTail(label: string): string {
  const clean = String(label || '').trim();
  if (!clean || /\s/.test(clean)) return clean;
  const parts = clean.split(/[\\/]/).filter(Boolean);
  return parts[parts.length - 1] || clean;
}

export function drawScreen(ctx: CanvasRenderingContext2D, kind: ScreenKind, accent: string, label: string, t: number) {
  const W = HOLO_W, H = HOLO_H;
  ctx.clearRect(0, 0, W, H);
  ctx.save();
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.textBaseline = 'middle';

  if (kind === 'doc') {
    // A page with a folded corner and the file label.
    const x = 44, y = 6, w = 168, h = 180, fold = 34;
    ctx.beginPath();
    ctx.moveTo(x + 16, y);
    ctx.lineTo(x + w - fold, y);
    ctx.lineTo(x + w, y + fold);
    ctx.arcTo(x + w, y + h, x, y + h, 16);
    ctx.arcTo(x, y + h, x, y, 16);
    ctx.arcTo(x, y, x + w, y, 16);
    ctx.closePath();
    const g = ctx.createLinearGradient(0, y, 0, y + h);
    g.addColorStop(0, 'rgba(30,36,48,0.6)');
    g.addColorStop(1, 'rgba(10,13,20,0.72)');
    ctx.fillStyle = g;
    ctx.fill();
    ctx.strokeStyle = accent;
    ctx.lineWidth = 2.5;
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(x + w - fold, y);
    ctx.lineTo(x + w - fold, y + fold);
    ctx.lineTo(x + w, y + fold);
    ctx.closePath();
    ctx.fillStyle = accent;
    ctx.globalAlpha = 0.55;
    ctx.fill();
    ctx.globalAlpha = 1;
    ctx.fillStyle = '#ffffff';
    ctx.font = '700 15px ui-sans-serif, system-ui, sans-serif';
    ctx.fillText(shorten(labelTail(label) || 'Document', 14), x + 16, y + 26);
    ctx.fillStyle = accent;
    const reading = (t * 0.9) % 6;
    for (let i = 0; i < 6; i += 1) {
      ctx.globalAlpha = Math.abs(i - reading) < 0.6 ? 1 : 0.42;
      roundRect(ctx, x + 16, y + 52 + i * 20, 136 - ((i * 37) % 56), 7, 3.5);
      ctx.fill();
    }
  } else if (kind === 'code') {
    card(ctx, 6, 6, W - 12, H - 12, accent);
    for (let i = 0; i < 3; i += 1) {
      ctx.fillStyle = ['#ff5f57', '#febc2e', '#28c840'][i];
      ctx.beginPath();
      ctx.arc(26 + i * 15, 26, 4.5, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.fillStyle = 'rgba(255,255,255,0.7)';
    ctx.font = '600 13px ui-monospace, monospace';
    ctx.fillText(shorten(labelTail(label) || 'code', 18), 78, 27);
    const typed = (t * 1.7) % 7;
    const lines = Math.min(6, Math.floor(typed));
    for (let i = 0; i <= lines && i < 6; i += 1) {
      const indent = [0, 16, 32, 32, 16, 0][i];
      const full = 64 + ((i * 41) % 96);
      const frac = i === lines ? Math.min(1, typed - lines) : 1;
      ctx.fillStyle = i % 3 === 1 ? '#ffffff' : accent;
      ctx.globalAlpha = i % 3 === 1 ? 0.55 : 0.85;
      roundRect(ctx, 24 + indent, 50 + i * 21, Math.max(6, full * frac), 8, 4);
      ctx.fill();
      if (i === lines && Math.floor(t * 3) % 2 === 0) {
        ctx.globalAlpha = 1;
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(24 + indent + full * frac + 4, 47 + i * 21, 3, 14);
      }
    }
  } else if (kind === 'tests') {
    card(ctx, 26, 6, W - 52, H - 12, accent);
    const passed = Math.floor(t * 1.25) % 5;
    for (let i = 0; i < 4; i += 1) {
      const y = 38 + i * 34;
      const done = i < passed;
      const running = i === passed;
      ctx.globalAlpha = done || running ? 0.9 : 0.35;
      ctx.fillStyle = accent;
      roundRect(ctx, 86, y - 4, 116 - ((i * 29) % 40), 8, 4);
      ctx.fill();
      ctx.lineWidth = 4;
      ctx.beginPath();
      if (done) {
        ctx.strokeStyle = '#30d158';
        ctx.moveTo(48, y); ctx.lineTo(55, y + 7); ctx.lineTo(68, y - 8);
      } else if (running) {
        ctx.strokeStyle = '#ffffff';
        const a = t * 6;
        ctx.arc(58, y, 8, a, a + Math.PI * 1.4);
      } else {
        ctx.strokeStyle = accent;
        ctx.arc(58, y, 7, 0, Math.PI * 2);
      }
      ctx.stroke();
    }
    ctx.globalAlpha = 0.25;
    ctx.fillStyle = '#ffffff';
    roundRect(ctx, 46, 170, 164, 5, 2.5);
    ctx.fill();
    ctx.globalAlpha = 1;
    ctx.fillStyle = '#30d158';
    roundRect(ctx, 46, 170, 164 * (passed / 4) + 0.01, 5, 2.5);
    ctx.fill();
  } else {
    card(ctx, 6, 14, W - 12, H - 28, accent, 0.82);
    ctx.font = '700 16px ui-monospace, monospace';
    ctx.fillStyle = accent;
    const cmd = shorten(String(label || '').replace(/\s+/g, ' ').trim() || 'run', 19);
    const shown = cmd.slice(0, Math.max(1, Math.floor((t * 9) % (cmd.length + 14))));
    ctx.fillText('›', 22, 44);
    ctx.fillStyle = '#ffffff';
    ctx.fillText(shown, 40, 44);
    if (Math.floor(t * 2.5) % 2 === 0) ctx.fillRect(42 + ctx.measureText(shown).width, 35, 9, 17);
    ctx.fillStyle = accent;
    for (let i = 0; i < 4; i += 1) {
      const row = (i + Math.floor(t * 1.4)) % 4;
      ctx.globalAlpha = 0.3 + 0.14 * row;
      roundRect(ctx, 22, 70 + i * 22, 70 + ((row * 53 + i * 31) % 130), 7, 3.5);
      ctx.fill();
    }
  }
  ctx.restore();
}

/** A 3 x 9 key deck. A few keys light as the robot types. */
export function drawDeck(ctx: CanvasRenderingContext2D, accent: string, t: number) {
  ctx.clearRect(0, 0, DECK_W, DECK_H);
  ctx.save();
  roundRect(ctx, 2, 2, DECK_W - 4, DECK_H - 4, 12);
  ctx.fillStyle = 'rgba(14,18,28,0.5)';
  ctx.fill();
  ctx.strokeStyle = accent;
  ctx.lineWidth = 2;
  ctx.globalAlpha = 0.8;
  ctx.stroke();
  const beat = Math.floor(t * 10);
  for (let row = 0; row < 3; row += 1) {
    for (let col = 0; col < 9; col += 1) {
      const lit = ((col * 7 + row * 13 + beat * 5) % 11) < 2;
      ctx.globalAlpha = lit ? 1 : 0.32;
      ctx.fillStyle = lit ? '#ffffff' : accent;
      roundRect(ctx, 11 + col * 19.2, 10 + row * 18.5, 15, 13, 3.5);
      ctx.fill();
    }
  }
  ctx.restore();
}
