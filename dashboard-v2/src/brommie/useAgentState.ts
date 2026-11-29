import { useEffect, useState } from 'react';
import { api, openEvents, routes } from '@/lib/api';
import { normaliseAgentState, type AgentState } from './model';

const EMPTY: AgentState = { agents: [], roles: [] };

/** Loads /api/agents, then follows `agent-state-updated` events. Closes the stream on unmount. */
export function useAgentState(): AgentState {
  const [state, setState] = useState<AgentState>(EMPTY);

  useEffect(() => {
    let alive = true;
    const load = () =>
      api
        .get<unknown>(routes.agents)
        .then((d) => alive && setState(normaliseAgentState(d)))
        .catch(() => undefined);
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
  }, []);

  return state;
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
