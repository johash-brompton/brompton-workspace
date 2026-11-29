import { memo, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { Check, ChevronRight, Loader2, Undo2, X } from 'lucide-react';
import { cn } from '@/lib/utils';
import { Markdown } from './Markdown';
import type { Any, T } from './store';
import {
  viewItems, toolSummary, toolDiff, diffCounts, windowStart, TRANSCRIPT_WINDOW, applyEvent, createTranscript,
} from './model';

const HOOK_TAGS: Record<string, string> = { deny: 'Hook denied', block: 'Hook blocked', ask: 'Hook asked', allow: 'Hook allowed', note: 'Hook said', error: 'Hook failed' };
const hookTone: Record<string, string> = { deny: 'text-red', block: 'text-red', ask: 'text-amber', allow: 'text-green', error: 'text-red', note: 'text-muted' };

export function Note({ tone, text, className }: { tone?: string; text: string; className?: string }) {
  return (
    <div
      role={tone === 'error' ? 'alert' : undefined}
      className={cn(
        'my-1 rounded-md px-3 py-1.5 text-xs',
        tone === 'error' ? 'bg-fill text-red' : tone === 'ok' ? 'bg-fill text-green' : tone === 'warn' ? 'bg-fill text-amber' : 'text-faint',
        className,
      )}
    >
      {text}
    </div>
  );
}

export function Diff({ rows }: { rows: { op: string; text: string }[] }) {
  return (
    <div className="max-h-72 overflow-auto rounded-md bg-fill py-1 font-mono text-xs">
      {rows.map((r, i) => (
        <div key={i} className={cn('whitespace-pre-wrap break-all px-2', r.op === '+' && 'bg-fill-strong text-green', r.op === '-' && 'bg-fill-strong text-red', r.op === '…' && 'text-faint')}>
          <span className="mr-1 select-none">{r.op === '…' ? '⋯' : r.op}</span>{r.text}
        </div>
      ))}
    </div>
  );
}

function HookNote({ hk, toolName }: { hk: Any; toolName: string }) {
  const tone = hk.decision === 'block' ? 'deny' : hk.decision;
  return (
    <div className="mt-1 rounded-md bg-fill px-2.5 py-1.5 text-xs">
      <div className="flex gap-2 text-faint">
        <span className={cn('font-semibold', hookTone[tone] || 'text-muted')}>{HOOK_TAGS[hk.decision] || 'Hook said'}</span>
        <span>{`${hk.event || 'Tool'} hook on ${toolName}`}</span>
      </div>
      {hk.text ? <div className="mt-0.5 whitespace-pre-wrap">{hk.text}</div> : null}
    </div>
  );
}

export function ToolCard({ tool, compact = false, root }: { tool: Any; compact?: boolean; root: string }) {
  const diff = useMemo(() => toolDiff(tool.name, tool.input), [tool.name, tool.input]);
  const counts = diff ? diffCounts(diff) : null;
  const hooks: Any[] = tool.hooks || [];
  const hookDenied = hooks.some((hk) => hk.decision === 'deny' || hk.decision === 'block');
  const isShell = tool.name === 'Bash' || tool.name === 'PowerShell';
  const openByDefault = !compact && ((diff && !hookDenied) || (isShell && tool.result && !hookDenied) || ((tool.status === 'denied' || tool.status === 'error') && !hookDenied));
  const [open, setOpen] = useState(Boolean(openByDefault));
  const [full, setFull] = useState(false);
  const bad = tool.status === 'denied' || tool.status === 'error';
  const text = String(tool.result || '').replace(/\s+$/, '');
  const lines = text.split('\n');
  const cap = isShell ? 6 : 40;
  const why = tool.allowedBy ? (/^Allowed by profile:\s*(.*)$/.exec(tool.allowedBy)?.[1] ?? tool.allowedBy) : '';

  return (
    <div className={cn('my-1 rounded-md bg-panel-2 text-xs', bad && 'ring-1 ring-red/40')}>
      <button type="button" aria-expanded={open} onClick={() => setOpen((o) => !o)} className="flex w-full items-center gap-2 px-2.5 py-1.5 text-left">
        <ChevronRight className={cn('size-3 shrink-0 text-faint transition-transform', open && 'rotate-90')} />
        <span className="font-semibold">{tool.name}</span>
        <span className="min-w-0 flex-1 truncate font-mono text-muted">{toolSummary(tool.name, tool.input, { root })}</span>
        {counts && (counts.add || counts.del) ? <span className="font-mono"><span className="text-green">+{counts.add}</span> <span className="text-red">−{counts.del}</span></span> : null}
        {tool.status === 'running' ? <Loader2 className="size-3 animate-spin text-muted" role="img" aria-label="running" />
          : tool.status === 'done' ? <Check className="size-3 text-green" />
          : tool.status === 'denied' ? <span className="text-red"><X className="inline size-3" /> denied</span>
          : <span className="text-red"><X className="inline size-3" /> error</span>}
      </button>
      {hooks.map((hk, i) => <div key={i} className="px-2.5 pb-1"><HookNote hk={hk} toolName={tool.name} /></div>)}
      {why ? <div className="px-2.5 pb-1 text-green"><b>Allowed by profile</b> {why}</div> : null}
      {open ? (
        <div className="px-2.5 pb-2">
          {diff && tool.status !== 'denied' && !hookDenied ? <Diff rows={diff} />
            : text ? (
              <>
                <pre className="max-h-80 overflow-auto whitespace-pre-wrap break-all rounded-md bg-fill px-2.5 py-1.5 font-mono">{full ? text.slice(0, 20000) : lines.slice(0, cap).join('\n')}</pre>
                {!full && lines.length > cap ? <button type="button" className="mt-1 text-accent-text" onClick={() => setFull(true)}>Show all {lines.length} lines</button> : null}
              </>
            ) : <div className="text-faint">No output.</div>}
        </div>
      ) : null}
    </div>
  );
}

/** The lead's Agent call is one plain line; the helper's work is in its own column. */
function AgentLine({ tool, root, onOpenHelper }: { tool: Any; root: string; onOpenHelper: (id: string) => void }) {
  const end = ({ done: '✓ done, ', error: '✕ error, ', stopped: 'stopped, ' } as Record<string, string>)[tool.helper.status] || '';
  return (
    <div className="my-1 rounded-md bg-panel-2 text-xs">
      <button
        type="button"
        onClick={() => onOpenHelper(tool.id)}
        aria-label={`${tool.helper.label} subagent: ${tool.input?.description || ''}. Open its panel.`}
        className="flex w-full items-center gap-2 px-2.5 py-1.5 text-left"
      >
        <span className="font-semibold">{tool.name}</span>
        <span className="min-w-0 flex-1 truncate font-mono text-muted">{toolSummary(tool.name, tool.input, { root })}</span>
        <span className="text-accent-text">{end}in its tab ›</span>
      </button>
      {(tool.hooks || []).map((hk: Any, i: number) => <div key={i} className="px-2.5 pb-1"><HookNote hk={hk} toolName={tool.name} /></div>)}
    </div>
  );
}

interface ItemProps {
  item: Any;
  root: string;
  onRewind?: (uuid: string) => void;
  canRewind: boolean;
  onOpenHelper: (id: string) => void;
}

const Item = memo(function Item({ item, root, onRewind, canRewind, onOpenHelper }: ItemProps) {
  if (item.kind === 'user') {
    return (
      <div className="group my-2 flex items-start justify-end gap-1.5">
        {item.uuid && onRewind && canRewind ? (
          <button type="button" aria-label="Rewind to this message" title="Rewind to here" onClick={() => onRewind(item.uuid)}
            className="mt-1 rounded p-1 text-faint opacity-0 hover:bg-fill hover:text-fg focus:opacity-100 group-hover:opacity-100">
            <Undo2 className="size-3.5" />
          </button>
        ) : null}
        <div className="max-w-[85%] whitespace-pre-wrap break-words rounded-xl bg-accent px-3 py-1.5 text-[13px] text-accent-ink">
          {item.images ? <span className="mb-1 block text-xs opacity-80">🖼 {item.images} image{item.images === 1 ? '' : 's'}</span> : null}
          {item.text}
        </div>
      </div>
    );
  }
  if (item.kind === 'assistant') return <Markdown text={item.text} live={item.live} className="my-1.5" />;
  if (item.kind === 'group') return <div className="my-1">{item.tools.map((t: Any) => <ToolCard key={t.id} tool={t} compact root={root} />)}</div>;
  if (item.kind === 'tool' && item.helper) return <AgentLine tool={item} root={root} onOpenHelper={onOpenHelper} />;
  if (item.kind === 'tool') return <ToolCard tool={item} root={root} />;
  if (item.kind === 'result') {
    const parts = [item.isError ? 'Ended with an error' : 'Done'];
    if (item.durationMs != null) parts.push(`${(item.durationMs / 1000).toFixed(1)} s`);
    if (item.costUsd != null) parts.push(`$${item.costUsd.toFixed(2)} so far`);
    return <div className={cn('my-1 text-xs', item.isError ? 'text-red' : 'text-faint')}>{parts.join(' · ')}</div>;
  }
  return <Note tone={item.tone} text={item.text} />;
});

/** Everything a transcript pane draws: a resumed chat's earlier part, the windowed live items, the result line. */
export function Transcript({
  t, history, earlierWarning, root, onRewind, onOpenHelper,
}: {
  t: T; history: Any[]; earlierWarning?: string; root: string; onRewind: (uuid: string) => void; onOpenHelper: (id: string) => void;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const [shown, setShown] = useState(TRANSCRIPT_WINDOW);
  const startRef = useRef<number | null>(null);
  const stick = useRef(true);

  const earlierItems = useMemo(() => (history.length ? viewItems(history.reduce(applyEvent, createTranscript())) : []), [history]);
  const all = useMemo(() => {
    const list = viewItems(t);
    if (t.result && !t.streaming && t.state !== 'running') list.push({ kind: 'result', ...t.result });
    if (t.state === 'stopped') list.push({ kind: 'note', tone: 'muted', text: 'This chat has stopped. Resume it from History to carry on.' });
    return list;
  }, [t]);

  const from = windowStart(all.length, startRef.current, { shown });
  startRef.current = from;
  const items = all.slice(from);

  useLayoutEffect(() => {
    const el = ref.current;
    if (el && stick.current) el.scrollTop = el.scrollHeight;
  });
  useEffect(() => { stick.current = true; }, []);

  const idle = t.state === 'idle';
  return (
    <div
      ref={ref}
      role="region"
      aria-label="Transcript"
      tabIndex={0}
      className="min-h-0 flex-1 overflow-auto px-4 py-3"
      onScroll={(e) => { const el = e.currentTarget; stick.current = el.scrollHeight - el.scrollTop - el.clientHeight < 60; }}
    >
      {from > 0 ? (
        <button type="button" className="mb-2 text-xs text-accent-text" onClick={() => { startRef.current = Math.max(0, from - TRANSCRIPT_WINDOW); stick.current = false; setShown((n) => n + TRANSCRIPT_WINDOW); }}>
          Show {Math.min(from, TRANSCRIPT_WINDOW)} earlier ({from} hidden)
        </button>
      ) : null}
      {from === 0 && earlierItems.length ? (
        <div className="mb-2 border-b border-line pb-2 opacity-90">
          {earlierItems.map((item, i) => <Item key={`e${i}`} item={item} root={root} canRewind={false} onOpenHelper={onOpenHelper} />)}
          {earlierWarning ? <Note tone="error" text={earlierWarning} /> : null}
          <Note text="Resumed here. Earlier messages are above." />
        </div>
      ) : null}
      {items.map((item, i) => (
        <Item key={`${from + i}`} item={item} root={root} onRewind={onRewind} canRewind={idle} onOpenHelper={onOpenHelper} />
      ))}
    </div>
  );
}
