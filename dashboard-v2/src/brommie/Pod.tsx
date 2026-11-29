import { memo, useEffect, useRef, useState, type KeyboardEvent as ReactKeyboardEvent, type PointerEvent as ReactPointerEvent } from 'react';
import { cn } from '@/lib/utils';
import { Bubble } from './Hud';
import { RITUAL_ACTIONS, isWorking, podSize, selectTier, statusOf, type Agent, type PodPos } from './model';
import { newControl } from './RobotMesh';
import { Stage, type StageHandle } from './Stage';

const DRAG_THRESHOLD_PX = 6;
const DOUBLE_TAP_MS = 320;
const BUBBLE_FRESH_MS = 7000;
const PET_WINDOW_MS = 1100;
const PET_MS = 1800;

export interface PodApi {
  wave(): void;
  trick(): void;
  focus(): void;
}

export interface PodProps {
  agent: Agent;
  leaving: boolean;
  startFold: number;
  pos: PodPos;
  accent: string;
  prop: string;
  theme: 'dark' | 'light';
  documentHidden: boolean;
  reduceMotion: boolean;
  frozen: boolean;
  neighbourDir: number;
  selected: boolean;
  cardOpen: boolean;
  bubbleShift: number;
  mood?: string;
  onTap: (id: string) => void;
  onDragStart: (id: string) => void;
  onMove: (id: string, pos: PodPos) => PodPos;
  onDrop: (id: string, pos: PodPos) => void;
  onOpenTicket: (ticketId: string) => void;
  register: (id: string, api: PodApi | null) => void;
}

interface Gesture {
  pointerId: number;
  startX: number;
  startY: number;
  lastX: number;
  lastY: number;
  lastAt: number;
  start: PodPos;
  pos: PodPos;
  moved: boolean;
  spin: boolean;
  button: number;
}

/**
 * One robot on the page: its canvas, its speech bubble and its gestures.
 *   click            select it and open its card (it waves, or pulses its lamp mid-ritual)
 *   double-click     a trick
 *   drag             move it; it banks into the move and glides to a stop
 *   shift or right drag   spin it in place; spin it enough and it gets dizzy
 *   rub the pointer over it   it likes that
 *   arrow keys       nudge it (Shift for bigger steps)
 */
