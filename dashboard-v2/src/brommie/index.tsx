import { useCallback, useEffect, useMemo, useRef, useState, type CSSProperties } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAppearance } from '@/lib/appearance';
import { Card } from './Hud';
import {
  FALLBACK_ROLE, STATUS_LABELS, clampPos, dockLayout, dockOrder, podSize, statusOf,
  type Agent, type AgentRole, type PodPos,
} from './model';
import { Pod, type PodApi } from './Pod';
import { benchState, previewAgent, readPreviewConfig, usePreviewName } from './preview';
import { useAgentState, useDocumentHidden, useReducedMotion, useViewport } from './useAgentState';

const MAX_SHOWN = 5;
const LEAVE_MS = 650;
const SPOTS_KEY = 'dash.brommie.spots';
const CARD_W = 328;
const CARD_MAX_H = 460;

interface PodEntry {
  agent: Agent;
  leaving: boolean;
  /** 1 for a robot that arrives after the first load, so it opens from folded. */
  startFold: number;
}

function loadSpots(): Record<string, PodPos> {
  try {
    const raw = JSON.parse(localStorage.getItem(SPOTS_KEY) || '{}') as Record<string, Partial<PodPos>>;
    const out: Record<string, PodPos> = {};
    for (const [id, p] of Object.entries(raw || {})) {
      if (p && Number.isFinite(p.r) && Number.isFinite(p.b)) out[id] = { r: Number(p.r), b: Number(p.b) };
    }
    return out;
  } catch {
    return {};
  }
}

function saveSpots(spots: Record<string, PodPos>) {
  try {
    localStorage.setItem(SPOTS_KEY, JSON.stringify(spots));
  } catch {
    /* private mode or a full store: the spot simply is not remembered */
  }
}

/**
 * Brommie: the floating agent companions, one per live chat, bot run or helper.
 *
 * Each robot is its own transparent React Three Fiber canvas (RobotMesh in Stage), wrapped in a Pod that owns the
 * speech bubble and the gestures. This component owns the squad: who is on screen, where each one stands (a
 * bottom-right dock, or wherever the developer dragged it), which one is selected, and the control card.
 * The shell mounts it when the Agent Bot toggle is on and unmounts it when off, which disposes every canvas and
 * closes the event stream.
 */
