import { useCallback, useEffect, useRef, useState } from 'react';
import { api, openEvents, routes } from '@/lib/api';
import type { AgentState } from './crew';

export interface OfficeTicket {
  id: string; title: string; stage: string; po: number; stale: boolean; devops: boolean; sp: number | null; updated: string;
}
export interface OfficeData {
  generatedAt: string;
  tickets: OfficeTicket[];
  wiki: { pages: number; byStatus: Record<string, number>; unverified: number; recent: string[] };
  evolve: string[];
  rules: { name: string; lines: number }[];
  security: { repo: string; tiers: Record<string, number>; units: number; scannedAt: string }[];
}

export function useOffice() {
  const [data, setData] = useState<OfficeData | null>(null);
  const [agents, setAgents] = useState<AgentState | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const alive = useRef(true);
  const timer = useRef<number | undefined>(undefined);

  const load = useCallback(async () => {
    try {
      const d = await api.get<OfficeData>(routes.office);
      if (!alive.current) return;
      setData(d);
      setError(null);
    } catch (e) {
      if (alive.current) setError(e instanceof Error ? e.message : String(e));
    } finally {
      if (alive.current) setLoading(false);
    }
  }, []);

  const loadAgents = useCallback(async () => {
    try {
      const a = await api.get<AgentState>(routes.agents);
      if (alive.current) setAgents(a);
    } catch { /* the SSE stream fills it in */ }
  }, []);

  useEffect(() => {
    alive.current = true;
    void load();
    void loadAgents();
    const sse = openEvents({
      onMessage: (m) => {
        const msg = m as { type?: string; agentState?: AgentState } | null;
        if (!msg || typeof msg !== 'object') return;
        if (msg.type === 'agent-state-updated' && msg.agentState) setAgents(msg.agentState);
        else if (msg.type === 'connected') { void load(); void loadAgents(); }
        else if (msg.type === 'workspace-updated') {
          window.clearTimeout(timer.current);
          timer.current = window.setTimeout(() => void load(), 400);
        }
      },
    });
    return () => {
      alive.current = false;
      window.clearTimeout(timer.current);
      sse.close();
    };
  }, [load, loadAgents]);

  return { data, agents, error, loading, reload: load };
}
