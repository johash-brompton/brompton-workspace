// Drag handles that resize the Tickets and Documents side panels: the list on
// the left and the detail rail on the right. Widths are shared by both views
// and kept per browser in localStorage. Double-click a handle to reset it.

export const PANE_LIMITS = {
  list: { min: 220, max: 560 },
  rail: { min: 240, max: 560 },
};

// The document pane between the two side panels never shrinks below this.
export const MIN_DOCUMENT_WIDTH = 420;
export const KEY_STEP = 16;
export const STORAGE_KEY = 'brompton-dashboard-pane-widths';

const CSS_VAR = { list: '--list-w', rail: '--rail-w' };

/** Clamp a requested width to the pane's limits and to the room the document pane leaves. */
export function clampPaneWidth(pane, px, { gridWidth = Infinity, otherWidth = 0 } = {}) {
  const { min, max } = PANE_LIMITS[pane];
  const room = gridWidth - otherWidth - MIN_DOCUMENT_WIDTH;
  return Math.round(Math.max(min, Math.min(max, room, px)));
}

/** Read saved widths, dropping anything that is not a number inside the pane's limits. */
export function parseStoredWidths(raw) {
  let parsed;
  try {
    parsed = JSON.parse(raw || '{}');
  } catch {
    return {};
  }
  const out = {};
  for (const pane of Object.keys(PANE_LIMITS)) {
    const v = parsed?.[pane];
    const { min, max } = PANE_LIMITS[pane];
    if (Number.isFinite(v) && v >= min && v <= max) out[pane] = Math.round(v);
  }
  return out;
}

function readStored() {
  try {
    return parseStoredWidths(localStorage.getItem(STORAGE_KEY));
  } catch {
    return {};
  }
}

function writeStored(widths) {
  try {
    if (Object.keys(widths).length) localStorage.setItem(STORAGE_KEY, JSON.stringify(widths));
    else localStorage.removeItem(STORAGE_KEY);
  } catch {
    // Private window or blocked storage: the width still applies until reload.
  }
}

function initPaneResize() {
  const grids = [...document.querySelectorAll('#view-tickets .workbench-grid, #view-wiki .workbench-grid')];
  if (!grids.length) return;
  const widths = readStored();

  const paneEl = (grid, pane) => grid.querySelector(pane === 'list' ? ':scope > .ticket-sidebar' : ':scope > .detail-rail');
  const shownWidth = (grid, pane) => {
    const el = paneEl(grid, pane);
    if (!el || getComputedStyle(el).display === 'none') return 0;
    return el.getBoundingClientRect().width;
  };
  const other = (pane) => (pane === 'list' ? 'rail' : 'list');

  function apply(pane, px) {
    for (const grid of grids) {
      if (px == null) grid.style.removeProperty(CSS_VAR[pane]);
      else grid.style.setProperty(CSS_VAR[pane], `${px}px`);
    }
    for (const handle of document.querySelectorAll(`.pane-resizer[data-pane="${pane}"]`)) {
      const grid = handle.parentElement;
      handle.setAttribute('aria-valuenow', String(Math.round(px ?? shownWidth(grid, pane))));
    }
  }

  function setWidth(grid, pane, requested, { save = true } = {}) {
    const px = clampPaneWidth(pane, requested, {
      gridWidth: grid.getBoundingClientRect().width,
      otherWidth: shownWidth(grid, other(pane)),
    });
    apply(pane, px);
    if (save) {
      widths[pane] = px;
      writeStored(widths);
    }
    return px;
  }

  function reset(pane) {
    delete widths[pane];
    writeStored(widths);
    apply(pane, null);
  }

  for (const grid of grids) {
    for (const pane of ['list', 'rail']) {
      if (!paneEl(grid, pane)) continue;
      const handle = document.createElement('div');
      handle.className = 'pane-resizer';
      handle.dataset.pane = pane;
      handle.tabIndex = 0;
      handle.setAttribute('role', 'separator');
      handle.setAttribute('aria-orientation', 'vertical');
      handle.setAttribute('aria-label', pane === 'list' ? 'Resize list panel' : 'Resize details panel');
      handle.setAttribute('aria-valuemin', String(PANE_LIMITS[pane].min));
      handle.setAttribute('aria-valuemax', String(PANE_LIMITS[pane].max));
      handle.title = 'Drag to resize. Double-click to reset.';
      grid.appendChild(handle);

      handle.addEventListener('pointerdown', (e) => {
        if (e.button !== 0) return;
        e.preventDefault();
        handle.setPointerCapture(e.pointerId);
        handle.classList.add('dragging');
        document.body.classList.add('is-resizing-panes');
        const rect = grid.getBoundingClientRect();
        const move = (ev) => {
          const requested = pane === 'list' ? ev.clientX - rect.left : rect.right - ev.clientX;
          setWidth(grid, pane, requested, { save: false });
        };
        const stop = () => {
          handle.removeEventListener('pointermove', move);
          handle.removeEventListener('pointerup', stop);
          handle.removeEventListener('pointercancel', stop);
          handle.classList.remove('dragging');
          document.body.classList.remove('is-resizing-panes');
          widths[pane] = Math.round(shownWidth(grid, pane));
          writeStored(widths);
        };
        handle.addEventListener('pointermove', move);
        handle.addEventListener('pointerup', stop);
        handle.addEventListener('pointercancel', stop);
      });

      handle.addEventListener('dblclick', () => reset(pane));

      handle.addEventListener('keydown', (e) => {
        if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return;
        e.preventDefault();
        const step = e.shiftKey ? KEY_STEP * 3 : KEY_STEP;
        // The list grows to the right; the rail grows to the left.
        const grow = (e.key === 'ArrowRight') === (pane === 'list');
        setWidth(grid, pane, shownWidth(grid, pane) + (grow ? step : -step));
      });
    }
  }

  for (const pane of Object.keys(widths)) apply(pane, widths[pane]);

  // When the window shrinks, keep the document pane readable without losing the saved preference.
  let frame = 0;
  window.addEventListener('resize', () => {
    cancelAnimationFrame(frame);
    frame = requestAnimationFrame(() => {
      const grid = grids.find((g) => g.getBoundingClientRect().width > 0);
      if (!grid) return;
      for (const pane of Object.keys(widths)) setWidth(grid, pane, widths[pane], { save: false });
    });
  });
}

if (typeof document !== 'undefined') {
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', initPaneResize);
  else initPaneResize();
}
