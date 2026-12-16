// Preview and bench modes, for looking at every pose without a live agent.
//   ?robotPreview=1          cycle through every action, state and mood, 4 s each
//   ?robotPreview=<name>     hold one (for example coding, reading, needs-you, asleep)
//   ?robotBench=<1..8>       show that many made-up robots (odd ones are helpers) instead of the live ones
//   ?robotFrozen=1           hold one still frame
//   ?robotBody=code          every robot uses the code-built body instead of the Blender one (DASH-9 fallback);
//                            the Blender body is the default, helpers get the light file. ?robotBody=glb is a no-op
// The query string sits before the "#" of the hash router: http://127.0.0.1:5173/?robotPreview=1#/
// window.__brommiePreview('<name>') switches the held pose from the console.

import { useEffect, useState } from 'react';
import { ACTIONS, STATES, type Agent, type AgentState } from './model';

export const MOODS = ['asleep', 'pet', 'dizzy'] as const;
export const STATUS_PREVIEWS = ['needs-you', 'error', 'parked'] as const;
export const PREVIEW_NAMES: string[] = [...ACTIONS, ...STATES, ...STATUS_PREVIEWS, ...MOODS];

const BENCH_ROLES = [
  { id: 'lead-liaison', label: 'Lead Liaison', shortName: 'Liaison', accent: '#3b82f6', prop: 'blueprint-cube' },
  { id: 'ba-refinement-analyst', label: 'BA Refinement Analyst', shortName: 'Analyst', accent: '#f59e0b', prop: 'holo-clipboard' },
  { id: 'codebase-navigator', label: 'Codebase Navigator', shortName: 'Navigator', accent: '#06b6d4', prop: 'scanner-loupe' },
  { id: 'blast-radius-auditor', label: 'Blast-Radius Auditor', shortName: 'Auditor', accent: '#10b981', prop: 'hex-shield' },
  { id: 'wiki-cartographer', label: 'Wiki Cartographer', shortName: 'Cartographer', accent: '#a855f7', prop: 'knowledge-tome' },
  { id: 'colleague-teacher', label: 'Colleague Teacher', shortName: 'Teacher', accent: '#14b8a6', prop: 'holo-pointer' },
];

/** Which body every robot uses: the Blender export (default, DASH-9) or the code-built mesh (`?robotBody=code`). */
export const ROBOT_BODY: 'glb' | 'code' =
  typeof window !== 'undefined' && new URLSearchParams(window.location.search).get('robotBody') === 'code' ? 'code' : 'glb';

export interface PreviewConfig {
  /** `1` cycles; a name holds; empty is off. */
  preview: string;
  bench: number;
  frozen: boolean;
}

export function readPreviewConfig(): PreviewConfig {
  const q = new URLSearchParams(typeof window === 'undefined' ? '' : window.location.search);
  return {
    preview: q.get('robotPreview') || '',
    bench: Math.max(0, Math.min(8, Number(q.get('robotBench') || 0) || 0)),
    frozen: q.get('robotFrozen') === '1',
  };
}

export function benchState(count: number): AgentState {
  const agents: Agent[] = [];
  for (let i = 0; i < count; i += 1) {
    const helper = i % 2 === 1;
    agents.push({
      id: i === 0 ? 'agent-lead' : `bench-${i}`,
      name: i === 0 ? 'Brommie' : helper ? `Helper ${i}` : `Bench ${i}`,
      primary: i === 0,
      parentId: helper ? agents[i - 1].id : null,
      role: BENCH_ROLES[i % BENCH_ROLES.length].id,
      zone: 'general',
      activityState: i === 0 ? 'idle' : 'scanning',
      action: null,
      message: i === 0 ? 'Standing by.' : 'Scanning the workspace.',
      source: i === 0 ? 'fallback' : 'cursor',
      runStatus: i === 0 ? 'idle' : 'running',
      timeline: [],
    });
  }
  return { agents, roles: BENCH_ROLES, zones: [{ id: 'general', label: 'General room' }] };
}

const previewCache = new WeakMap<Agent, Map<string, { agent: Agent; mood?: string }>>();

/** The agent as it would look in the named pose, and the mood to force on the mesh, if any. Stable per agent and name. */
export function previewAgent(agent: Agent, name: string): { agent: Agent; mood?: string } {
  let byName = previewCache.get(agent);
  if (!byName) { byName = new Map(); previewCache.set(agent, byName); }
  let hit = byName.get(name);
  if (!hit) { hit = buildPreview(agent, name); byName.set(name, hit); }
  return hit;
}

function buildPreview(agent: Agent, name: string): { agent: Agent; mood?: string } {
  if ((ACTIONS as readonly string[]).includes(name)) {
    const label = name === 'terminal' ? 'npm run build' : name === 'searching' ? 'useStoreFinder' : 'src/app/AppShell.tsx';
    return {
      agent: {
        ...agent, activityState: agent.activityState && agent.activityState !== 'idle' ? agent.activityState : 'scanning',
        action: name, actionLabel: label, runStatus: name === 'waiting' ? 'waiting' : 'running', message: `Preview: ${name} ${label}`,
      },
    };
  }
  if ((STATES as readonly string[]).includes(name)) {
    return {
      agent: {
        ...agent, activityState: name, action: null, actionLabel: 'brief.md',
        runStatus: name === 'celebrating' ? 'done' : name === 'idle' ? 'idle' : 'running', message: `Preview: ${name}`,
      },
    };
  }
  if (name === 'needs-you') {
    return {
      agent: {
        ...agent, activityState: 'blocked', action: 'waiting', runStatus: 'waiting', message: 'Preview: waiting for your answer.',
        pendingQuestion: { question: 'Which reading should the spec follow?', options: [{ id: 'a', label: 'The acceptance criteria' }, { id: 'b', label: 'The prototype' }] },
      },
    };
  }
  if (name === 'error') return { agent: { ...agent, activityState: 'idle', action: null, runStatus: 'error', message: 'Preview: the run stopped with an error.' } };
  if (name === 'parked') return { agent: { ...agent, activityState: 'idle', action: null, runStatus: 'done', message: 'Preview: finished and parked.' } };
  if ((MOODS as readonly string[]).includes(name)) {
    return { agent: { ...agent, activityState: 'idle', action: null, runStatus: 'idle', message: `Preview: ${name}` }, mood: name };
  }
  return { agent };
}

/** The pose to show now: empty when preview is off. Cycles every 4 s for `robotPreview=1`. */
export function usePreviewName(config: PreviewConfig): string {
  const cycling = config.preview === '1';
  const [name, setName] = useState(() => (cycling ? PREVIEW_NAMES[0] : PREVIEW_NAMES.includes(config.preview) ? config.preview : ''));
  useEffect(() => {
    if (!config.preview) return;
    let timer = 0;
    if (cycling) {
      let i = 0;
      timer = window.setInterval(() => {
        i = (i + 1) % PREVIEW_NAMES.length;
        setName(PREVIEW_NAMES[i]);
      }, 4000);
    }
    const w = window as unknown as { __brommiePreview?: (next: string) => void };
    w.__brommiePreview = (next: string) => {
      if (!PREVIEW_NAMES.includes(next)) return;
      window.clearInterval(timer);
      setName(next);
    };
    return () => {
      window.clearInterval(timer);
      delete w.__brommiePreview;
    };
  }, [config.preview, cycling]);
  return name;
}
