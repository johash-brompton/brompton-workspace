import { useState, type ReactNode } from 'react';
import { Check, X } from 'lucide-react';
import { Checkbox } from '@/components/ui/checkbox';
import { Input } from '@/components/ui/input';
import { cn } from '@/lib/utils';
import { Dot } from './bits';
import {
  ROW_STATE_COLOR,
  TYPE_LABELS,
  allRows,
  dateTime,
  parseDate,
  parseReference,
  rowState,
  stageLabel,
  stripMd,
  timeAgo,
  typeLabel,
  type Json,
  type Overview,
  type Row,
} from './model';

function Section({ title, meta, right, children }: { title: string; meta?: ReactNode; right?: ReactNode; children: ReactNode }) {
  return (
    <section className="border-b border-line py-3 last:border-0">
      <header className="mb-2 flex items-center gap-2">
        <h3 className="text-[13px] font-semibold">{title}</h3>
        {meta && <span className="text-xs tabular-nums text-faint">{meta}</span>}
        {right && <div className="ml-auto">{right}</div>}
      </header>
      {children}
    </section>
  );
}

const linkBtn = 'text-xs text-accent-text hover:underline';
const field = 'grid gap-1 text-xs text-muted';
const selectCls = 'h-8 w-full rounded-md border-0 bg-fill px-2 text-[13px] text-fg';

function PropsEditor({ m, onPatch }: { m: Json; onPatch: (p: Json) => void }) {
  const reqs = m.requirementsSummary || { green: 0, red: 0 };
  const dsp: Json | null = m.devStoryPoints || null;
  const persistSp = (totalRaw: string, tierRaw: string) => {
    if (totalRaw === '' && !tierRaw) return onPatch({ devStoryPoints: null });
    const t = totalRaw === '' ? null : Number(totalRaw);
    onPatch({
      devStoryPoints: {
        ...(dsp || {}),
        total: typeof t === 'number' && !Number.isNaN(t) ? t : dsp?.total ?? 0,
        tier: tierRaw || dsp?.tier || 'M',
        baseScopeSp: dsp?.baseScopeSp ?? 0,
        uiAndSdkSp: dsp?.uiAndSdkSp ?? 0,
        cmsAndExternalSp: dsp?.cmsAndExternalSp ?? 0,
        ssrAndBlastRadiusSp: dsp?.ssrAndBlastRadiusSp ?? 0,
        rationale: dsp?.rationale || '',
        referenceTickets: Array.isArray(dsp?.referenceTickets) ? dsp.referenceTickets : [],
      },
    });
  };
  const [sp, setSp] = useState(dsp?.total != null ? String(dsp.total) : '');
  const [tier, setTier] = useState(dsp?.tier || '');
  const [green, setGreen] = useState(String(reqs.green ?? 0));
  const [red, setRed] = useState(String(reqs.red ?? 0));
  const [po, setPo] = useState(String(m.openPoQuestionsCount ?? 0));
  const patchReqs = (g: string, r: string) => onPatch({ requirementsSummary: { total: Number(g || 0) + Number(r || 0), green: Number(g || 0), red: Number(r || 0) } });
  return (
    <div className="mb-3 grid gap-2.5 rounded-[10px] bg-panel-2 p-3">
      <label className={field}>
        Type
        <select className={selectCls} aria-label="Ticket type" value={m.ticketType || 'STORY'} onChange={(e) => onPatch({ ticketType: e.target.value })}>
          {Object.entries(TYPE_LABELS).map(([k, l]) => (
            <option key={k} value={k}>
              {l}
            </option>
          ))}
        </select>
      </label>
      <div className="grid grid-cols-2 gap-2">
        <label className={field}>
          Criteria ready
          <Input type="number" min={0} max={50} value={green} onChange={(e) => setGreen(e.target.value)} onBlur={() => patchReqs(green, red)} />
        </label>
        <label className={field}>
          Criteria blocked
          <Input type="number" min={0} max={50} value={red} onChange={(e) => setRed(e.target.value)} onBlur={() => patchReqs(green, red)} />
        </label>
      </div>
      <label className={field}>
        Open PO questions
        <Input type="number" min={0} max={20} value={po} onChange={(e) => setPo(e.target.value)} onBlur={() => onPatch({ openPoQuestionsCount: Number(po || 0) })} />
      </label>
      <div className="grid grid-cols-2 gap-2">
        <label className={field}>
          Dev SPs
          <Input type="number" min={0} max={20} step={0.5} placeholder="—" value={sp} onChange={(e) => setSp(e.target.value)} onBlur={() => persistSp(sp, tier)} />
        </label>
        <label className={field}>
          Tier
          <select
            className={selectCls}
            aria-label="Complexity tier"
            value={tier}
            onChange={(e) => {
              setTier(e.target.value);
              persistSp(sp, e.target.value);
            }}
          >
            <option value="">—</option>
            <option value="S">S Concise</option>
            <option value="M">M Standard</option>
            <option value="L">L Deep</option>
          </select>
        </label>
      </div>
      <label className="flex items-center gap-2 text-[13px]">
        <Checkbox checked={!!m.workingFallbackAvailable} onCheckedChange={(c) => onPatch({ workingFallbackAvailable: c === true })} />
        Fallback ready
      </label>
      <label className="flex items-center gap-2 text-[13px]">
        <Checkbox checked={!!m.wikiStowed} onCheckedChange={(c) => onPatch({ wikiStowed: c === true })} />
        Saved to knowledge base
      </label>
    </div>
  );
}

