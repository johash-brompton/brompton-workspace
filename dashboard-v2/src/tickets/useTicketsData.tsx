import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react';
import { api, ApiError, openEvents, routes } from '@/lib/api';
import type { ArtifactKey, Json, Overview } from './model';
import { ARTIFACT_FILENAMES } from './model';

/* ------------------------------------------------------------------ tiny toast (no shared one exists) */

export function useToast() {
  const [msg, setMsg] = useState('');
  const timer = useRef<number | undefined>(undefined);
  const toast = useCallback((m: string) => {
    setMsg(m);
    window.clearTimeout(timer.current);
    timer.current = window.setTimeout(() => setMsg(''), 2600);
  }, []);
  useEffect(() => () => window.clearTimeout(timer.current), []);
  const node: ReactNode = msg ? (
    <div role="status" aria-live="polite" className="glass-popover pointer-events-none fixed bottom-5 left-1/2 z-[60] -translate-x-1/2 rounded-full px-4 py-2 text-[13px] text-fg">
      {msg}
    </div>
  ) : null;
  return { toast, node };
}

const errText = (e: unknown, fallback: string) => (e instanceof ApiError || e instanceof Error ? e.message : fallback);

export interface TicketsData {
  overview: Overview | null;
  loading: boolean;
  error: string;
  refetch: () => Promise<void>;
  /** Set to true while an editor holds unsaved text: live reload then skips the refetch. */
  hold: React.MutableRefObject<boolean>;
  patchManifest: (id: string, patch: Json) => Promise<boolean>;
  saveArtifact: (id: string, key: ArtifactKey, content: string) => Promise<boolean>;
  tickChecklist: (ticket: string, itemId: string, checked: boolean, note: string) => Promise<void>;
  scaffold: (body: Json) => Promise<{ ok: boolean; error?: string }>;
  ackJira: (id: string) => Promise<boolean>;
}

/** Overview fetch + live reload, and every mutating call the tickets screen makes, all through @/lib/api. */
export function useTicketsData(toast: (m: string) => void): TicketsData {
  const [overview, setOverview] = useState<Overview | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const hold = useRef(false);

  const refetch = useCallback(async () => {
    try {
      const o = await api.get<Overview>(routes.overview);
      setOverview(o);
      setError('');
    } catch (e) {
      setError(errText(e, 'Failed to load workspace overview'));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void refetch();
    const sse = openEvents({
      onMessage: (data) => {
        const p = (data || {}) as Json;
        if (p.type === 'connected') void refetch();
        else if (p.type === 'agent-state-updated') setOverview((o) => (o ? { ...o, agentState: p.agentState } : o));
        else if (p.type === 'workspace-updated' && !hold.current) void refetch();
      },
    });
    return () => sse.close();
  }, [refetch]);

  const patchManifest = useCallback(
    async (id: string, patch: Json) => {
      try {
        await api.patch(`${routes.tickets}/${id}/manifest`, patch);
        await refetch();
        toast(`Updated ${id}`);
        return true;
      } catch (e) {
        toast(errText(e, 'Could not update ticket status'));
        return false;
      }
    },
    [refetch, toast],
  );

  const saveArtifact = useCallback(
    async (id: string, key: ArtifactKey, content: string) => {
      try {
        await api.put(`${routes.tickets}/${id}/artifact/${key}`, { content });
        await refetch();
        toast(`Saved ${ARTIFACT_FILENAMES[key] || key}`);
        return true;
      } catch (e) {
        toast(errText(e, 'Failed to save changes'));
        return false;
      }
    },
    [refetch, toast],
  );

  const tickChecklist = useCallback(
    async (ticket: string, itemId: string, checked: boolean, note: string) => {
      try {
        await api.put(routes.manualChecklist, { ticket, id: itemId, checked, note });
      } catch (e) {
        toast(errText(e, 'Could not save the checklist tick'));
      }
      await refetch();
    },
    [refetch, toast],
  );

  const scaffold = useCallback(
    async (body: Json) => {
      try {
        await api.post(routes.tickets, body);
        await refetch();
        return { ok: true };
      } catch (e) {
        return { ok: false, error: errText(e, 'Could not create ticket') };
      }
    },
    [refetch],
  );

  const ackJira = useCallback(
    async (id: string) => {
      try {
        await api.post(`${routes.tickets}/${id}/jira-sync/acknowledge`);
        await refetch();
        toast(`Dismissed update for ${id}`);
        return true;
      } catch (e) {
        toast(errText(e, `Could not dismiss ${id}`));
        return false;
      }
    },
    [refetch, toast],
  );

  return { overview, loading, error, refetch, hold, patchManifest, saveArtifact, tickChecklist, scaffold, ackJira };
}
