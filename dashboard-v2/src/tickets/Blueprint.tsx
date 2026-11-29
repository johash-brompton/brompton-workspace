import { useMemo, useState } from 'react';
import { ArrowRight } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Inset } from '@/components/shell';
import { cn } from '@/lib/utils';
import { Dot, Empty } from './bits';
import type { Json } from './model';

const ROLES = [
  ['overview', 'Overview'],
  ['product', 'Product'],
  ['developer', 'Developer'],
  ['qa', 'QA'],
  ['risks', 'Risks'],
] as const;
const STATUS: Record<string, { label: string; color: string }> = {
  ready: { label: 'Ready', color: 'var(--green)' },
  blocked: { label: 'Blocked', color: 'var(--red)' },
  depends_on: { label: 'Depends on', color: 'var(--amber)' },
  complete: { label: 'Complete', color: 'var(--grey)' },
};

/** Same checks as blueprint-model.js structuralProblems, reduced to what decides whether the plan can be shown. */
export function planProblems(plan: Json | null | undefined): string[] {
  const p: string[] = [];
  if (!plan || typeof plan !== 'object') return ['The implementation plan is missing.'];
  if (plan.version !== 2) p.push('The implementation plan is not the adaptive version 2 format.');
  const nodes: Json[] = Array.isArray(plan.runtimeNodes) ? plan.runtimeNodes : [];
  const steps: Json[] = Array.isArray(plan.buildSteps) ? plan.buildSteps : [];
  if (nodes.length < 2) p.push('The implementation plan needs at least two runtime steps.');
  if (!steps.length) p.push('The implementation plan has no numbered build steps.');
  const ids = new Set(nodes.map((n) => n?.id));
  for (const e of plan.runtimeEdges || []) if (!ids.has(e?.from) || !ids.has(e?.to)) p.push(`Runtime edge ${e?.id || '?'} points outside the flow.`);
  for (const s of steps) for (const id of s?.runtimeNodeIds || []) if (!ids.has(id)) p.push(`Build step ${s?.id || '?'} points to missing runtime step ${id}.`);
  return p;
}

type Item = Json & { itemType: 'runtime' | 'step' };
const forRole = (item: Json, role: string) => (item.roles || []).includes(role);

function List({ items, render }: { items?: unknown[]; render: (x: any) => React.ReactNode }) {
  if (!items?.length) return <p className="text-muted">None in this step.</p>;
  return (
    <ul className="list-disc space-y-1 pl-5">
      {items.map((x, i) => (
        <li key={i}>{render(x)}</li>
      ))}
    </ul>
  );
}

