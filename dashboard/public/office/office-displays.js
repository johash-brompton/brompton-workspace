// Agent Office canvas boards (DASH-1): every screen, board and hologram panel is a canvas texture,
// repainted when the theme changes or the data changes.

export const UI = { green: '#22c55e', amber: '#f0b429', red: '#f05252', blue: '#8ea6ff', brand: '#002fa7' };

export const F = (wt, px, mono = false) =>
  `${wt} ${Math.round(px)}px ${mono ? '"Cascadia Code", Consolas, monospace' : '"Segoe UI", Inter, system-ui, sans-serif'}`;

/** Shortens text with an ellipsis until it fits `max` pixels. */
export function fit(g, text, max) {
  if (g.measureText(text).width <= max) return text;
  let t = text;
  while (t.length > 1 && g.measureText(t + '…').width > max) t = t.slice(0, -1);
  return t + '…';
}

export function roundRect(g, x, y, w, h, r, fill, stroke) {
  g.beginPath();
  g.roundRect(x, y, w, h, r);
  if (fill) { g.fillStyle = fill; g.fill(); }
  if (stroke) { g.strokeStyle = stroke; g.lineWidth = 2; g.stroke(); }
}

// Dark glass screen background, the same in both themes (screens are screens).
export function screenBg(g, w, h, title, count, accent = UI.blue) {
  const grd = g.createLinearGradient(0, 0, 0, h);
  grd.addColorStop(0, '#12161d');
  grd.addColorStop(1, '#0b0d11');
  g.fillStyle = grd;
  g.fillRect(0, 0, w, h);
  g.fillStyle = accent;
  g.fillRect(0, 0, w, 4);
  if (title) {
    g.letterSpacing = '3px'; g.font = F(600, h * 0.06); g.fillStyle = '#b4bac4';
    g.fillText(title, w * 0.045, h * 0.13);
    g.letterSpacing = '0px';
    if (count !== undefined) {
      g.font = F(600, h * 0.1); g.fillStyle = '#f2f4f7'; g.textAlign = 'right';
      g.fillText(String(count), w * 0.955, h * 0.15); g.textAlign = 'left';
    }
  }
}

export function ticketChip(g, x, y, w, h, t, { accent = UI.blue, sub = true, hit, focused = false } = {}) {
  hit?.(x, y, w, h, { ticket: t.id });
  roundRect(g, x, y, w, h, h * 0.18, focused ? 'rgba(142,166,255,0.16)' : 'rgba(255,255,255,0.045)', 'rgba(255,255,255,0.08)');
  if (focused) { g.save(); g.strokeStyle = UI.blue; g.lineWidth = Math.max(3, h * 0.06); g.beginPath(); g.roundRect(x, y, w, h, h * 0.18); g.stroke(); g.restore(); } // a Brommie is working on this ticket
  g.fillStyle = accent; g.fillRect(x, y + h * 0.18, 4, h * 0.64);
  g.font = F(600, h * 0.34, true); g.fillStyle = '#f2f4f7';
  g.fillText(t.id, x + h * 0.25, y + h * (sub ? 0.42 : 0.62));
  if (sub) { g.font = F(400, h * 0.24); g.fillStyle = '#8b939f'; g.fillText(fit(g, t.title, w - h * 0.4), x + h * 0.25, y + h * 0.78); }
}

export function badge(g, x, y, text, color, size) {
  g.font = F(700, size);
  const w = g.measureText(text).width + size * 0.9;
  roundRect(g, x - w, y - size * 1.05, w, size * 1.4, size * 0.7, color);
  g.fillStyle = '#0b0d10'; g.fillText(text, x - w + size * 0.45, y);
}

/**
 * Registry of canvas textures. `display()` returns a texture whose painter runs again on `redrawAll()`
 * (a theme change). `slices` names the board data the painter reads (office-data.js `SLICES`), so
 * `redrawSlices()` repaints only the boards whose data changed.
 */
export function createDisplays(THREE, maxAniso = 1) {
  const list = [];
  const byTex = new Map();
  function display(w, h, pxPerUnit, paint, slices = [], link = null) {
    const c = document.createElement('canvas');
    c.width = Math.round(w * pxPerUnit);
    c.height = Math.round(h * pxPerUnit);
    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = maxAniso;
    const d = {
      tex,
      slices,
      link, // where a click on the board goes when it hits no region
      regions: [],
      redraw() {
        const g = c.getContext('2d');
        g.setTransform(1, 0, 0, 1, 0, 0);
        g.clearRect(0, 0, c.width, c.height);
        d.regions = [];
        // A painter calls hit(x, y, w, h, link) for anything clickable it draws, in canvas pixels.
        paint(g, c.width, c.height, (x, y, rw, rh, to) => d.regions.push({ x, y, w: rw, h: rh, link: to }));
        tex.needsUpdate = true;
      },
    };
    d.redraw();
    list.push(d);
    byTex.set(tex, d);
    return tex;
  }
  function radialTex() {
    const c = document.createElement('canvas');
    c.width = c.height = 128;
    const g = c.getContext('2d');
    const r = g.createRadialGradient(64, 64, 0, 64, 64, 64);
    r.addColorStop(0, 'rgba(255,255,255,1)');
    r.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = r; g.fillRect(0, 0, 128, 128);
    return new THREE.CanvasTexture(c);
  }
  return {
    display,
    radial: radialTex(),
    redrawAll() { for (const d of list) d.redraw(); },
    /** The link under texture coordinates (u, v) of a board, or the board's own link, or null. */
    linkAt(tex, u, v) {
      const d = byTex.get(tex);
      if (!d) return null;
      return regionAt(d.regions, u * tex.image.width, (1 - v) * tex.image.height) || d.link;
    },
    /** Repaints the boards that read any of `changed`; returns how many it repainted. */
    redrawSlices(changed) {
      const set = new Set(changed);
      let n = 0;
      for (const d of list) if (d.slices.some((k) => set.has(k))) { d.redraw(); n++; }
      return n;
    },
    dispose() { for (const d of list) d.tex.dispose(); list.length = 0; },
  };
}

/** The link of the last-drawn region containing canvas point (x, y), or null. Later regions sit on top. */
export function regionAt(regions, x, y) {
  for (let i = regions.length - 1; i >= 0; i--) {
    const r = regions[i];
    if (x >= r.x && x <= r.x + r.w && y >= r.y && y <= r.y + r.h) return r.link;
  }
  return null;
}

// Ink on the boards. Screens are dark in both themes; paper boards are light.
export const SCREEN_BG = ['#12161d', '#0b0d11'];
export const INK = { title: '#b4bac4', strong: '#f2f4f7', soft: '#8b939f', muted: '#8590a0' };
export const PAPER_INK = { body: '#4b5462', strong: '#12161c', warn: '#8a5a00' };
