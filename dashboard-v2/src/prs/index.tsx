import * as React from 'react';
import { useNavigate } from 'react-router-dom';
import { RefreshCw } from 'lucide-react';
import { Pane, Card } from '@/components/shell';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { api, routes } from '@/lib/api';
import {
  STAGE_LABELS, VERDICT_LABELS, applyBaseline, markAllSeen, nextAction, pruneSeen, relativeAge,
  sizeBucket, sortCards, unseenActivity,
  type Action, type Pr, type PrsData, type Seen,
} from './model';

const POLL_MS = 5 * 60 * 1000;
const SEEN_KEY = 'brompton-pr-seen';

function readSeen(): Seen {
  try { return JSON.parse(localStorage.getItem(SEEN_KEY) || '{}') || {}; } catch { return {}; }
}
function writeSeen(seen: Seen) {
  try { localStorage.setItem(SEEN_KEY, JSON.stringify(seen)); } catch { /* storage blocked */ }
}

const TONE: Record<string, string> = {
  red: 'var(--red)', amber: 'var(--amber)', green: 'var(--green)', grey: 'var(--grey)', draft: 'var(--faint)',
};

function Ext({ href, children, onOpen, className }: { href: string; children: React.ReactNode; onOpen?: () => void; className?: string }) {
  return (
    <a
      href={href} target="_blank" rel="noopener noreferrer" onClick={onOpen} onAuxClick={onOpen}
      className={className ?? 'text-accent-text hover:underline'}
    >
      {children}
    </a>
  );
}

function ActionLine({ action, age, extra }: { action: Action; age?: string; extra?: React.ReactNode }) {
  return (
    <div className="mb-1.5 flex items-center gap-2 text-xs font-semibold">
      <span className="status-dot" style={{ ['--c' as string]: TONE[action.tone] }} aria-hidden="true" />
      <span>{action.label}</span>
      {age ? <span className="font-normal text-faint">{age}</span> : null}
      {extra ? <span className="ml-auto">{extra}</span> : null}
    </div>
  );
}

