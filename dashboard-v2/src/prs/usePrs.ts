import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useCallback, useEffect } from 'react';
import { api, routes } from '@/lib/api';
import type { PrsData } from './model';

export const PRS_KEY = ['prs'] as const;
const POLL_MS = 5 * 60 * 1000;

let listeners = 0;
let timer: ReturnType<typeof setInterval> | null = null;
let onVis: (() => void) | null = null;
let latest: (force: boolean) => void = () => {};

/** One poll for every caller. Forced every 5 minutes while the tab is visible; a plain reload when it becomes visible. */
function bindPoll() {
  listeners += 1;
  if (listeners === 1) {
    timer = setInterval(() => {
      if (document.visibilityState === 'visible') latest(true);
    }, POLL_MS);
    onVis = () => {
      if (document.visibilityState === 'visible') latest(false);
    };
    document.addEventListener('visibilitychange', onVis);
  }
  return () => {
    listeners -= 1;
    if (listeners > 0) return;
    listeners = 0;
    if (timer) clearInterval(timer);
    timer = null;
    if (onVis) document.removeEventListener('visibilitychange', onVis);
    onVis = null;
  };
}

export function usePrs() {
  const client = useQueryClient();
  const query = useQuery({
    queryKey: PRS_KEY,
    queryFn: () => api.get<PrsData>(routes.prs),
    staleTime: 15_000,
    refetchOnWindowFocus: false,
  });
  const refresh = useCallback((force = false) => client.fetchQuery({
    queryKey: PRS_KEY,
    queryFn: () => api.get<PrsData>(routes.prs, { query: force ? { refresh: 1 } : undefined }),
  }), [client]);
  useEffect(() => {
    latest = refresh;
  }, [refresh]);
  useEffect(() => bindPoll(), []);
  return {
    data: query.data,
    isLoading: query.isLoading,
    isFetching: query.isFetching,
    error: query.error,
    refresh,
  };
}