function Inspector({ item, onPrev, onNext, atStart, atEnd }: { item: Item; onPrev: () => void; onNext: () => void; atStart: boolean; atEnd: boolean }) {
  const info: Json = item.evidence || {};
  const [open, setOpen] = useState('what-happens');
  const st = STATUS[item.status] || { label: item.status, color: 'var(--grey)' };
  const sec = (id: string, title: string, body: React.ReactNode) => (
    <details key={id} open={open === id} onToggle={(e) => (e.currentTarget as HTMLDetailsElement).open && setOpen(id)} className="border-t border-line py-2">
      <summary className="cursor-pointer text-[13px] font-semibold">{title}</summary>
      <div className="pt-2 text-[13px]">{body}</div>
    </details>
  );
  return (
    <div className="space-y-2">
      <div className="flex gap-1.5">
        <Button size="sm" variant="secondary" disabled={atStart} onClick={onPrev}>
          Previous
        </Button>
        <Button size="sm" variant="secondary" disabled={atEnd} onClick={onNext}>
          Next
        </Button>
      </div>
      <p className="text-[11px] font-bold uppercase tracking-wide text-faint">{item.itemType === 'step' ? `Build step ${item.number}` : `Runtime ${item.order}`}</p>
      <h4 className="text-[15px] font-semibold">{item.title}</h4>
      <span className="inline-flex items-center gap-1.5 text-xs font-semibold" style={{ color: st.color }}>
        <Dot color={st.color} /> {st.label}
      </span>
      <p>{item.outcome}</p>
      {sec('what-happens', 'What happens', <p>{info.narrative || ''}</p>)}
      {sec('files', 'Files', <List items={info.files} render={(f) => <><code>{f.path}</code> — {f.detail || f.change || ''}</>} />)}
      {sec(
        'code',
        'Code',
        info.snippets?.length ? (
          info.snippets.map((s: Json, i: number) => (
            <div key={i} className="mb-2">
              <div className="mb-1 text-[11px] text-faint">
                {s.kind === 'verified' ? 'Verified current code' : 'Proposed change'} · {s.title || s.sourceSection || ''}
              </div>
              <pre className="glass-inset overflow-x-auto rounded-[10px] border border-line p-3 font-mono text-[12px]">{s.code || ''}</pre>
            </div>
          ))
        ) : (
          <p className="text-muted">No code is shown for this step.</p>
        ),
      )}
      {sec('contracts', 'Contracts', <List items={info.contracts} render={(x) => String(x)} />)}
      {sec('dependencies', 'Dependencies', <List items={info.dependencies} render={(x) => String(x)} />)}
      {sec('decisions', 'Decisions', <List items={info.decisions} render={(x) => `${x.status}: ${x.summary}`} />)}
      {sec('tests', 'Tests', <List items={info.tests} render={(x) => <><code>{x.specFile}</code> — {x.scenario} Expected: {x.oracle}</>} />)}
      {sec('markets', 'Markets', <p>{info.markets || 'The specification does not name a market difference for this step.'}</p>)}
      {sec('customer-data', 'Customer data', <p>{info.security || 'No new customer data is named for this step.'}</p>)}
      {sec('sources', 'Source in the specification', <List items={info.sources} render={(x) => `Section ${x.section}: ${x.note}`} />)}
    </div>
  );
}

