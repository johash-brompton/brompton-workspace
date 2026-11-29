import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { cn } from '@/lib/utils';
import type { Any, T } from './store';
import { contextLevel, contextBanner, contextInsights, formatTokens, modelLabel, toolCallCounts } from './model';

const COLOURS: Record<string, string> = { conversation: 'var(--accent)', instructions: 'var(--violet)', tools: 'var(--blue)', skills: 'var(--green)', other: 'var(--muted)' };
const ICONS: Record<string, string> = { rate: '↗', setup: '⚖', tool: '⌗', cache: '⚡', compact: '⟲' };

export function ContextBanner({ t }: { t: T }) {
  const b = t.context ? contextBanner(t.context) : null;
  if (!b) return null;
  return <div role="note" className={cn('border-b border-line px-4 py-1.5 text-xs', b.tone === 'full' ? 'text-red' : 'text-amber')}>⚠ {b.text}</div>;
}

/** The context ring in the header; opens the full breakdown with insights. */
export function ContextRing({ t }: { t: T }) {
  const ctx = t.context;
  if (!ctx) return null;
  const pct = Math.round(ctx.pct);
  const level = contextLevel(pct);
  const colour = level === 'full' ? 'var(--red)' : level === 'half' ? 'var(--amber)' : 'var(--green)';
  return (
    <Popover>
      <PopoverTrigger asChild>
        <button
          type="button"
          title="How full the context window is"
          aria-label={`Context window: ${formatTokens(ctx.used)} of ${formatTokens(ctx.max)} tokens used, ${pct} percent. Open the breakdown.`}
          className="flex items-center gap-1 rounded-md px-1.5 py-0.5 text-xs text-muted hover:bg-fill"
        >
          <svg viewBox="0 0 20 20" className="size-4 -rotate-90" aria-hidden="true">
            <circle cx="10" cy="10" r="8" fill="none" stroke="var(--line-strong)" strokeWidth="2.5" />
            <circle cx="10" cy="10" r="8" fill="none" stroke={colour} strokeWidth="2.5" strokeLinecap="round" strokeDasharray="50.27" strokeDashoffset={50.27 * (1 - Math.min(100, pct) / 100)} />
          </svg>
          {pct}%
        </button>
      </PopoverTrigger>
      <PopoverContent align="start" className="max-h-[70vh] w-[360px] overflow-auto text-xs">
        <Breakdown t={t} />
      </PopoverContent>
    </Popover>
  );
}

function Group({ g, swatch, used, n = g.tokens, p, open = false }: { g: Any; swatch: React.CSSProperties; used: number; n?: number; p?: string; open?: boolean }) {
  const share = p ?? (used ? `${Math.round((g.tokens / used) * 100)}%` : '');
  const items: Any[] = (g.items || []).filter((i: Any) => i.tokens > 0);
  return (
    <details open={open} className="my-0.5">
      <summary className="flex cursor-pointer items-center gap-2 py-0.5">
        <span className="size-2.5 shrink-0 rounded-sm" style={swatch} />
        <span className="min-w-0 flex-1"><b>{g.label}</b>{g.note ? <small className="block text-faint">{g.note}</small> : null}</span>
        <span className="font-mono">{formatTokens(n)}</span><span className="w-8 text-right text-faint">{share}</span>
      </summary>
      <div className="ml-4 grid grid-cols-[1fr_auto] gap-x-3 text-muted">
        {items.flatMap((i, k) => [<span key={`a${k}`} className={i.indent ? 'pl-3' : ''}>{i.label}</span>, <span key={`b${k}`} className="font-mono">{formatTokens(i.tokens)}</span>])}
        {g.hint ? <span className="col-span-2 text-faint">{g.hint}</span> : null}
      </div>
    </details>
  );
}
function Breakdown({ t }: { t: T }) {
  const ctx = t.context;
  const pct = (n: number) => (ctx.max ? (n / ctx.max) * 100 : 0);
  const share = (n: number) => (ctx.used ? `${Math.round((n / ctx.used) * 100)}%` : '');
  const insights = contextInsights(ctx, { turns: t.contextTurns, cache: t.cache, compactions: t.compactions, toolCounts: toolCallCounts(t) });
  return (
    <div>
      <div className="flex items-baseline gap-2">
        <span className="text-2xl font-semibold">{Math.round(ctx.pct)}%</span>
        <span className="text-muted">{formatTokens(ctx.used)} of {formatTokens(ctx.max)} tokens used</span>
        {ctx.model ? <span className="ml-auto text-faint">{modelLabel(ctx.model) || ctx.model}</span> : null}
      </div>
      <div className="relative mt-2 flex h-2 overflow-hidden rounded bg-fill" aria-hidden="true">
        {ctx.groups.map((g: Any) => <i key={g.id} style={{ width: `${pct(g.tokens)}%`, background: COLOURS[g.id] || COLOURS.other }} />)}
        {ctx.reserve ? <i style={{ width: `${pct(ctx.reserve)}%`, background: 'var(--line-strong)' }} /> : null}
        {ctx.compactAt ? <span title="Compaction starts here" className="absolute inset-y-0 w-px bg-fg" style={{ left: `${pct(ctx.compactAt)}%` }} /> : null}
      </div>
      <div className="mt-0.5 flex justify-between text-[10px] text-faint">
        <span>0</span><span>{ctx.compactAt ? `compacts at ${formatTokens(ctx.compactAt)}` : 'auto-compact is off'}</span><span>{formatTokens(ctx.max)}</span>
      </div>
      <div className="mb-1 mt-3 text-[10px] font-semibold uppercase tracking-wide text-faint">Where it goes</div>
      {ctx.groups.map((g: Any, n: number) => <Group key={g.id} used={ctx.used} g={g} swatch={{ background: COLOURS[g.id] || COLOURS.other }} open={n === 0} />)}
      {ctx.reserve ? <Group used={ctx.used} g={{ label: 'Kept free for compaction', note: 'Room Claude Code needs to write the summary', tokens: ctx.reserve, hint: ctx.compactAt ? `When the used part reaches ${formatTokens(ctx.compactAt)}, Claude Code replaces older messages with a summary so the chat can go on.` : '' }} swatch={{ background: 'var(--line-strong)' }} p="" /> : null}
      {ctx.deferred?.tokens ? <Group used={ctx.used} g={{ label: 'Not loaded yet', note: 'Tools listed by name, loaded only when Claude needs one', tokens: ctx.deferred.tokens, items: ctx.deferred.items, hint: `Not counted in the ${formatTokens(ctx.used)}. Using one of them adds its share.` }} swatch={{ border: '1px dashed var(--line-strong)' }} p="" /> : null}
      <div className="flex items-center gap-2 py-0.5 text-muted"><span className="size-2.5" /><span className="flex-1">Free</span><span className="font-mono">{formatTokens(ctx.free)}</span></div>
      <div className="mb-1 mt-3 text-[10px] font-semibold uppercase tracking-wide text-faint">Insights</div>
      <ul className="space-y-1.5">
        {insights.map((i: Any) => (
          <li key={i.id} className={cn('flex gap-2', i.tone === 'warn' && 'text-amber')}>
            <span aria-hidden="true">{ICONS[i.id] || '•'}</span>
            <span><b>{i.title}</b>{i.text ? ` ${i.text}` : ''}</span>
          </li>
        ))}
      </ul>
      <div className="mt-3 text-[11px] text-faint">Updated after each reply from Claude Code&apos;s own count. Tools, skills and memory are the same for every chat started in this workspace.</div>
    </div>
  );
}