export function Brommie() {
  const { theme } = useAppearance();
  const navigate = useNavigate();
  const config = useMemo(readPreviewConfig, []);
  const liveState = useAgentState(config.bench === 0);
  const previewName = usePreviewName(config);
  const hidden = useDocumentHidden();
  const reduceMotion = useReducedMotion();
  const viewport = useViewport();

  // Bench replaces the live squad; a preview with nobody on screen borrows one bench robot to show the pose on.
  const state = useMemo(() => {
    if (config.bench > 0) return benchState(config.bench);
    if (previewName && liveState.loaded && !liveState.agents.length) return benchState(1);
    return liveState;
  }, [config.bench, previewName, liveState]);
  const agents = useMemo(() => dockOrder(state.agents), [state.agents]);

  const [pods, setPods] = useState<PodEntry[]>([]);
  const [spots, setSpots] = useState<Record<string, PodPos>>(loadSpots);
  const [dragging, setDragging] = useState<{ id: string; pos: PodPos } | null>(null);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [cardOpen, setCardOpen] = useState(false);
  const loaded = useRef(false);
  const timers = useRef<number[]>([]);
  const apis = useRef(new Map<string, PodApi>());

  // Track arrivals and departures. A removed robot folds and fades for LEAVE_MS, then goes.
  useEffect(() => {
    setPods((prev) => {
      const byId = new Map(prev.map((p) => [p.agent.id, p]));
      const next: PodEntry[] = agents.map((a) => ({
        agent: a,
        leaving: false,
        startFold: byId.get(a.id)?.startFold ?? (loaded.current && !reduceMotion ? 1 : 0),
      }));
      const nowIds = new Set(agents.map((a) => a.id));
      for (const p of prev) {
        if (nowIds.has(p.agent.id)) continue;
        if (reduceMotion || hidden) continue;
        next.push({ ...p, leaving: true });
        if (!p.leaving) {
          const id = window.setTimeout(() => setPods((cur) => cur.filter((c) => !(c.leaving && c.agent.id === p.agent.id))), LEAVE_MS);
          timers.current.push(id);
        }
      }
      return next;
    });
    if (agents.length) loaded.current = true;
  }, [agents, reduceMotion, hidden]);

  useEffect(() => () => timers.current.forEach((t) => window.clearTimeout(t)), []);

  const roleOf = useCallback(
    (a: Agent): AgentRole => state.roles.find((r) => r.id === a.role) || FALLBACK_ROLE,
    [state.roles],
  );
  const accentOf = useCallback((a: Agent) => roleOf(a).accent || FALLBACK_ROLE.accent!, [roleOf]);

  const live = pods.filter((p) => !p.leaving);
  const shownLive = live.slice(0, MAX_SHOWN);
  const shown = [...shownLive, ...pods.filter((p) => p.leaving)];
  const extra = live.length - shownLive.length;
  const selected = shownLive.find((p) => p.agent.id === selectedId) || shownLive.find((p) => p.agent.primary) || shownLive[0];
  const selId = selected?.agent.id;

  /* ---- where everybody stands ---- */
  const lastLayout = useRef<Record<string, PodPos>>({});
  const layout = useMemo(() => {
    const base = dockLayout(
      shownLive.map((p) => ({ id: p.agent.id, helper: Boolean(p.agent.parentId) })),
      spots,
      viewport.w,
      viewport.h,
    );
    if (dragging && base[dragging.id]) base[dragging.id] = dragging.pos;
    // A leaving robot folds up where it stood; it takes no dock cell.
    for (const p of shown) {
      if (!p.leaving) continue;
      const helper = Boolean(p.agent.parentId);
      base[p.agent.id] = clampPos(lastLayout.current[p.agent.id] || { r: 14, b: 10 }, helper, viewport.w, viewport.h);
    }
    lastLayout.current = base;
    return base;
    // `shown` is rebuilt every render; its ids and helper flags are what matter.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [shown.map((p) => `${p.agent.id}:${p.agent.parentId ? 1 : 0}:${p.leaving ? 1 : 0}`).join('|'), spots, viewport.w, viewport.h, dragging]);

  const centre = (id: string, helper: boolean) => {
    const pos = layout[id];
    const size = podSize(helper);
    return pos ? { x: viewport.w - pos.r - size.width / 2, y: viewport.h - pos.b - size.height / 2 } : null;
  };

  /* ---- callbacks for the pods: stable, reading the latest values through a ref ---- */
  const latest = useRef({ viewport, selId, cardOpen, spots, pods });
  latest.current = { viewport, selId, cardOpen, spots, pods };

  const helperOf = (id: string) => Boolean(latest.current.pods.find((p) => p.agent.id === id)?.agent.parentId);

  const onTap = useCallback((id: string) => {
    const same = latest.current.selId === id;
    setSelectedId(id);
    setCardOpen(same ? !latest.current.cardOpen : true);
  }, []);
  const onDragStart = useCallback((id: string) => {
    setCardOpen(false);
    setSelectedId(id);
  }, []);
  const onMove = useCallback((id: string, pos: PodPos) => {
    const { viewport: v } = latest.current;
    const next = clampPos(pos, helperOf(id), v.w, v.h);
    setDragging({ id, pos: next });
    return next;
  }, []);
  const onDrop = useCallback((id: string, pos: PodPos) => {
    setDragging(null);
    setSpots((cur) => {
      // Keep spots only for robots still around, so the store does not grow with every past chat.
      const keep = new Set(latest.current.pods.map((p) => p.agent.id));
      const next: Record<string, PodPos> = {};
      for (const [key, value] of Object.entries(cur)) if (keep.has(key)) next[key] = value;
      next[id] = pos;
      saveSpots(next);
      return next;
    });
  }, []);
  const resetSpot = useCallback((id: string) => {
    setSpots((cur) => {
      const next = { ...cur };
      delete next[id];
      saveSpots(next);
      return next;
    });
  }, []);
  const onOpenTicket = useCallback((ticketId: string) => {
    setCardOpen(false);
    navigate(`/tickets/${encodeURIComponent(ticketId)}`);
  }, [navigate]);
  const register = useCallback((id: string, api: PodApi | null) => {
    if (api) apis.current.set(id, api);
    else apis.current.delete(id);
  }, []);

  /* ---- the card closes on Esc or a click outside every robot ---- */
  useEffect(() => {
    if (!cardOpen) return;
    const onDown = (e: PointerEvent) => {
      const inside = e.composedPath().some((n) => n instanceof Element && (n.hasAttribute('data-brommie-card') || n.hasAttribute('data-brommie-pod')));
      if (!inside) setCardOpen(false);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      setCardOpen(false);
      const id = latest.current.selId;
      if (id) apis.current.get(id)?.focus();
    };
    document.addEventListener('pointerdown', onDown);
    window.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('pointerdown', onDown);
      window.removeEventListener('keydown', onKey);
    };
  }, [cardOpen]);

  // The selected robot left: close its card.
  useEffect(() => {
    if (cardOpen && !selId) setCardOpen(false);
  }, [cardOpen, selId]);

  if (!pods.length) return null;

  const view = (entry: PodEntry) => (previewName ? previewAgent(entry.agent, previewName) : { agent: entry.agent, mood: undefined });
  const selView = selected ? view(selected) : null;
  const sel = selView?.agent;

  /* ---- card placement: above the robot, or beside it when there is no room above ---- */
  let cardStyle: CSSProperties = {};
  if (sel && layout[sel.id]) {
    const pos = layout[sel.id];
    const size = podSize(Boolean(sel.parentId));
    const maxH = Math.min(CARD_MAX_H, viewport.h - 24);
    const above = viewport.h - (pos.b + size.height) - 12;
    const fitsX = (r: number) => Math.max(8, Math.min(r, viewport.w - CARD_W - 8));
    if (above >= 300) {
      cardStyle = { right: fitsX(pos.r + size.width / 2 - CARD_W / 2), bottom: pos.b + size.height - 4, maxHeight: Math.min(maxH, above) };
    } else {
      const leftSide = pos.r + size.width + 4;
      const right = leftSide + CARD_W + 8 <= viewport.w ? leftSide : Math.max(8, pos.r - CARD_W - 4);
      cardStyle = { right, bottom: Math.max(8, Math.min(pos.b, viewport.h - maxH - 12)), maxHeight: maxH };
    }
  }

  const tethers = shownLive
    .map((p) => {
      const parentId = p.agent.parentId;
      const parent = parentId ? shownLive.find((x) => x.agent.id === parentId) : null;
      if (!parent) return null;
      const a = centre(p.agent.id, true);
      const b = centre(parent.agent.id, Boolean(parent.agent.parentId));
      return a && b ? { id: p.agent.id, a, b, color: accentOf(p.agent) } : null;
    })
    .filter((x): x is NonNullable<typeof x> => x !== null);

  const liveText = sel ? `${sel.name}. ${STATUS_LABELS[statusOf(sel)] || 'Standing by'}. ${sel.message || ''}` : '';

  return (
    <div aria-label="Brommie agent companions">
      <p className="sr-only" aria-live="polite">{liveText}</p>

      {tethers.length > 0 && (
        <svg className="pointer-events-none fixed inset-0 z-[39] size-full" aria-hidden="true">
          {tethers.map((t) => (
            <line
              key={t.id}
              x1={t.a.x} y1={t.a.y + 16} x2={t.b.x} y2={t.b.y + 24}
              stroke={t.color} strokeOpacity={0.45} strokeWidth={1.5} strokeDasharray="2 6" strokeLinecap="round"
            />
          ))}
        </svg>
      )}

      {shown.map((entry) => {
        const { agent, mood } = view(entry);
        const pos = layout[agent.id];
        if (!pos) return null;
        const helper = Boolean(agent.parentId);
        const me = centre(agent.id, helper);
        // Which side the nearest other robot is on, for the idle glance.
        let neighbourDir = 0;
        let best = Infinity;
        for (const other of shownLive) {
          if (other.agent.id === agent.id || !me) continue;
          const c = centre(other.agent.id, Boolean(other.agent.parentId));
          if (!c) continue;
          const d = Math.hypot(c.x - me.x, c.y - me.y);
          if (d < best) { best = d; neighbourDir = Math.sign(c.x - me.x); }
        }
        // Keep the bubble (up to 224 px wide) inside the viewport.
        const half = 112;
        const cx = me ? me.x : 0;
        const bubbleShift = Math.round(Math.max(8 + half - cx, Math.min(0, viewport.w - 8 - half - cx)));
        const role = roleOf(agent);
        return (
          <Pod
            key={agent.id}
            agent={agent}
            leaving={entry.leaving}
            startFold={entry.startFold}
            pos={pos}
            accent={role.accent || FALLBACK_ROLE.accent!}
            prop={role.prop || FALLBACK_ROLE.prop!}
            theme={theme}
            documentHidden={hidden}
            reduceMotion={reduceMotion}
            frozen={config.frozen}
            neighbourDir={neighbourDir}
            selected={!entry.leaving && selId === agent.id}
            cardOpen={cardOpen}
            bubbleShift={bubbleShift}
            mood={mood}
            onTap={onTap}
            onDragStart={onDragStart}
            onMove={onMove}
            onDrop={onDrop}
            onOpenTicket={onOpenTicket}
            register={register}
          />
        );
      })}

      {extra > 0 && (
        <div className="glass-popover pointer-events-none fixed bottom-1 right-1.5 z-40 rounded-full px-2 py-0.5 text-[11px] text-muted" title={`${extra} more not shown`}>
          +{extra}
        </div>
      )}

      {cardOpen && sel && (
        <Card
          agent={sel}
          role={roleOf(sel)}
          zone={state.zones.find((z) => z.id === sel.zone)}
          accent={accentOf(sel)}
          roster={shownLive.map((p) => ({ agent: p.agent, accent: accentOf(p.agent) }))}
          style={cardStyle}
          moved={Boolean(spots[sel.id])}
          onClose={() => setCardOpen(false)}
          onSelect={(id) => { setSelectedId(id); apis.current.get(id)?.wave(); }}
          onWave={() => apis.current.get(sel.id)?.wave()}
          onTrick={() => apis.current.get(sel.id)?.trick()}
          onResetSpot={() => resetSpot(sel.id)}
          onOpenTicket={onOpenTicket}
        />
      )}
    </div>
  );
}

export default Brommie;