/** Read-only Implementation Blueprint: runtime flow, numbered build steps and a per-step inspector. The canvas diagram is not ported. */
export function BlueprintPanel({ plan, error, large }: { plan: Json | null | undefined; error?: string; large?: boolean }) {
  const [role, setRole] = useState<string>('overview');
  const [query, setQuery] = useState('');
  const [selected, setSelected] = useState<string | null>(null);
  const problems = error ? [error] : planProblems(plan);

  const view = useMemo(() => {
    if (!plan || problems.length) return { nodes: [] as Json[], steps: [] as Json[], edges: [] as Json[] };
    const q = query.trim().toLowerCase();
    const match = (it: Json) => !q || JSON.stringify(it).toLowerCase().includes(q);
    const nodes = [...(plan.runtimeNodes as Json[])].filter((n) => forRole(n, role) && match(n)).sort((a, b) => a.order - b.order);
    const ids = new Set(nodes.map((n) => n.id));
    const steps = [...(plan.buildSteps as Json[])]
      .filter((s) => forRole(s, role) && match(s) && (s.runtimeNodeIds || []).some((id: string) => ids.has(id)))
      .sort((a, b) => a.number - b.number);
    const edges = ((plan.runtimeEdges || []) as Json[]).filter((e) => ids.has(e.from) && ids.has(e.to) && forRole(e, role));
    return { nodes, steps, edges };
  }, [plan, problems.length, role, query]);

  if (!plan) {
    return (
      <Empty>
        No adaptive implementation plan yet. Run <code>/technical-analysis</code> to author <code>implementation-plan.json</code> from the AI Agent Spec.
      </Empty>
    );
  }
  if (problems.length) {
    return (
      <div className="text-muted">
        <p>The implementation plan cannot be shown.</p>
        <ul className="list-disc pl-5">
          {problems.map((p, i) => (
            <li key={i}>{p}</li>
          ))}
        </ul>
      </div>
    );
  }
  const items: Item[] = [
    ...view.nodes.map((n) => ({ ...n, itemType: 'runtime' as const })),
    ...view.steps.map((s) => ({ ...s, itemType: 'step' as const })),
  ];
  const cur = items.find((i) => i.id === selected) || items[0] || null;
  const idx = cur ? items.indexOf(cur) : -1;
  const edgeLabel = (a: string, b: string) => view.edges.find((e) => e.from === a && e.to === b)?.label as string | undefined;

  return (
    <div className="space-y-3">
      <div>
        <p className="text-[11px] font-bold uppercase tracking-wide text-faint">
          {plan.ticketId} · {String(plan.estimate?.total ?? 'Unsized')} SP · Tier {plan.estimate?.tier || '?'}
        </p>
        <h3 className="text-[15px] font-semibold">{plan.title}</h3>
        <p className="text-muted">{plan.summary}</p>
      </div>
      <div className="flex flex-wrap items-center gap-2">
        <Input type="search" className="max-w-xs" placeholder="Search steps, files, systems" aria-label="Search the implementation plan" value={query} onChange={(e) => setQuery(e.target.value)} />
        <div className="flex gap-1" role="tablist" aria-label="Blueprint audience view">
          {ROLES.map(([id, label]) => (
            <Button key={id} size="sm" variant={role === id ? 'default' : 'secondary'} onClick={() => { setRole(id); setSelected(null); }}>
              {label}
            </Button>
          ))}
        </div>
        <Button size="sm" variant="ghost" onClick={() => { setQuery(''); setRole('overview'); setSelected(null); }}>
          Reset
        </Button>
      </div>
      {!items.length ? (
        <Empty>No step matches the current filters.</Empty>
      ) : (
        <div className={cn('grid gap-3', large ? 'lg:grid-cols-[minmax(0,1fr)_420px]' : 'xl:grid-cols-[minmax(0,1fr)_340px]')}>
          <div className="space-y-4">
            <section>
              <h4 className="mb-2 text-[13px] font-semibold">How the finished change runs</h4>
              <div className="flex flex-wrap items-stretch gap-2">
                {view.nodes.map((n, i) => (
                  <div key={n.id} className="flex items-center gap-2">
                    <button type="button" onClick={() => setSelected(n.id)} className="text-left">
                      <Inset className={cn('w-56', cur?.id === n.id && 'ring-2 ring-accent')}>
                        <span className="text-[11px] font-semibold text-faint">{n.order}</span>
                        <span className="block text-[13px] font-semibold">{n.title}</span>
                        <span className="line-clamp-3 text-xs text-muted">{n.outcome}</span>
                      </Inset>
                    </button>
                    {i < view.nodes.length - 1 && (
                      <span className="flex max-w-[110px] flex-col items-center text-[10.5px] text-faint">
                        <ArrowRight className="size-4" />
                        {edgeLabel(n.id, view.nodes[i + 1].id)}
                      </span>
                    )}
                  </div>
                ))}
              </div>
            </section>
            <section>
              <h4 className="mb-2 text-[13px] font-semibold">How we will build it</h4>
              <div className="space-y-1.5">
                {view.steps.map((s) => {
                  const st = STATUS[s.status] || { label: s.status, color: 'var(--grey)' };
                  return (
                    <button key={s.id} type="button" onClick={() => setSelected(s.id)} className="block w-full text-left">
                      <Inset className={cn('flex items-start gap-3', cur?.id === s.id && 'ring-2 ring-accent')}>
                        <span className="grid size-6 flex-none place-items-center rounded-lg bg-fill font-mono text-[11px] font-semibold">{s.number}</span>
                        <span className="min-w-0 flex-1">
                          <span className="block text-[13px] font-semibold">{s.title}</span>
                          <span className="block text-xs text-muted">{s.outcome}</span>
                        </span>
                        <Badge variant="default" style={{ color: st.color }}>
                          {st.label}
                        </Badge>
                      </Inset>
                    </button>
                  );
                })}
              </div>
            </section>
          </div>
          {cur && (
            <aside className="glass-inset min-w-0 self-start rounded-[10px] p-3.5" aria-live="polite">
              <Inspector
                key={cur.id}
                item={cur}
                atStart={idx <= 0}
                atEnd={idx >= items.length - 1}
                onPrev={() => setSelected(items[idx - 1]?.id ?? null)}
                onNext={() => setSelected(items[idx + 1]?.id ?? null)}
              />
            </aside>
          )}
        </div>
      )}
    </div>
  );
}