function PrCard({ pr, kind, seen, onOpen }: { pr: Pr; kind: 'review' | 'mine'; seen: Seen; onOpen: (pr: Pr) => void }) {
  const navigate = useNavigate();
  const action = nextAction(pr, kind);
  const fresh = kind === 'mine' ? unseenActivity(pr, seen) : [];
  const repo = pr.repo.split('/')[1] || pr.repo;
  const bucket = sizeBucket(pr.size);
  const open = () => onOpen(pr);
  const c = pr.checks;
  const failing = c?.state === 'failing' && (kind === 'review' || action.key === 'checks-failing');
  const quote = kind === 'mine' && action.key === 'changes'
    ? (pr.activity || []).find((a) => a.kind === 'review' && a.state === 'CHANGES_REQUESTED' && a.excerpt) : undefined;

  const chips: [string, string][] = [];
  if (pr.conflicts && action.key !== 'conflicts') chips.push(['text-red', 'Conflicts']);
  if (pr.behind && action.key !== 'behind') chips.push(['text-amber', 'Behind base']);
  if (c && c.state !== 'none' && !['checks-failing', 'checks-running'].includes(action.key)) {
    if (c.state === 'failing') chips.push(['text-red', `${c.failing.length} failing`]);
    else if (c.state === 'pending') chips.push(['text-amber', `${c.pending ?? 0} running`]);
    else if (c.state === 'passing') chips.push(['text-green', 'Checks pass']);
  } else if (!c || c.state === 'none') chips.push(['text-faint', 'No checks']);

  const icon: Record<string, string> = { APPROVED: '✓', CHANGES_REQUESTED: '✕', COMMENTED: '💬', DISMISSED: '–' };
  const tone: Record<string, string> = { APPROVED: 'text-green', CHANGES_REQUESTED: 'text-red' };

  return (
    <article className="glass-inset rounded-[10px] border-l-[3px] px-3 py-2.5" style={{ borderLeftColor: TONE[action.tone] }}>
      <ActionLine
        action={action}
        age={kind === 'review' ? `opened ${relativeAge(pr.createdAt)}` : `updated ${relativeAge(pr.updatedAt)}`}
        extra={fresh.length ? <Badge variant="amber">{fresh.length} new</Badge> : null}
      />
      <div className="flex flex-wrap items-center gap-2 text-xs text-muted">
        <span className="font-mono">{repo} #{pr.number}</span>
        {pr.ticketId ? (
          pr.localTicket ? (
            <button
              type="button" className="rounded-full bg-fill px-2 py-0.5 text-[11px] text-accent-text hover:bg-fill-strong"
              title={`Open ${pr.localTicket.id} in the Tickets view`}
              onClick={() => navigate(`/tickets/${encodeURIComponent(pr.localTicket!.id)}`)}
            >
              {pr.localTicket.id}{pr.localTicket.stage ? ` · ${STAGE_LABELS[pr.localTicket.stage] || pr.localTicket.stage}` : ''} →
            </button>
          ) : (
            <span className="rounded-full bg-fill px-2 py-0.5 text-[11px]" title="No local ticket folder">{pr.ticketId}</span>
          )
        ) : null}
        {bucket && pr.size ? (
          <span title={`${pr.size.additions} lines added, ${pr.size.deletions} removed, ${pr.size.files} files`}>
            <span className="mr-1 rounded bg-fill px-1.5 py-px text-[10px] font-semibold">{bucket}</span>
            <span className="text-green">+{pr.size.additions}</span> <span className="text-red">−{pr.size.deletions}</span> · {pr.size.files} file{pr.size.files === 1 ? '' : 's'}
          </span>
        ) : null}
      </div>
      <div className="mt-1 text-[13px] font-medium">
        <Ext href={pr.links.conversation} onOpen={open} className="hover:text-accent-text hover:underline">{pr.title}</Ext>
      </div>
      {failing && c ? (
        <ul className="mt-1.5 list-disc pl-5 text-xs text-red" aria-label="Failing checks">
          {c.failing.map((f) => (
            <li key={f.name}>{f.url ? <Ext href={f.url} onOpen={open} className="hover:underline">{f.name}</Ext> : f.name}</li>
          ))}
        </ul>
      ) : null}
      {quote?.excerpt ? (
        <blockquote className="mt-1.5 border-l-2 border-line-strong pl-2 text-xs italic text-muted">
          <Ext href={quote.url} onOpen={open} className="hover:underline">“{quote.excerpt}”</Ext>
        </blockquote>
      ) : null}
      <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs">
        {kind === 'review' ? <span className="text-faint">by {pr.author}</span> : null}
        {kind === 'mine' ? (
          <ul className="flex flex-wrap gap-2" aria-label="Reviewers">
            {(pr.verdicts || []).map((v) => (
              <li key={v.login} className={tone[v.state] || 'text-muted'}>
                <Ext href={v.url} onOpen={open} className="hover:underline">{v.login} <span aria-hidden="true">{icon[v.state] || ''}</span></Ext>
                <span className="sr-only"> {VERDICT_LABELS[v.state] || v.state}</span>
              </li>
            ))}
            {(pr.pendingReviewers || []).map((p) => (
              <li key={p} className="text-faint" title="Waiting">{p} <span aria-hidden="true">⏳</span><span className="sr-only"> waiting</span></li>
            ))}
          </ul>
        ) : null}
        {chips.map(([cls, label]) => <span key={label} className={cls}>{label}</span>)}
        <span className="ml-auto flex gap-3">
          <Ext href={pr.links.conversation} onOpen={open}>Conversation</Ext>
          <Ext href={pr.links.files} onOpen={open}>Files</Ext>
          <Ext href={pr.links.checks} onOpen={open}>Checks</Ext>
        </span>
      </div>
      {fresh.length ? (
        <details className="mt-2 text-xs">
          <summary className="cursor-pointer text-muted">{fresh.length} new since you last looked</summary>
          <ul className="mt-1 space-y-1" aria-label="New since you last looked">
            {fresh.slice(0, 6).map((a, i) => (
              <li key={`${a.url}-${i}`}>
                <Ext href={a.url} onOpen={open}>
                  {a.author} · {a.kind === 'line-comment' ? 'line comment' : a.kind}{a.path ? ` on ${a.path}` : ''}
                </Ext>{' '}
                <span className="text-faint">{relativeAge(a.at)}</span>
                {a.excerpt ? <div className="text-muted">{a.excerpt}</div> : null}
              </li>
            ))}
            {fresh.length > 6 ? <li className="text-faint">and {fresh.length - 6} more</li> : null}
          </ul>
        </details>
      ) : null}
    </article>
  );
}

function RecentCard({ pr }: { pr: Pr }) {
  const merged = pr.state === 'MERGED';
  const action: Action = { key: 'recent', label: merged ? 'Merged' : 'Closed', tone: merged ? 'green' : 'grey', group: 'you' };
  const repo = pr.repo.split('/')[1] || pr.repo;
  return (
    <article className="glass-inset rounded-[10px] border-l-[3px] px-3 py-2" style={{ borderLeftColor: TONE[action.tone] }}>
      <ActionLine action={action} age={relativeAge(pr.mergedAt || pr.closedAt)} />
      <div className="text-xs text-muted"><span className="font-mono">{repo} #{pr.number}</span></div>
      <div className="text-[13px] font-medium"><Ext href={pr.links.conversation} className="hover:text-accent-text hover:underline">{pr.title}</Ext></div>
    </article>
  );
}