function activityEntries(m: Json, agentState: Json | undefined) {
  const entries: { at: unknown; text: string; who: string; tone: string }[] = [];
  for (const a of (agentState?.agents as Json[]) || []) {
    if (a.ticketId !== m.ticketId) continue;
    const who = a.name || 'Agent';
    for (const s of a.timeline || []) if (s?.label) entries.push({ at: s.at, text: s.label, who, tone: 'var(--blue)' });
    if (!(a.timeline || []).length && a.message && a.updatedAt) entries.push({ at: a.updatedAt, text: a.message, who, tone: 'var(--blue)' });
  }
  const js = m.jiraSync;
  if (js?.lastSyncedAt) entries.push({ at: js.lastSyncedAt, text: 'Jira baseline synced', who: 'Jira check', tone: 'var(--grey)' });
  if (js?.lastCheckedAt && js.lastCheckedAt !== js.lastSyncedAt)
    entries.push({ at: js.lastCheckedAt, text: js.stale ? 'Jira changes found' : 'Jira checked, no changes', who: 'Jira check', tone: js.stale ? 'var(--red)' : 'var(--grey)' });
  if (m.lastUpdated) entries.push({ at: m.lastUpdated, text: 'Manifest updated', who: 'Workspace', tone: 'var(--grey)' });
  return entries
    .filter((e) => parseDate(e.at))
    .sort((a, b) => parseDate(b.at)!.getTime() - parseDate(a.at)!.getTime())
    .slice(0, 4);
}

function Rel({ id, title, sp, state, local, onOpen }: { id: string; title: string; sp: unknown; state: Row | null; local: boolean; onOpen: (id: string) => void }) {
  const color = state ? ROW_STATE_COLOR[rowState(state)] : 'var(--grey)';
  const inner = (
    <>
      <Dot color={color} />
      <span className="font-mono text-xs font-semibold">{id}</span>
      <span className="min-w-0 flex-1 truncate text-xs text-muted" title={title}>
        {title}
      </span>
      {sp != null && sp !== '' && <span className="text-xs tabular-nums text-faint">{String(sp)}</span>}
    </>
  );
  const cls = 'flex w-full items-center gap-2 rounded-lg px-1.5 py-1.5 text-left hover:bg-fill';
  return local ? (
    <button type="button" className={cls} onClick={() => onOpen(id)}>
      {inner}
    </button>
  ) : (
    <a className={cls} href={`https://brompton.atlassian.net/browse/${encodeURIComponent(id)}`} target="_blank" rel="noopener noreferrer" title="Not in this workspace. Opens Jira.">
      {inner}
    </a>
  );
}

interface Props {
  ticket: Json;
  overview: Overview;
  onOpen: (id: string) => void;
  goOverview: () => void;
  onPatch: (p: Json) => void;
}