function PodView(p: PodProps) {
  const { agent, pos } = p;
  const id = agent.id;
  const helper = Boolean(agent.parentId);
  const size = podSize(helper);
  const quiet = p.reduceMotion || p.frozen;

  const control = useRef(newControl());
  const stage = useRef<StageHandle>(null);
  const button = useRef<HTMLButtonElement>(null);
  const gesture = useRef<Gesture | null>(null);
  const glide = useRef(0);
  const lastTap = useRef(0);
  const pet = useRef({ dir: 0, x: 0, turns: [] as number[] });
  const latest = useRef(p);
  latest.current = p;

  const [hover, setHover] = useState(false);
  const [focused, setFocused] = useState(false);
  const [grabbing, setGrabbing] = useState(false);
  const [fresh, setFresh] = useState(false);

  const kick = () => stage.current?.kick();

  useEffect(() => {
    p.register(id, {
      wave: () => { control.current.wave += 1; kick(); },
      trick: () => { control.current.trick += 1; kick(); },
      focus: () => button.current?.focus(),
    });
    return () => p.register(id, null);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id, p.register]);

  useEffect(() => () => cancelAnimationFrame(glide.current), []);

  // The bubble speaks up when the message changes, then steps back.
  const working = isWorking(agent);
  useEffect(() => {
    if (!working || helper) { setFresh(false); return; }
    setFresh(true);
    const timer = window.setTimeout(() => setFresh(false), BUBBLE_FRESH_MS);
    return () => window.clearTimeout(timer);
  }, [agent.message, working, helper]);

  const stopGlide = () => {
    if (!glide.current) return;
    cancelAnimationFrame(glide.current);
    glide.current = 0;
    control.current.dragging = false;
    control.current.vx = 0;
    control.current.vy = 0;
    setGrabbing(false);
  };

  const tap = () => {
    const now = performance.now();
    if (now - lastTap.current < DOUBLE_TAP_MS) {
      // The second click of a double-click: a trick, and the card stays as the first click left it.
      lastTap.current = 0;
      control.current.trick += 1;
      kick();
      return;
    }
    lastTap.current = now;
    if (agent.action && RITUAL_ACTIONS.includes(agent.action)) control.current.ack += 1;
    else control.current.wave += 1;
    kick();
    latest.current.onTap(id);
  };

  const onPointerDown = (e: ReactPointerEvent<HTMLButtonElement>) => {
    if (p.leaving || (e.button !== 0 && e.button !== 2)) return;
    stopGlide();
    try { e.currentTarget.setPointerCapture(e.pointerId); } catch { /* the pointer is already gone */ }
    gesture.current = {
      pointerId: e.pointerId, startX: e.clientX, startY: e.clientY, lastX: e.clientX, lastY: e.clientY, lastAt: e.timeStamp,
      start: pos, pos, moved: false, spin: e.shiftKey || e.button === 2, button: e.button,
    };
    control.current.poke += 1;
    kick();
  };

  const onPointerMove = (e: ReactPointerEvent<HTMLButtonElement>) => {
    const g = gesture.current;
    const c = control.current;
    if (!g || g.pointerId !== e.pointerId) {
      // No button down: rubbing the pointer back and forth over the robot pets it.
      const dx = e.clientX - pet.current.x;
      if (Math.abs(dx) < 4) return;
      const dir = Math.sign(dx);
      pet.current.x = e.clientX;
      if (dir !== pet.current.dir) {
        pet.current.dir = dir;
        const turns = pet.current.turns.filter((at) => e.timeStamp - at < PET_WINDOW_MS);
        turns.push(e.timeStamp);
        pet.current.turns = turns;
        if (turns.length >= 4 && !quiet) { c.petUntil = performance.now() + PET_MS; pet.current.turns = []; kick(); }
      }
      return;
    }
    const stepX = e.clientX - g.lastX;
    const stepY = e.clientY - g.lastY;
    const frames = Math.max(0.25, (e.timeStamp - g.lastAt) / 16.7);
    g.lastX = e.clientX;
    g.lastY = e.clientY;
    g.lastAt = e.timeStamp;
    if (!g.moved && Math.hypot(e.clientX - g.startX, e.clientY - g.startY) >= DRAG_THRESHOLD_PX) {
      g.moved = true;
      if (g.spin) c.spinning = true;
      else { c.dragging = true; setGrabbing(true); latest.current.onDragStart(id); }
    }
    if (!g.moved) return;
    if (g.spin) c.spin += stepX * 0.014;
    else {
      g.pos = latest.current.onMove(id, { r: g.start.r - (e.clientX - g.startX), b: g.start.b - (e.clientY - g.startY) });
      c.vx = c.vx * 0.5 + (stepX / frames) * 0.5;
      c.vy = c.vy * 0.5 + (stepY / frames) * 0.5;
    }
    kick();
  };

  const finish = (e: ReactPointerEvent<HTMLButtonElement>, cancelled: boolean) => {
    const g = gesture.current;
    if (!g || g.pointerId !== e.pointerId) return;
    gesture.current = null;
    try { e.currentTarget.releasePointerCapture(e.pointerId); } catch { /* already released */ }
    const c = control.current;
    if (!g.moved) {
      if (!cancelled && g.button === 0) tap();
      return;
    }
    if (g.spin) { c.spinning = false; kick(); return; }
    // Let go while moving and the robot glides on, slowing to a stop.
    let vx = c.vx;
    let vy = c.vy;
    let at = g.pos;
    if (quiet || Math.hypot(vx, vy) < 3) {
      c.dragging = false; c.vx = 0; c.vy = 0;
      setGrabbing(false);
      latest.current.onDrop(id, at);
      kick();
      return;
    }
    const slide = () => {
      vx *= 0.9;
      vy *= 0.9;
      const next = latest.current.onMove(id, { r: at.r - vx, b: at.b - vy });
      const stuck = next.r === at.r && next.b === at.b;
      at = next;
      c.vx = vx;
      c.vy = vy;
      if (stuck || Math.hypot(vx, vy) < 0.5) {
        glide.current = 0;
        c.dragging = false; c.vx = 0; c.vy = 0;
        setGrabbing(false);
        latest.current.onDrop(id, at);
        return;
      }
      glide.current = requestAnimationFrame(slide);
    };
    glide.current = requestAnimationFrame(slide);
  };

  const onKeyDown = (e: ReactKeyboardEvent<HTMLButtonElement>) => {
    const stepBy = e.shiftKey ? 96 : 24;
    const move: Record<string, [number, number]> = {
      ArrowLeft: [stepBy, 0], ArrowRight: [-stepBy, 0], ArrowUp: [0, stepBy], ArrowDown: [0, -stepBy],
    };
    const d = move[e.key];
    if (!d) return;
    e.preventDefault();
    stopGlide();
    latest.current.onDragStart(id);
    latest.current.onDrop(id, latest.current.onMove(id, { r: pos.r + d[0], b: pos.b + d[1] }));
  };

  const flagged = ['waiting', 'error', 'reconnecting'].includes(statusOf(agent));
  const active = p.selected && p.cardOpen;
  const bubbleOn = !p.leaving && !grabbing && !active && (hover || focused || flagged || fresh);
  const tier = selectTier({
    selected: active || hover || grabbing,
    helper,
    documentHidden: p.documentHidden,
    reduceMotion: p.reduceMotion,
    frozen: p.frozen,
  });

  return (
    <div
      data-brommie-pod={id}
      className={cn(
        'fixed select-none',
        grabbing ? 'z-[45]' : 'z-40',
        p.leaving ? 'pointer-events-none opacity-0' : 'opacity-100',
      )}
      style={{
        right: pos.r, bottom: pos.b, width: size.width, height: size.height,
        // The pod follows the pointer exactly while it is held; otherwise it slides when the dock re-flows.
        transition: quiet
          ? 'none'
          : `opacity 300ms ease ${p.leaving ? '350ms' : '0ms'}${grabbing ? '' : ', right 380ms cubic-bezier(.2,.8,.2,1), bottom 380ms cubic-bezier(.2,.8,.2,1)'}`,
      }}
    >
      <Bubble agent={agent} accent={p.accent} visible={bubbleOn} shift={p.bubbleShift} quiet={quiet} onOpenTicket={p.onOpenTicket} />
      {/* The robot leans in a little when it has your attention. */}
      <div
        className="pointer-events-none origin-bottom"
        style={{
          transform: `scale(${!quiet && !p.leaving && (hover || active || grabbing) ? 1.045 : 1})`,
          transition: quiet ? 'none' : 'transform 260ms cubic-bezier(.2,.8,.2,1)',
        }}
      >
      <Stage
        ref={stage}
        agent={agent}
        accent={p.accent}
        prop={p.prop}
        theme={p.theme}
        tier={tier}
        helper={helper}
        quiet={quiet}
        startFold={p.startFold}
        leaving={p.leaving}
        neighbourDir={p.neighbourDir}
        width={size.width}
        height={size.height}
        control={control}
        mood={p.mood}
      />
      </div>
      {/* The hit area covers the robot, not the whole canvas, so the page under its corners stays clickable. */}
      <button
        ref={button}
        type="button"
        className={cn('absolute rounded-[36%] bg-transparent', grabbing ? 'cursor-grabbing' : 'cursor-grab')}
        style={{ left: '19%', right: '19%', top: '5%', bottom: '3%', touchAction: 'none' }}
        aria-label={`${agent.name}: ${agent.message || 'Standing by'}`}
        aria-haspopup="dialog"
        aria-expanded={active}
        title="Click for details · Double-click for a trick · Drag to move · Shift+drag to spin"
        tabIndex={p.leaving ? -1 : 0}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={(e) => finish(e, false)}
        onPointerCancel={(e) => finish(e, true)}
        onPointerEnter={() => { setHover(true); control.current.hover = true; }}
        onPointerLeave={() => { setHover(false); control.current.hover = false; pet.current.turns = []; }}
        onFocus={(e) => setFocused(e.currentTarget.matches(':focus-visible'))}
        onBlur={() => setFocused(false)}
        onContextMenu={(e) => e.preventDefault()}
        onClick={(e) => { if (e.detail === 0) tap(); }}
        onKeyDown={onKeyDown}
      />
    </div>
  );
}

export const Pod = memo(PodView);
