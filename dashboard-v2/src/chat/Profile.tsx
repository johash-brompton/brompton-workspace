import { Fragment } from 'react';
import { ChevronDown, Diamond, TriangleAlert } from 'lucide-react';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import type { Any, T } from './store';
import { MODE_CHOICES, formatTokens, modeLabel, modelLabel, usageLine } from './model';

const List = ({ items }: { items: string[] }) => (
  <>
    {items.map((x, i) => (
      <Fragment key={x}>
        {i ? (i === items.length - 1 ? ' and ' : ', ') : ''}<code className="rounded bg-fill px-1 font-mono">{x}</code>
      </Fragment>
    ))}
  </>
);

/** A profile's boundary in three tiers: without asking, asks you, refused by the hook. */
export function Boundary({ b }: { b: Any }) {
  if (!b) return null;
  const Row = ({ tone, mark, label, children }: { tone: string; mark: string; label: string; children: React.ReactNode }) => (
    <div className="grid grid-cols-[14px_auto_1fr] items-baseline gap-x-2 py-0.5">
      <span className={tone} aria-hidden="true">{mark}</span><b>{label}</b><span className="text-muted">{children}</span>
    </div>
  );
  return (
    <div className="my-1.5 rounded-md bg-fill px-2.5 py-1.5 text-xs">
      <Row tone="text-green" mark="✓" label="Without asking">
        {b.roots?.length ? <>Writes under <List items={b.roots} /> (never .wiki/raw/)</> : 'Writes nothing'}
        {b.shell?.length ? <>, and runs <List items={b.shell} /></> : null}.
      </Row>
      <Row tone="text-amber" mark="?" label="Asks you">{b.asks || ''}</Row>
      {b.refuses ? <Row tone="text-red" mark="✕" label="Refused by the hook">{b.refuses}</Row> : null}
    </div>
  );
}

/** The strip under a live chat's header (profile, ticket, settings, cost, gate counts) and its popover. */
export function ProfileStrip({ t, profiles }: { t: T; profiles: Any[] }) {
  const live = Boolean(t.model || t.profile);
  if (!live) return null;
  const p = profiles.find((x) => x.id === t.profile) || profiles.find((x) => x.id === 'default') || { id: 'default', label: 'Default' };
  const b = p.boundary;
  const g = t.gate || { allowed: 0, asked: 0, refused: 0 };
  const settings = [modelLabel(t.model), t.effort, modeLabel(t.permissionMode)].filter(Boolean).join(' · ');
  const cost = usageLine(t.usage);
  const note = t.modeNote || '';
  const counts = `${g.allowed} allowed by profile, ${g.asked} asked you, ${g.refused} refused by a hook`;
  const tk = t.usage?.tokens;
  return (
    <Popover>
      <PopoverTrigger asChild>
        <button
          type="button"
          title="What this chat may do"
          aria-label={[`${p.label}${t.ticket ? ` on ${t.ticket}` : ''}`, settings, note, cost, b ? counts : '', 'Show what this chat may do.'].filter(Boolean).join('. ')}
          className="flex w-full items-center gap-2 border-b border-line px-4 py-1.5 text-left text-xs text-muted hover:bg-fill"
        >
          <Diamond className={b ? 'size-3 fill-current text-accent-text' : 'size-3'} aria-hidden="true" />
          <b className="text-fg">{p.label}</b>
          {t.ticket ? <span className="rounded bg-fill px-1.5 font-mono">{t.ticket}</span> : null}
          <span>{settings}</span>
          {note ? <span className="flex items-center gap-1 text-amber" title={note}><TriangleAlert className="size-3" />Auto off, asking</span> : null}
          {b ? <span className="truncate text-faint">writes {(b.roots || []).join(' and ')} without asking</span> : null}
          <span className="ml-auto flex items-center gap-2">
            {cost ? <span title="Cost and tokens so far, from the SDK (an estimate, without the auto-mode classifier)">{cost}</span> : null}
            {b ? <span title={counts} className="font-mono"><span className="text-green">{g.allowed}</span> <span className="text-amber">{g.asked}</span> <span className="text-red">{g.refused}</span></span> : null}
            <ChevronDown className="size-3" />
          </span>
        </button>
      </PopoverTrigger>
      <PopoverContent align="start" className="w-[420px] text-xs">
        <h3 className="text-sm font-semibold">{p.label}</h3>
        <div className="text-muted">
          {b ? `${t.ticket ? `Ticket ${t.ticket} · ` : ''}run mode ${p.runMode} · the hooks apply the same limits as a ${p.runMode} bot run` : 'Runs under the same hooks as a Desktop chat.'}
        </div>
        <div className="text-muted">{`${settings}. ${MODE_CHOICES.find((m: Any) => m.value === t.permissionMode)?.hint || ''}`}</div>
        {note ? <div className="my-1 rounded-md bg-fill px-2.5 py-1.5 text-amber">{note}</div> : null}
        <Boundary b={b} />
        {cost ? (
          <div className="text-muted">
            So far: {cost}{tk ? ` (${formatTokens(tk.input)} in, ${formatTokens(tk.output)} out, ${formatTokens(tk.cacheRead)} cache read, ${formatTokens(tk.cacheWrite)} cache write)` : ''}. The auto-mode classifier&apos;s own calls are not counted.
          </div>
        ) : null}
        {b ? (
          <div className="mt-1.5 flex gap-3">
            <span><b className="text-green">{g.allowed}</b> allowed by profile</span>
            <span><b className="text-amber">{g.asked}</b> asked you</span>
            <span><b className="text-red">{g.refused}</b> refused by a hook</span>
          </div>
        ) : null}
      </PopoverContent>
    </Popover>
  );
}
