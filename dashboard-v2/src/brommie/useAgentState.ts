import { useEffect, useMemo, useState } from 'react';
import { api, openEvents, routes } from '@/lib/api';
import { normaliseAgentState, type AgentState } from './model';

const EMPTY: AgentState = { agents: [], roles: [], zones: [] };

/**
 * Loads /api/agents, then follows `agent-state-updated` events. Closes the stream on unmount.
 * `enabled: false` (bench mode) makes no request at all.
 */
export function useAgentState(enabled = true): AgentState & { loaded: boolean } {
  const [state, setState] = useState<AgentState>(EMPTY);
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    if (!enabled) return;
    let alive = true;
    const load = () =>
      api
        .get<unknown>(routes.agents)
        .then((d) => alive && setState(normaliseAgentState(d)))
        .catch(() => undefined)
        .finally(() => alive && setLoaded(true));
    load();
    const sse = openEvents({
      onMessage: (data) => {
        const msg = data as { type?: string; agentState?: unknown } | null;
        if (!msg || typeof msg !== 'object') return;
        if (msg.type === 'agent-state-updated' && msg.agentState) setState(normaliseAgentState(msg.agentState));
        else if (msg.type === 'connected') load();
      },
    });
    return () => {
      alive = false;
      sse.close();
    };
  }, [enabled]);

  return useMemo(() => ({ ...state, loaded }), [state, loaded]);
}

/** True while the tab is hidden. */
export function useDocumentHidden(): boolean {
  const [hidden, setHidden] = useState(() => typeof document !== 'undefined' && document.hidden);
  useEffect(() => {
    const on = () => setHidden(document.hidden);
    document.addEventListener('visibilitychange', on);
    return () => document.removeEventListener('visibilitychange', on);
  }, []);
  return hidden;
}

/** True when the user prefers reduced motion. */
export function useReducedMotion(): boolean {
  const [reduced, setReduced] = useState(() => typeof matchMedia !== 'undefined' && matchMedia('(prefers-reduced-motion: reduce)').matches);
  useEffect(() => {
    const mq = matchMedia('(prefers-reduced-motion: reduce)');
    const on = () => setReduced(mq.matches);
    mq.addEventListener('change', on);
    return () => mq.removeEventListener('change', on);
  }, []);
  return reduced;
}

/** Viewport size in CSS pixels, updated on resize. */
export function useViewport(): { w: number; h: number } {
  const [size, setSize] = useState(() => ({ w: window.innerWidth, h: window.innerHeight }));
  useEffect(() => {
    let raf = 0;
    const on = () => {
      cancelAnimationFrame(raf);
      raf = requestAnimationFrame(() => setSize({ w: window.innerWidth, h: window.innerHeight }));
    };
    window.addEventListener('resize', on);
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener('resize', on);
    };
  }, []);
  return size;
}
