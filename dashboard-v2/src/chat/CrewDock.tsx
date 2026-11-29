import { useMemo } from 'react';
import { X } from 'lucide-react';
import { cn } from '@/lib/utils';
import { Markdown } from './Markdown';
import { PendingList } from './Approvals';
import { ToolCard, Note } from './Transcript';
import type { Any, T } from './store';
import { crewList, helperPending, helperSteps, shortDuration, workspaceRelative } from './model';

const dotColour: Record<string, string> = { working: 'var(--blue)', waiting: 'var(--amber)', done: 'var(--green)', error: 'var(--red)', stopped: 'var(--grey)' };

/** The chat's subagents: a tab per helper and, for the open one, its task, steps, files, report and requests. */
export function CrewDock({
  chatId, t, root, openId, onOpen,
}: {
  chatId: string; t: T; root: string; openId: string | null; onOpen: (id: string | null) => void;
}) {
  const crew: Any[] = useMemo(() => crewList(t), [t]);
  if (!crew.length) return null;
  const current = crew.find((k) => k.id === openId) || null;
  return (
    <aside aria-label="Subagents" className="flex min-h-0 w-[300px] shrink-0 flex-col border-l border-line">
      <div className="shrink-0 border-b border-line px-3 py-2 text-xs font-semibold text-muted">Subagents <span className="font-normal text-faint">{crew.length}</span></div>
      <div className="max-h-[40%] shrink-0 overflow-auto p-1.5">
        {crew.map((k) => (
          <button
            key={k.id}
            type="button"
            onClick={() => onOpen(k.id === openId ? null : k.id)}
            aria-pressed={k.id === openId}
            className={cn('mb-1 flex w-full flex-col gap-0.5 rounded-md px-2.5 py-1.5 text-left text-xs', k.id === openId ? 'bg-accent text-accent-ink' : 'bg-panel-2 hover:bg-fill')}
          >
            <span className="flex items-center gap-2">
              <span className="status-dot" style={{ ['--c' as string]: dotColour[k.state] || 'var(--grey)' }} />
              <b>{k.label}</b>
              <span className="truncate opacity-80">{k.task}</span>
              {k.asks ? <span className="ml-auto rounded-full bg-amber px-1.5 text-[10px] text-black">{k.asks}</span> : null}
            </span>
            <span className="truncate opacity-75">{k.now}</span>
            <span className="opacity-60">{k.steps} steps{k.durationMs ? ` · ${shortDuration(k.durationMs)}` : ''}{k.background ? ' · background' : ''}</span>
          </button>
        ))}
      </div>
      {current ? <HelperBody chatId={chatId} t={t} id={current.id} root={root} onClose={() => onOpen(null)} /> : <div className="p-3 text-xs text-faint">Pick a subagent to see what it is doing.</div>}
    </aside>
  );
}

function HelperBody({ chatId, t, id, root, onClose }: { chatId: string; t: T; id: string; root: string; onClose: () => void }) {
  const k = t.crew[id];
  const { steps, files } = useMemo(() => helperSteps(t, id), [t, id]);
  const asks = helperPending(t, id);
  return (
    <div className="flex min-h-0 flex-1 flex-col border-t border-line">
      <div className="flex shrink-0 items-center gap-2 px-3 py-1.5 text-xs">
        <b>{k.type || 'Helper'}</b><span className="truncate text-muted">{k.description}</span>
        <button type="button" aria-label="Close this subagent panel" className="ml-auto rounded p-0.5 hover:bg-fill" onClick={onClose}><X className="size-3.5" /></button>
      </div>
      <PendingList chatId={chatId} pending={asks} t={t} root={root} />
      <div className="min-h-0 flex-1 overflow-auto px-3 pb-3 text-xs">
        {k.prompt ? <details className="my-1"><summary className="cursor-pointer text-muted">Task given</summary><pre className="mt-1 whitespace-pre-wrap rounded-md bg-fill px-2.5 py-1.5 font-mono">{k.prompt}</pre></details> : null}
        {steps.map((s: Any, i: number) => (s.kind === 'tool'
          ? <ToolCard key={s.id || i} tool={s} compact root={root} />
          : s.kind === 'assistant' ? <Markdown key={i} text={s.text} className="my-1" /> : null))}
        {k.error ? <Note tone="error" text={k.error} /> : null}
        {files.length ? (
          <div className="mt-2">
            <div className="mb-0.5 font-semibold text-muted">Files</div>
            {files.map((f: Any) => <div key={f.path} className="truncate font-mono"><span className={f.how === 'write' ? 'text-amber' : 'text-faint'}>{f.how === 'write' ? 'wrote' : 'read'}</span> {workspaceRelative(f.path, root) || f.path}</div>)}
          </div>
        ) : null}
        {k.report ? <div className="mt-2 border-t border-line pt-2"><div className="mb-0.5 font-semibold text-muted">Report</div><Markdown text={k.report} /></div> : null}
      </div>
    </div>
  );
}
