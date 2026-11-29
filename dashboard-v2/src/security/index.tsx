import { useCallback, useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { RefreshCw } from 'lucide-react';
import { Card, Inset, Pane } from '@/components/shell';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { api, openEvents, routes } from '@/lib/api';
import { FixDialog } from './FixDialog';
import {
  RUNS_IN, STAGE_LABELS, ageText, fixDetailModel, shortSha, tierRank, whereText,
  type Batch, type Finding, type Repo, type SecurityPayload, type Unit, type VersionInfo,
} from './model';
import { CmdLine, CopyButton, DevopsChip, EffortChip, LinkButton, Note, TierPill, TierStrip } from './parts';

const LIST_LIMIT = 25;

function VersionBanner({ v }: { v?: VersionInfo }) {
  if (!v || v.verdict === 'current') return null;
  const what =
    v.verdict === 'outdated'
      ? `The installed sec-baseline is outdated: ${v.differingFiles} file(s) differ from release ${v.latestTag}. /security-scan will refuse to scan until it is updated.`
      : v.verdict === 'missing'
        ? 'sec-baseline is not installed in ~/.claude/skills/sec-baseline.'
        : v.verdict === 'unknown'
          ? `Could not check sec-baseline against GitHub${v.releaseError ? ` (${v.releaseError})` : ''}. Unknown is not current.`
          : v.verdict;
  return (
    <Card className="flex flex-col gap-2 border-l-2 border-l-amber" role="status">
      <p className="text-[13px] text-amber">{what}</p>
      {v.updateCommand && (
        <>
          <CmdLine cmd={v.updateCommand} />
          <Note>Run it in your own terminal: it runs code fetched from GitHub, pinned to the release tag.</Note>
        </>
      )}
    </Card>
  );
}

function Coverage({ coverage = [] }: { coverage?: Repo['coverage'] }) {
  const ran = coverage.filter((c) => c.state === 'ran').map((c) => c.scanner);
  const gaps = coverage.filter((c) => c.state !== 'ran' && c.state !== 'not-applicable');
  return (
    <div className="flex flex-col gap-1.5 text-xs">
      <div className="flex flex-wrap items-center gap-1.5">
        <span className="text-muted">Ran</span>
        {ran.length ? ran.map((s) => <Badge key={s}>{s}</Badge>) : <span className="text-muted">none</span>}
      </div>
      {gaps.length > 0 && (
        <div>
          <span className="font-medium text-amber">Coverage gaps</span>
          <ul className="ml-4 list-disc">
            {gaps.map((g) => (
              <li key={g.scanner}>
                <strong>{g.scanner}</strong> <span className="text-muted">{g.state}</span>
                {g.detail ? `: ${g.detail}` : ''}
              </li>
            ))}
          </ul>
          <Note>No findings from these scanners is not a clean result.</Note>
        </div>
      )}
    </div>
  );
}

function UnitRow({ repo, u, onDetail, nested }: { repo: Repo; u: Unit; onDetail: (r: Repo, k: 'unit' | 'batch', key: string) => void; nested?: boolean }) {
  const a = u.assessment;
  const sp = a?.agent?.effort?.sp ?? a?.baseline?.effort?.sp;
  const runsKey = a?.facts?.runsIn;
  const runs = runsKey ? RUNS_IN[runsKey]?.[0] || runsKey : '';
  return (
    <li className={`flex items-center gap-2 ${nested ? 'py-1' : 'rounded-md bg-panel-2 px-3 py-2'}`}>
      <TierPill tier={u.tier} />
      <span className="flex min-w-0 flex-1 flex-wrap items-center gap-1.5 text-[13px]">
        <span className="truncate">{u.title}</span>
        {runs && <span className="text-muted">· {runs}</span>}
        {u.ticket && <Badge>{u.ticket.ticketId}</Badge>}
        <DevopsChip unit={u} />
      </span>
      <EffortChip sp={sp} />
      <Button variant="secondary" size="sm" onClick={() => onDetail(repo, 'unit', u.key)}>Fix details</Button>
    </li>
  );
}

function BatchRow({ repo, b, onDetail }: { repo: Repo; b: Batch; onDetail: (r: Repo, k: 'unit' | 'batch', key: string) => void }) {
  const members = b.unitKeys.map((k) => (repo.units || []).find((u) => u.key === k)).filter((u): u is Unit => Boolean(u));
  return (
    <li className="rounded-md bg-panel-2 px-3 py-2">
      <div className="flex items-center gap-2">
        <TierPill tier={b.tier} />
        <span className="flex min-w-0 flex-1 items-center gap-1.5 text-[13px]">
          <Badge variant="accent">Batch of {members.length}</Badge>
          <span className="truncate">{b.title}</span>
        </span>
        <EffortChip sp={b.agent?.effort?.sp ?? b.effort?.sp} />
        <Button size="sm" onClick={() => onDetail(repo, 'batch', b.key)}>Fix details</Button>
      </div>
      <ul className="mt-1 ml-4 flex flex-col border-l border-line pl-3">
        {members.map((u) => <UnitRow key={u.key} repo={repo} u={u} onDetail={onDetail} nested />)}
      </ul>
    </li>
  );
}

function UnitsBlock({ repo, onDetail }: { repo: Repo; onDetail: (r: Repo, k: 'unit' | 'batch', key: string) => void }) {
  const units = repo.units || [];
  if (!units.length) return null;
  const batches = [...(repo.batches || [])].sort((a, b) => tierRank(a.tier) - tierRank(b.tier));
  const inBatch = new Set(batches.flatMap((b) => b.unitKeys));
  const loose = units.filter((u) => !inBatch.has(u.key)).sort((a, b) => tierRank(a.tier) - tierRank(b.tier));
  const assessed = units.some((u) => u.assessment);
  return (
    <details open>
      <summary className="cursor-pointer text-[13px] font-medium">
        Fix units <Badge>{units.length}</Badge>{' '}
        {batches.length > 0 && <Badge>{batches.length} batch{batches.length === 1 ? '' : 'es'}</Badge>}
      </summary>
      {!assessed && (
        <Note>
          Effort, blast radius and Jira drafts appear after <code className="font-mono">node scripts/sec-units.mjs {repo.name} --write</code>, which /security-scan runs for you.
        </Note>
      )}
      <ul className="mt-2 flex flex-col gap-1.5">
        {batches.map((b) => <BatchRow key={b.key} repo={repo} b={b} onDetail={onDetail} />)}
        {loose.map((u) => <UnitRow key={u.key} repo={repo} u={u} onDetail={onDetail} />)}
      </ul>
    </details>
  );
}

function FindingsBlock({ repo, onDetail, onTicket }: { repo: Repo; onDetail: (r: Repo, k: 'unit' | 'batch', key: string) => void; onTicket: (id: string) => void }) {
  const all: Finding[] = repo.findings || [];
  if (!all.length) return <Note>No open P0 or P1 findings in this run.</Note>;
  const shown = all.slice(0, LIST_LIMIT);
  const untracked = all.filter((f) => !f.ticket).length;
  const more = all.length - shown.length + (repo.findingsTruncated ? 1 : 0);
  return (
    <details open={all.some((f) => f.tier === 'P0')}>
      <summary className="cursor-pointer text-[13px] font-medium">
        Open P0/P1 findings <Badge>{all.length}{repo.findingsTruncated ? '+' : ''}</Badge>{' '}
        {untracked > 0 && <Badge variant="amber">{untracked} not tracked</Badge>}
      </summary>
      <div className="mt-2 overflow-auto">
        <table className="w-full text-left text-[13px]">
          <thead>
            <tr className="text-[11px] uppercase tracking-wide text-muted">
              <th className="py-1 pr-3 font-medium">Tier</th><th className="py-1 pr-3 font-medium">Finding</th>
              <th className="py-1 pr-3 font-medium">Verified</th><th className="py-1 font-medium">Ticket</th>
            </tr>
          </thead>
          <tbody>
            {shown.map((f, i) => (
              <tr key={i} className="border-t border-line align-top">
                <td className="py-1.5 pr-3 whitespace-nowrap">
                  <TierPill tier={f.tier} />{f.exploited && <Badge variant="red" className="ml-1" title="Listed in CISA KEV">exploited</Badge>}
                </td>
                <td className="py-1.5 pr-3">
                  <div>{f.title}</div>
                  <div className="font-mono text-xs text-muted">{whereText(f)}</div>
                  {f.unitKey && <LinkButton onClick={() => onDetail(repo, 'unit', f.unitKey!)}>Fix details</LinkButton>}
                </td>
                <td className="py-1.5 pr-3 text-muted">{f.level || ''}</td>
                <td className="py-1.5">
                  {f.ticket ? (
                    <LinkButton onClick={() => onTicket(f.ticket!.ticketId)} title={`Open ${f.ticket.ticketId} in the Tickets view`}>
                      {f.ticket.ticketId}{f.ticket.stage ? ` · ${STAGE_LABELS[f.ticket.stage] || f.ticket.stage}` : ''} →
                    </LinkButton>
                  ) : (
                    <span className="text-muted" title={`Run /security-scan ${repo.name} --index-only to group it into a fix unit`}>not tracked</span>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {more > 0 && <Note>and more in <code className="font-mono">{repo.name}/{repo.reportPath || '.sec-baseline/'}</code></Note>}
    </details>
  );
}

function RepoCard({ repo, onDetail, onTicket }: { repo: Repo; onDetail: (r: Repo, k: 'unit' | 'batch', key: string) => void; onTicket: (id: string) => void }) {
  const head = (
    <div className="flex items-center justify-between gap-2">
      <h2 className="text-[15px] font-semibold">{repo.name}</h2>
      {repo.present && <CopyButton text={`/security-scan ${repo.name}`} label="Copy scan command" />}
    </div>
  );
  let body: React.ReactNode;
  if (!repo.present) body = <Note>Not cloned next to this workspace.</Note>;
  else if (!repo.scanned) body = <p className="text-[13px] text-muted">Never scanned on this machine.</p>;
  else if (repo.error) body = <p className="text-[13px] text-amber">{repo.error}</p>;
  else
    body = (
      <>
        <div className="text-xs text-muted">
          Scanned {ageText(repo.generatedAt)} ·{' '}
          {repo.scannedCommit ? (
            <>
              {repo.scannedBranch || 'HEAD'} @ <code className="font-mono">{shortSha(repo.scannedCommit)}</code>
              {repo.behindDev && <Badge variant="amber" className="ml-1.5" title={`origin/dev is now ${shortSha(repo.originDev)}`}>dev has moved on</Badge>}
            </>
          ) : (
            <span title="Scanned outside /security-scan, so the commit was not recorded">commit not recorded</span>
          )}
          {repo.secBaselineTag ? ` · sec-baseline ${repo.secBaselineTag}` : ''}
        </div>
        <TierStrip tiers={repo.tiers} />
        <Coverage coverage={repo.coverage} />
        <UnitsBlock repo={repo} onDetail={onDetail} />
        <FindingsBlock repo={repo} onDetail={onDetail} onTicket={onTicket} />
        <div className="text-xs text-muted">
          Report <code className="font-mono">{repo.name}/{repo.reportPath || ''}</code> · fixes <code className="font-mono">{repo.remediationPath || ''}</code>
        </div>
      </>
    );
  return (
    <Card className="flex flex-col gap-3">
      {head}
      {body}
    </Card>
  );
}

export default function SecurityView() {
  const navigate = useNavigate();
  const [data, setData] = useState<SecurityPayload | null>(null);
  const [loading, setLoading] = useState(false);
  const [detail, setDetail] = useState<{ repo: string; kind: 'unit' | 'batch'; key: string } | null>(null);
  const busy = useRef(false);

  const load = useCallback(async (refresh = false) => {
    if (busy.current) return;
    busy.current = true;
    setLoading(true);
    try {
      const body = await api.get<SecurityPayload>(routes.security, { query: { refresh: refresh ? 1 : undefined } });
      setData(body);
    } catch (err) {
      const message = err instanceof Error ? err.message : String(err);
      setData((prev) => ({ ...(prev || {}), error: `The dashboard could not reach /api/security: ${message}` }));
    } finally {
      busy.current = false;
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
    let timer: ReturnType<typeof setTimeout> | undefined;
    const sse = openEvents({
      onMessage: (data: unknown) => {
        const e = data as { type?: string } | null;
        if (e?.type === 'agent-state-updated') return;
        clearTimeout(timer);
        timer = setTimeout(() => void load(), 1500);
      },
    });
    return () => {
      clearTimeout(timer);
      sse.close();
    };
  }, [load]);

  const v = data?.version;
  const model = detail ? fixDetailModel((data?.repos || []).find((r) => r.name === detail.repo), detail.kind, detail.key) : null;
  const openDetail = (repo: Repo, kind: 'unit' | 'batch', key: string) => setDetail({ repo: repo.name, kind, key });
  const openTicket = (id: string) => {
    setDetail(null);
    navigate(`/tickets/${encodeURIComponent(id)}`);
  };

  return (
    <Pane className="flex flex-1 flex-col gap-4 p-5">
      <div className="flex items-center justify-between gap-3">
        <div>
          <h1 className="text-lg font-semibold tracking-tight">Security</h1>
          <p className="text-[13px] text-muted">
            {loading && !data
              ? 'Loading...'
              : v && !data?.error
                ? <>sec-baseline {v.latestTag || ''}: <strong className={v.verdict === 'current' ? 'text-green' : 'text-amber'}>{v.verdict}</strong>{v.releaseCheckedAt ? ` · release checked ${ageText(v.releaseCheckedAt)}` : ''}</>
                : 'Latest sec-baseline scan of each product repo. Read-only: this page never starts a scan.'}
          </p>
        </div>
        <Button variant="secondary" size="sm" disabled={loading} onClick={() => void load(true)}>
          <RefreshCw className={loading ? 'animate-spin' : ''} />
          {loading ? 'Checking...' : 'Re-check sec-baseline'}
        </Button>
      </div>
      {data?.error && (
        <Inset className="border-l-2 border-l-red px-3 py-2 text-[13px] text-red">{data.error}</Inset>
      )}
      <VersionBanner v={v} />
      <div className="grid gap-4 xl:grid-cols-2">
        {(data?.repos || []).map((r) => <RepoCard key={r.name} repo={r} onDetail={openDetail} onTicket={openTicket} />)}
      </div>
      <FixDialog
        model={model}
        onClose={() => setDetail(null)}
        onOpenDetail={(kind, key) => detail && setDetail({ repo: detail.repo, kind, key })}
        onOpenTicket={openTicket}
      />
    </Pane>
  );
}