function Empty({ show, text }: { show: boolean; text: string }) {
  return show ? <p className="py-2 text-xs text-faint">{text}</p> : null;
}

export default function PrsView() {
  const [data, setData] = React.useState<PrsData | null>(null);
  const [loading, setLoading] = React.useState(false);
  const [seen, setSeen] = React.useState<Seen>(readSeen);
  const busy = React.useRef(false);

  const load = React.useCallback(async (force = false) => {
    if (busy.current) return;
    busy.current = true;
    setLoading(true);
    let next: PrsData | null = null;
    try {
      next = await api.get<PrsData>(routes.prs, { query: force ? { refresh: 1 } : undefined });
      setData(next);
    } catch (err) {
      const message = err instanceof Error ? err.message : String(err);
      setData((d) => ({ ...(d || {}), error: { message } }));
    } finally {
      busy.current = false;
      setLoading(false);
    }
    if (next && !next.error) {
      const merged = pruneSeen(applyBaseline(readSeen(), next), next);
      writeSeen(merged);
      setSeen(merged);
    }
  }, []);

  React.useEffect(() => {
    void load();
    const timer = setInterval(() => { if (document.visibilityState === 'visible') void load(true); }, POLL_MS);
    const onVis = () => { if (document.visibilityState === 'visible') void load(); };
    document.addEventListener('visibilitychange', onVis);
    return () => { clearInterval(timer); document.removeEventListener('visibilitychange', onVis); };
  }, [load]);

  const markSeen = React.useCallback((pr: Pr) => {
    if (!data?.fetchedAt || !(data.mine || []).some((p) => p.url === pr.url)) return;
    const next = { ...readSeen(), [pr.url]: data.fetchedAt };
    writeSeen(next); // card stays as is until next load, so the clicked link does not jump
  }, [data]);

  const needs = sortCards(data?.needsReview, 'review');
  const mine = sortCards(data?.mine, 'mine');
  const recent = data?.recent || [];
  const newCount = mine.reduce((n, pr) => n + unseenActivity(pr, seen).length, 0);
  const loaded = !!data;

  return (
    <Pane className="flex-1 p-5">
      <div className="mb-3 flex items-center gap-3">
        <span className="text-xs text-muted">
          {data ? `As ${data.login || 'unknown'} in ${data.owner || 'GitHub'} · updated ${relativeAge(data.fetchedAt)}` : 'Loading pull requests...'}
        </span>
        <div className="ml-auto flex gap-2">
          <Button variant="outline" size="sm" disabled={!newCount} onClick={() => { const n = markAllSeen(readSeen(), data); writeSeen(n); setSeen(n); }}>
            Mark all seen
          </Button>
          <Button variant="outline" size="sm" disabled={loading} onClick={() => void load(true)}>
            <RefreshCw className={loading ? 'animate-spin' : ''} /> {loading ? 'Refreshing...' : 'Refresh'}
          </Button>
        </div>
      </div>
      {data?.error ? <div role="alert" className="mb-3 rounded-[10px] bg-fill px-3 py-2 text-xs text-red">{data.error.message}</div> : null}
      {data?.errors?.length ? (
        <div className="mb-3 rounded-[10px] bg-fill px-3 py-2 text-xs text-amber">
          Could not load {data.errors.map((e) => e.pr).join(', ')}: {data.errors[0].message}
        </div>
      ) : null}
      <div className="grid grid-cols-1 gap-4 xl:grid-cols-2">
        <Card className="space-y-2.5">
          <h2 className="flex items-center gap-2 text-[15px] font-semibold">Needs my review <Badge variant="amber">{needs.length}</Badge></h2>
          {needs.map((pr) => <PrCard key={pr.url} pr={pr} kind="review" seen={seen} onOpen={markSeen} />)}
          <Empty show={loaded && !needs.length} text="Nobody is waiting on your review." />
        </Card>
        <Card className="space-y-2.5">
          <h2 className="flex items-center gap-2 text-[15px] font-semibold">
            My PRs <Badge>{mine.length}</Badge>{newCount ? <Badge variant="amber">{newCount} new</Badge> : null}
          </h2>
          {mine.map((pr) => <PrCard key={pr.url} pr={pr} kind="mine" seen={seen} onOpen={markSeen} />)}
          <Empty show={loaded && !mine.length} text="You have no open pull requests." />
          <h3 className="pt-2 text-xs font-semibold uppercase tracking-wide text-faint">Merged or closed in the last 7 days</h3>
          {recent.map((pr) => <RecentCard key={pr.url} pr={pr} />)}
          <Empty show={loaded && !recent.length} text="Nothing in the last 7 days." />
        </Card>
      </div>
    </Pane>
  );
}
