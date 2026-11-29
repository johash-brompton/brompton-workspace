// Live agents (GET /api/agents, SSE agent-state-updated) turned into a cast of Brommies with a room,
// a station and a slot. Mirrors the session model's zones; written fresh for this scene.
import type { StationKind } from './layout';

export interface AgentRecord {
  id: string;
  parentId?: string | null;
  primary?: boolean;
  role?: string;
  zone?: string;
  runStatus?: string;
  activityState?: string;
  action?: string | null;
  actionLabel?: string;
  filePath?: string;
  name?: string;
  message?: string;
}

export interface AgentState { agents?: AgentRecord[] }

const ZONE_ROOM: Record<string, string> = {
  'refinement-studio': 'refine',
  'spec-forge': 'spec',
  'workflow-lab': 'workflow',
  'wiki-library': 'library',
  'codebase-vault': 'library',
  'security-lab': 'security',
  workshop: 'workshop',
  'review-room': 'review',
  'idle-lounge': 'general',
  general: 'general',
};

const STATES = new Set(['idle', 'refining', 'scanning', 'coding', 'reviewing', 'stowing', 'celebrating', 'blocked']);
const FINISHED = new Set(['done', 'stopped']);

export const ROLE_MARK: Record<string, 'cube' | 'clipboard' | 'loupe' | 'shield' | 'tome' | 'pointer'> = {
  'lead-liaison': 'cube',
  'ba-refinement-analyst': 'clipboard',
  'codebase-navigator': 'loupe',
  'blast-radius-auditor': 'shield',
  'wiki-cartographer': 'tome',
  'colleague-teacher': 'pointer',
};

/** A tool action to the station it works at: read at the shelf, search at the board, write at the desk, run at the console. */
function stationForAction(action?: string | null): StationKind {
  const a = String(action || '').toLowerCase();
  if (/read|view|open|fetch/.test(a)) return 'shelf';
  if (/search|grep|glob|find|list/.test(a)) return 'board';
  if (/bash|shell|run|test|command|terminal/.test(a)) return 'console';
  return 'surface';
}

export const isPresent = (a: AgentRecord): boolean => {
  const status = String(a.runStatus || '');
  if (FINISHED.has(status)) return false;
  if (status === 'idle' && a.activityState === 'idle') return false;
  return !(a.primary && a.activityState === 'idle');
};

export interface CastEntry {
  id: string;
  helper: boolean;
  room: string;
  at: StationKind;
  slot: number;
  state: string;
  label: string;
  mark: string;
  waiting: boolean;
  error: boolean;
}

export function castAgents(state: AgentState | null | undefined, max = 8): CastEntry[] {
  const list = Array.isArray(state?.agents) ? state!.agents! : [];
  const leads = list.filter((a) => !a.parentId && isPresent(a));
  const helpers = list.filter((a) => a.parentId && isPresent(a) && leads.some((l) => l.id === a.parentId));
  const ordered: AgentRecord[] = [];
  for (const lead of leads) {
    ordered.push(lead);
    for (const h of helpers) if (h.parentId === lead.id) ordered.push(h);
  }
  const used = new Map<string, number>();
  return ordered.slice(0, max * 2).map((a) => {
    const home = ZONE_ROOM[a.zone || ''] || 'general';
    const file = String(a.filePath || '').replace(/\\/g, '/');
    const room = file.startsWith('.wiki/') && home !== 'general' ? 'library' : home;
    const waiting = !a.parentId && (a.runStatus === 'waiting' || a.action === 'waiting');
    const at: StationKind = waiting ? 'surface' : stationForAction(a.action);
    const key = `${room}|${at}`;
    const slot = used.get(key) || 0;
    used.set(key, slot + 1);
    const activity = STATES.has(a.activityState || '') ? a.activityState! : 'scanning';
    return {
      id: a.id,
      helper: Boolean(a.parentId),
      room,
      at,
      slot,
      state: waiting ? 'blocked' : activity,
      label: a.actionLabel || a.message || a.name || '',
      mark: ROLE_MARK[a.role || ''] || 'cube',
      waiting,
      error: a.runStatus === 'error',
    };
  });
}