export function DetailsRail({ ticket, overview, onOpen, goOverview, onPatch }: Props) {
  const m: Json = ticket.manifest;
  const [editing, setEditing] = useState(false);
  const rows = allRows(overview);
  const byId = new Map(rows.map((r) => [r.id, r]));
  const epicId: string | null = m.ticketType === 'EPIC' ? m.ticketId : m.parentEpicId || null;
  const commit = String(m.verifiedCommit || '').match(/[0-9a-f]{7,40}/i)?.[0];
  const branch = String(m.verifiedCommit || '').split('@')[0].trim();
  const me = byId.get(m.ticketId);
  const color = me ? ROW_STATE_COLOR[rowState(me)] : 'var(--grey)';
  const matrix: Json[] = ticket.briefStructured?.matrixRows || [];
  const greenCount = matrix.filter((r) => r.statusColor !== 'RED').length;
  const entries = activityEntries(m, overview.agentState);

  // Related: depends on, sized against, same-epic siblings (as app.js relatedTicketRows).
  const related: { id: string; title: string; sp: unknown; row: Row | null; local: boolean }[] = [];
  const seen = new Set<string>([m.ticketId]);
  const push = (rawId: string, extra: { title?: string; sp?: unknown } = {}) => {
    const id = String(rawId || '').toUpperCase();
    if (!id || seen.has(id)) return;
    seen.add(id);
    const row = byId.get(id) || null;
    related.push({ id, title: extra.title || row?.title || '', sp: extra.sp ?? row?.sp ?? null, row, local: !!row });
  };
  for (const d of m.dependsOn || []) push(d);
  for (const ref of m.devStoryPoints?.referenceTickets || []) {
    const p = parseReference(ref);
    if (p.id) push(p.id, { title: p.scope, sp: p.sp });
  }
  const sib = ((epicId && overview.epicHierarchies?.[epicId]?.children) || []).filter((c: Json) => c.ticketId !== m.ticketId);
  const same = sib.filter((c: Json) => m.implementationPhase && c.implementationPhase === m.implementationPhase);
  for (const c of [...same, ...sib].slice(0, 4)) push(c.ticketId);

  const dl: [string, ReactNode][] = [
    ['Status', <span key="s" className="inline-flex items-center gap-1.5"><Dot color={color} />{stageLabel(m.workflowStage)}</span>],
    ['Type', typeLabel(m.ticketType)],
  ];
  if (epicId && epicId !== m.ticketId)
    dl.push(['Epic', <button key="e" type="button" className={linkBtn} onClick={() => onOpen(epicId)}>{epicId}</button>]);
  if (m.implementationPhase) dl.push(['Wave', m.implementationPhase]);
  dl.push(['Model', m.recommendedModel || 'Tier Standard']);
  if ((m.targetRepositories || []).length)
    dl.push([m.targetRepositories.length > 1 ? 'Repositories' : 'Repository', <span key="r" className="flex flex-wrap gap-1">{m.targetRepositories.map((r: string) => <code key={r} className="rounded bg-fill px-1">{r}</code>)}</span>]);
  if (commit) dl.push(['Verified', <code key="c" className="rounded bg-fill px-1">{branch && branch !== commit ? `${branch} @ ` : ''}{commit.slice(0, 8)}</code>]);
  dl.push(['PO questions', String(m.openPoQuestionsCount ?? 0)], ['Fallback', m.workingFallbackAvailable ? 'Ready' : 'Not yet'], ['Updated', dateTime(m.lastUpdated)]);
  if (m.jiraSync?.lastCheckedAt) dl.push(['Jira check', timeAgo(m.jiraSync.lastCheckedAt)]);

  return (
    <>
      <Section
        title="Details"
        right={
          <button type="button" id="togglePropsBtn" className={linkBtn} aria-expanded={editing} title="Edit counts, flags, and metadata" onClick={() => setEditing((v) => !v)}>
            {editing ? 'Done' : 'Edit'}
          </button>
        }
      >
        {editing && <PropsEditor key={JSON.stringify([m.lastUpdated, m.openPoQuestionsCount, m.requirementsSummary, m.devStoryPoints])} m={m} onPatch={onPatch} />}
        <dl className="grid grid-cols-[88px_minmax(0,1fr)] gap-x-2 gap-y-1.5 text-[12.5px]">
          {dl.map(([k, v]) => (
            <div key={k} className="contents">
              <dt className="text-faint">{k}</dt>
              <dd className="min-w-0 break-words">{v || <span className="text-muted">—</span>}</dd>
            </div>
          ))}
        </dl>
      </Section>
      <Section title="Agent activity">
        {entries.length ? (
          <ol className="space-y-2">
            {entries.map((e, i) => (
              <li key={i} className="flex gap-2">
                <Dot color={e.tone} className="mt-1.5" />
                <div className="min-w-0">
                  <p className="text-[12.5px]">{e.text}</p>
                  <span className="text-xs text-faint">
                    {e.who}, {timeAgo(e.at)}
                  </span>
                </div>
              </li>
            ))}
          </ol>
        ) : (
          <p className="text-xs text-faint">No agent has worked on this ticket yet.</p>
        )}
      </Section>
      {matrix.length > 0 && (
        <Section title="Acceptance criteria" meta={`${greenCount} of ${matrix.length}`}>
          <ul className="space-y-1.5">
            {matrix.slice(0, 3).map((r) => {
              const red = r.statusColor === 'RED';
              return (
                <li key={r.id} className="flex items-start gap-2 text-[12.5px]">
                  <span className={cn('mt-0.5 flex-none', red ? 'text-red' : 'text-green')}>{red ? <X className="size-3.5" /> : <Check className="size-3.5" />}</span>
                  <span className="line-clamp-2" title={stripMd(r.requestedBehavior)}>
                    {stripMd(r.requestedBehavior) || r.id}
                  </span>
                </li>
              );
            })}
          </ul>
          {matrix.length > 3 && (
            <button type="button" className={cn(linkBtn, 'mt-1.5')} onClick={goOverview}>
              {matrix.length - 3} more {matrix.length - 3 === 1 ? 'criterion' : 'criteria'}
            </button>
          )}
        </Section>
      )}
      {related.length > 0 && (
        <Section title="Related tickets">
          {related.slice(0, 6).map((r) => (
            <Rel key={r.id} id={r.id} title={r.title} sp={r.sp} state={r.row} local={r.local} onOpen={onOpen} />
          ))}
        </Section>
      )}
    </>
  );
}