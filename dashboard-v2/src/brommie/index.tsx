import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Hand } from 'lucide-react';
import { useAppearance } from '@/lib/appearance';
import { cn } from '@/lib/utils';
import { FALLBACK_ROLE, RITUAL_ACTIONS, selectTier, type Agent, type AgentRole } from './model';
import { Stage } from './Stage';
import { useAgentState, useDocumentHidden, useReducedMotion } from './useAgentState';

const MAX_SHOWN = 5;
const FULL = { width: 204, height: 216 };
const SIMPLE = { width: 136, height: 144 };
const LEAVE_MS = 650;

interface Pod {
  agent: Agent;
  leaving: boolean;
  /** 1 for a robot that arrives after the first load, so it opens from folded. */
  startFold: number;
}

/**
 * Brommie: the floating agent companion. One transparent React Three Fiber canvas per robot. The shell mounts
 * this when the Agent Bot toggle is on and unmounts it when off, which disposes every canvas and the event stream.
 */
export function Brommie() {
  const { theme } = useAppearance();
  const { agents, roles } = useAgentState();
  const hidden = useDocumentHidden();
  const reduceMotion = useReducedMotion();
  const frozen = useMemo(() => new URLSearchParams(window.location.search).get('robotFrozen') === '1', []);

  const [pods, setPods] = useState<Pod[]>([]);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [menuOpen, setMenuOpen] = useState(false);
  const [waves, setWaves] = useState<Record<string, number>>({});
  const [acks, setAcks] = useState<Record<string, number>>({});
  const loaded = useRef(false);
  const timers = useRef<number[]>([]);

  // Track arrivals and departures. A removed robot folds and fades for LEAVE_MS, then goes.
  useEffect(() => {
    setPods((prev) => {
      const byId = new Map(prev.map((p) => [p.agent.id, p]));
      const next: Pod[] = agents.map((a) => ({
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
    (a: Agent): AgentRole => roles.find((r) => r.id === a.role) || FALLBACK_ROLE,
    [roles],
  );

  const live = pods.filter((p) => !p.leaving);
  const selected = live.find((p) => p.agent.id === selectedId) || live.find((p) => p.agent.primary) || live[0];
  const shown = pods.slice(0, MAX_SHOWN + pods.filter((p) => p.leaving).length);
  const extra = Math.max(0, pods.length - shown.length);

  const wave = (id: string) => setWaves((w) => ({ ...w, [id]: (w[id] || 0) + 1 }));
  const onPodClick = (p: Pod) => {
    const same = selected?.agent.id === p.agent.id;
    setSelectedId(p.agent.id);
    setMenuOpen(same ? !menuOpen : true);
    if (p.agent.action && RITUAL_ACTIONS.includes(p.agent.action)) setAcks((a) => ({ ...a, [p.agent.id]: (a[p.agent.id] || 0) + 1 }));
    else wave(p.agent.id);
  };

  if (!pods.length) return null;
  const sel = selected?.agent;
  const selRole = sel ? roleOf(sel) : FALLBACK_ROLE;

  return (
    <div className="pointer-events-none fixed bottom-3 right-4 z-40 flex flex-col items-end gap-2" aria-label="Brommie agent companions">
      {menuOpen && sel && (
        <div className="glass-popover pointer-events-auto w-72 rounded-xl p-3 text-fg shadow-lg" role="dialog" aria-label={`${sel.name} details`}>
          <div className="flex items-center gap-2">
            <span className="status-dot" style={{ ['--c' as string]: `var(--${statusToken(sel)})` }} />
            <div className="min-w-0 flex-1">
              <div className="truncate text-sm font-semibold">{sel.name}</div>
              <div className="truncate text-xs text-muted">{selRole.label || selRole.shortName || sel.role}</div>
            </div>
            <button type="button" className="pill" onClick={() => wave(sel.id)} aria-label="Wave">
              <Hand className="size-3.5" /> Wave
            </button>
          </div>
          <dl className="mt-2 grid grid-cols-[auto_1fr] gap-x-3 gap-y-1 text-xs">
            <dt className="text-faint">State</dt>
            <dd>{sel.reconnecting ? 'reconnecting' : sel.runStatus || 'idle'} · {sel.activityState || 'idle'}</dd>
            {sel.action && (<><dt className="text-faint">Doing</dt><dd className="truncate">{sel.action}{sel.actionLabel ? `: ${sel.actionLabel}` : ''}</dd></>)}
            {sel.ticketId && (<><dt className="text-faint">Ticket</dt><dd>{sel.ticketId}</dd></>)}
          </dl>
          {sel.message && <p className="mt-2 line-clamp-3 text-xs text-muted">{sel.message}</p>}
        </div>
      )}
      <div className="flex flex-row-reverse flex-wrap items-end justify-end gap-1">
        {extra > 0 && <div className="glass-inset pointer-events-auto mb-2 rounded-full px-2 py-1 text-xs text-muted">+{extra}</div>}
        {shown.map((p, i) => {
          const a = p.agent;
          const isSel = !p.leaving && selected?.agent.id === a.id;
          const helper = Boolean(a.parentId);
          const tier = selectTier({ selected: isSel, helper, documentHidden: hidden, reduceMotion, frozen });
          const size = helper ? SIMPLE : FULL;
          const left = shown[i + 1]?.agent;
          return (
            <div
              key={a.id}
              className={cn(
                'pointer-events-auto transition-[opacity,transform] duration-300',
                p.leaving ? 'translate-y-4 opacity-0 delay-[350ms]' : 'opacity-100',
              )}
              title={`${a.name}${a.action ? ` · ${a.action}` : ''}`}
            >
              <Stage
                agent={a}
                accent={roleOf(a).accent || FALLBACK_ROLE.accent!}
                prop={roleOf(a).prop || FALLBACK_ROLE.prop!}
                theme={theme}
                tier={tier}
                quiet={reduceMotion}
                startFold={p.startFold}
                leaving={p.leaving}
                wave={waves[a.id] || 0}
                ack={acks[a.id] || 0}
                neighbourDir={left ? -1 : shown[i - 1] ? 1 : 0}
                width={size.width}
                height={size.height}
                onClick={() => onPodClick(p)}
              />
            </div>
          );
        })}
      </div>
    </div>
  );
}

function statusToken(a: Agent): string {
  if (a.runStatus === 'error') return 'red';
  if (a.runStatus === 'waiting' || a.reconnecting) return 'amber';
  if (a.runStatus === 'done') return 'green';
  if (a.runStatus === 'running') return 'accent';
  return 'grey';
}

export default Brommie;
