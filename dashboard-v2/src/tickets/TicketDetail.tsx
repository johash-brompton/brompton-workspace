import { useCallback, useEffect, useMemo, useState, type MutableRefObject } from 'react';
import { AlertTriangle, Check, Compass, ExternalLink, Map as MapIcon, PanelRight } from 'lucide-react';
import { Pane } from '@/components/shell';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { cn } from '@/lib/utils';
import { BlueprintPanel } from './Blueprint';
import { Chip, StageChip } from './bits';
import { copyJiraAnalysis, copyText } from './clip';
import { DetailsRail } from './DetailsRail';
import { BugBadges, OverviewTab, PoTab, PrQaTab, ReviewTab, TechTab, type TabCtx } from './DocTabs';
import { RunDialog } from './dialogs';
import {
  ARTIFACT_FILENAMES,
  STAGE_COLOR,
  STAGE_LABELS,
  STAGE_SHORT_LABELS,
  STEPPER_STAGES,
  TAB_TO_ARTIFACT,
  TECH_MODE_KEY,
  TIER_LABELS,
  nextActionTone,
  shortDate,
  typeLabel,
  type Json,
  type Overview,
  type SubTab,
  type TechMode,
} from './model';
import type { TicketsData } from './useTicketsData';

export const SUBTABS: [SubTab, string][] = [
  ['overview', 'Overview and triage'],
  ['po', 'PO questions'],
  ['techspec', 'Tech spec'],
  ['prqa', 'PR and QA handover'],
  ['review', 'Review findings'],
];

export interface EditGuard {
  editing: boolean;
  dirty: boolean;
}

function useNarrow() {
  const q = '(max-width: 1279px)';
  const [n, setN] = useState(() => window.matchMedia(q).matches);
  useEffect(() => {
    const mq = window.matchMedia(q);
    const f = () => setN(mq.matches);
    mq.addEventListener('change', f);
    return () => mq.removeEventListener('change', f);
  }, []);
  return n;
}

const toneColor = { red: 'var(--red)', amber: 'var(--amber)', blue: 'var(--accent)' } as const;

interface Props {
  ticket: Json;
  overview: Overview;
  data: TicketsData;
  guard: MutableRefObject<EditGuard>;
  toast: (m: string) => void;
  onOpen: (id: string) => void;
  openEpicMap: (epicId: string, id: string) => void;
}

export function TicketDetail({ ticket, overview, data, guard, toast, onOpen, openEpicMap }: Props) {
  const m: Json = ticket.manifest;
  const rec: Json = ticket.recommendedAction || {};
  const type: string = m.ticketType || 'STORY';
  const dsp: Json | null = m.devStoryPoints || null;
  const reqs: Json = m.requirementsSummary || { total: 0, green: 0, red: 0 };
  const narrow = useNarrow();
  const [railOpen, setRailOpen] = useState(false);
  const [tab, setTabState] = useState<SubTab>('overview');
  const [techMode, setTechMode] = useState<TechMode>('blueprint');
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState('');
  const [dirty, setDirty] = useState(false);
  const [presenting, setPresenting] = useState(false);
  const [runOpen, setRunOpen] = useState(false);

  useEffect(() => {
    guard.current = { editing, dirty };
    data.hold.current = editing;
    return () => {
      guard.current = { editing: false, dirty: false };
      data.hold.current = false;
    };
  }, [editing, dirty, guard, data.hold]);

  useEffect(() => {
    if (!dirty) return;
    const f = (e: BeforeUnloadEvent) => e.preventDefault();
    window.addEventListener('beforeunload', f);
    return () => window.removeEventListener('beforeunload', f);
  }, [dirty]);

  const confirmDiscard = useCallback(() => {
    if (!dirty || !editing) return true;
    if (!window.confirm('You have unsaved changes. Discard them?')) return false;
    setDirty(false);
    setEditing(false);
    return true;
  }, [dirty, editing]);

  const setTab = useCallback(
    (t: SubTab) => {
      if (!confirmDiscard()) return;
      setEditing(false);
      setTabState(t);
    },
    [confirmDiscard],
  );

  const artifactKey = tab === 'techspec' ? TECH_MODE_KEY[techMode] : TAB_TO_ARTIFACT[tab];
  const fileName = ARTIFACT_FILENAMES[artifactKey];

  const startEdit = () => {
    setDraft(ticket.rawArtifacts?.[artifactKey] || ticket.templateArtifacts?.[artifactKey] || '');
    setDirty(false);
    setEditing(true);
  };
  const save = useCallback(async () => {
    if (await data.saveArtifact(m.ticketId, artifactKey, draft)) {
      setEditing(false);
      setDirty(false);
    }
  }, [data, m.ticketId, artifactKey, draft]);
  const cancel = useCallback(() => {
    if (!confirmDiscard()) return;
    setEditing(false);
  }, [confirmDiscard]);

  // Shortcuts ported from app.js: 1-5 switch tab, Ctrl+S saves, Esc leaves the editor.
  useEffect(() => {
    const f = (e: KeyboardEvent) => {
      const el = e.target as HTMLElement | null;
      const typing = el && (['INPUT', 'TEXTAREA', 'SELECT'].includes(el.tagName) || el.isContentEditable);
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 's' && editing) {
        e.preventDefault();
        void save();
        return;
      }
      if (e.key === 'Escape' && editing && !document.querySelector('[role="dialog"]')) {
        cancel();
        return;
      }
      if (typing || e.ctrlKey || e.metaKey || e.altKey || document.querySelector('[role="dialog"]')) return;
      if (/^[1-5]$/.test(e.key)) setTab(SUBTABS[Number(e.key) - 1][0]);
    };
    window.addEventListener('keydown', f);
    return () => window.removeEventListener('keydown', f);
  }, [editing, save, cancel, setTab]);

  const copy = useCallback(
    async (text: string | undefined, label: string) => {
      toast((await copyText(text)) ? label : 'Nothing to copy in this block yet.');
    },
    [toast],
  );
  const copyJira = useCallback(
    async (text: string | undefined, label: string) => {
      try {
        const mode = await copyJiraAnalysis(text);
        toast(mode === null ? 'Nothing to copy in this block yet.' : mode === 'rich' ? label : `${label} (plain text)`);
      } catch {
        toast('Could not copy the Jira analysis.');
      }
    },
    [toast],
  );

  const ctx: TabCtx = {
    ticket,
    copy,
    copyJira,
    edit: startEdit,
    goto: setTab,
    tick: data.tickChecklist,
    techMode,
    setTechMode: (md) => {
      if (!confirmDiscard()) return;
      setEditing(false);
      setTechMode(md);
    },
    present: () => setPresenting(true),
  };

  const epicId: string | null = type === 'EPIC' ? m.ticketId : m.parentEpicId || null;
  const hierarchy = epicId ? overview.epicHierarchies?.[epicId] : null;
  const epicTitle = (() => {
    const t: string = hierarchy?.title || '';
    return t.toUpperCase() === String(epicId).toUpperCase() ? '' : t;
  })();
  const epicLocal = !!epicId && overview.tickets.some((t) => t.manifest.ticketId === epicId);
  const primary: string = rec.slashCommand || (type === 'BUG' ? `/triage-bug ${m.ticketId}` : `/refine-story ${m.ticketId}`);
  const secondary: string = rec.secondaryCommand || '';
  const primaryShort = primary.split(' ').slice(0, 2).join(' ');
  const tone = nextActionTone(m);
  const stageIdx = Math.max(0, STEPPER_STAGES.indexOf(m.workflowStage));
  const tierWord = ({ S: 'concise', M: 'standard', L: 'deep' } as Record<string, string>)[dsp?.tier] || '';
  const po = Number(m.openPoQuestionsCount || 0);
  const railNode = useMemo(
    () => <DetailsRail ticket={ticket} overview={overview} onOpen={onOpen} goOverview={() => setTab('overview')} onPatch={(p) => void data.patchManifest(m.ticketId, p)} />,
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [ticket, overview, setTab],
  );

  const body = editing ? (
    <div>
      <div className="mb-2.5 flex flex-wrap items-center gap-2">
        <h3 className="text-[13.5px] font-semibold">
          Editing <code>.scratch/work/{m.ticketId}/{fileName}</code>
        </h3>
        <div className="ml-auto flex gap-1.5">
          <Button size="sm" variant="secondary" id="cancelArtifactEditBtn" onClick={cancel}>
            Cancel
          </Button>
          <Button size="sm" id="saveArtifactEditorBtn" onClick={() => void save()}>
            Save changes
          </Button>
        </div>
      </div>
      <textarea
        id="artifactEditorTextarea"
        autoFocus
        spellCheck={false}
        value={draft}
        onChange={(e) => {
          setDraft(e.target.value);
          setDirty(true);
        }}
        className="glass-inset min-h-[420px] w-full resize-y rounded-[12px] border border-line p-3 font-mono text-[12.5px] leading-relaxed text-fg"
      />
      <p className="mt-1 text-xs text-faint">Ctrl+S saves. Esc cancels.</p>
    </div>
  ) : tab === 'overview' ? (
    <OverviewTab ctx={ctx} />
  ) : tab === 'po' ? (
    <PoTab ctx={ctx} />
  ) : tab === 'techspec' ? (
    <TechTab ctx={ctx} />
  ) : tab === 'prqa' ? (
    <PrQaTab ctx={ctx} />
  ) : (
    <ReviewTab ctx={ctx} />
  );

  return (
    <>
      <Pane className="min-w-0 px-6 pb-7 pt-5" id="ticketDetailPane">
        <nav className="mb-2 flex items-center gap-2 text-xs text-faint" aria-label="Ticket location">
          {epicId && epicId !== m.ticketId && (
            <>
              {epicLocal ? (
                <button type="button" className="hover:text-fg" onClick={() => onOpen(epicId)}>
                  {epicId}
                  {epicTitle ? ` · ${epicTitle}` : ''}
                </button>
              ) : (
                <span>{epicId}</span>
              )}
              <span>/</span>
            </>
          )}
          <span className="font-mono text-muted">{m.ticketId}</span>
        </nav>

        <div className="flex flex-wrap items-start gap-x-4 gap-y-2.5">
          <h1 className="min-w-[280px] flex-1 text-[22px] font-semibold leading-tight tracking-[-.02em]">{m.title}</h1>
          <div className="flex flex-wrap justify-end gap-1.5">
            {epicId && hierarchy && (
              <Button size="sm" variant="secondary" id="openEpicDiagramHeaderBtn" onClick={() => openEpicMap(epicId, m.ticketId)} title="Open the Epic map and UML layers">
                <MapIcon className="!size-3.5" /> Epic and UML map
              </Button>
            )}
            {m.jiraUrl && (
              <Button size="sm" variant="secondary" asChild>
                <a href={m.jiraUrl} target="_blank" rel="noopener noreferrer" title={`Open ${m.ticketId} in Jira`}>
                  <ExternalLink className="!size-3.5" /> Open in Jira
                </a>
              </Button>
            )}
            {narrow && (
              <Button size="sm" variant="secondary" aria-expanded={railOpen} onClick={() => setRailOpen((v) => !v)}>
                <PanelRight className="!size-3.5" /> Details
              </Button>
            )}
          </div>
        </div>

        <div className="my-3 flex flex-wrap gap-1.5">
          <StageChip stage={m.workflowStage} />
          <Chip>{typeLabel(type)}</Chip>
          {dsp?.tier && <Chip title={TIER_LABELS[dsp.tier]}>Tier <b>{dsp.tier}</b>{tierWord ? `, ${tierWord}` : ''}</Chip>}
          {typeof dsp?.total === 'number' && (
            <Chip>
              <b className="tabular-nums text-fg">{dsp.total}</b> story points
            </Chip>
          )}
          {reqs.red > 0 ? (
            <Chip color="var(--red)">
              <b className="tabular-nums">{reqs.red}</b> criteria blocked
            </Chip>
          ) : reqs.green > 0 ? (
            <Chip>
              <b className="tabular-nums text-fg">{reqs.green}</b> criteria ready
            </Chip>
          ) : null}
          {m.implementationOrder != null && (
            <Chip>
              Step <b className="tabular-nums text-fg">{m.implementationOrder}</b>
            </Chip>
          )}
          {po > 0 && (
            <Chip color="var(--violet)">
              <b className="tabular-nums">{po}</b> PO {po === 1 ? 'question' : 'questions'}
            </Chip>
          )}
          {type === 'BUG' && <BugBadges bt={m.bugTriage} />}
          {m.devopsStatus === 'ask' && <Badge variant="red">DevOps: ask</Badge>}
        </div>

        {m.workflowStage === 'CLOSED' ? (
          <div className="mb-4 flex items-center gap-2 rounded-xl bg-fill p-3" role="status">
            <Badge>Closed in Jira</Badge>
            <span className="text-muted">
              {m.closed?.reason || 'Jira closed this ticket with no change.'}
              {[m.closed?.by, shortDate(m.closed?.on)].filter(Boolean).length ? ` (${[m.closed?.by, shortDate(m.closed?.on)].filter(Boolean).join(', ')})` : ''}
            </span>
          </div>
        ) : (
          <nav className="mb-4 grid grid-cols-6" aria-label={`Workflow stage for ${m.ticketId}`}>
            {STEPPER_STAGES.map((st, i) => {
              const status = i < stageIdx ? 'done' : i === stageIdx ? 'cur' : 'todo';
              const finished = status === 'done' || (status === 'cur' && st === 'DONE');
              const c = STAGE_COLOR[m.workflowStage] || 'var(--accent)';
              return (
                <button
                  key={st}
                  type="button"
                  data-stage={st}
                  aria-current={status === 'cur' ? 'step' : undefined}
                  disabled={status === 'cur'}
                  title={status === 'cur' ? 'Current stage' : `Move ${m.ticketId} to ${STAGE_LABELS[st]}`}
                  onClick={() => confirmDiscard() && void data.patchManifest(m.ticketId, { workflowStage: st })}
                  className={cn('relative grid justify-items-center gap-1.5 text-center text-[11.5px] disabled:cursor-default', status === 'cur' ? 'font-semibold text-fg' : status === 'done' ? 'text-muted' : 'text-faint hover:text-fg')}
                >
                  {i > 0 && <span className="absolute left-[calc(-50%+16px)] right-[calc(50%+16px)] top-[10px] h-0.5" style={{ background: status === 'todo' ? 'var(--surface-3)' : 'var(--line-strong)' }} />}
                  <span
                    className="relative grid size-[22px] place-items-center rounded-full border-2 border-[var(--surface)] text-[10px] font-semibold text-bg"
                    style={{ background: status === 'cur' ? c : status === 'done' ? 'var(--muted)' : 'var(--surface-3)', boxShadow: status === 'cur' ? `0 0 0 4px color-mix(in srgb, ${c} 22%, transparent)` : undefined }}
                  >
                    {finished ? <Check className="size-3" strokeWidth={3} /> : status === 'cur' ? <span className="size-[7px] rounded-full bg-surface" /> : null}
                  </span>
                  {STAGE_SHORT_LABELS[st]}
                  {status === 'cur' && m.lastUpdated && <span className="text-[10.5px] font-normal text-faint">Updated {shortDate(m.lastUpdated)}</span>}
                </button>
              );
            })}
          </nav>
        )}

        {(m.jiraSync?.stale === true || m.siblingSync?.stale === true || (m.jiraSync?.lastError && m.jiraSync?.stale !== true) || m.devopsStatus === 'ask') && (
          <div className="mb-3 space-y-2" role="alert">
            {m.jiraSync?.stale === true && (
              <div className="flex flex-wrap items-center gap-2 rounded-xl p-3" style={{ background: 'color-mix(in srgb, var(--red) 10%, transparent)' }}>
                <AlertTriangle className="size-4 text-red" />
                <span className="min-w-0 flex-1 text-[13px]">Jira changed after this ticket was refined. Work stops until it is synced.</span>
                <Button size="sm" variant="secondary" onClick={() => void copy(`/sync-ticket ${m.ticketId}`, `Copied "/sync-ticket ${m.ticketId}" for Agent Chat`)}>
                  Copy <code>/sync-ticket</code>
                </Button>
                <Button size="sm" variant="secondary" onClick={() => void data.ackJira(m.ticketId)} title="Dismiss the Jira update without syncing">
                  Dismiss update
                </Button>
              </div>
            )}
            {m.siblingSync?.stale === true && (
              <div className="flex items-center gap-2 rounded-xl bg-fill p-3 text-[13px]">
                <AlertTriangle className="size-4 text-amber" /> A sibling story changed a contract this ticket relies on. Run <code>/sync-ticket {m.ticketId}</code>.
              </div>
            )}
            {m.jiraSync?.lastError && m.jiraSync?.stale !== true && (
              <div className="flex items-center gap-2 rounded-xl bg-fill p-3 text-[13px]">
                <AlertTriangle className="size-4 text-red" /> The last Jira check failed: {String(m.jiraSync.lastError)}
              </div>
            )}
            {m.devopsStatus === 'ask' && (
              <div className="flex items-center gap-2 rounded-xl bg-fill p-3 text-[13px]">
                <AlertTriangle className="size-4 text-amber" /> DevOps owns a file this ticket changes and has not approved it. <code>/implement-ticket</code> stops until they do.
              </div>
            )}
          </div>
        )}

        <div
          className="flex flex-wrap items-center gap-x-3 gap-y-2.5 rounded-2xl border p-3"
          style={{ background: `color-mix(in srgb, ${toneColor[tone]} 9%, var(--surface-2))`, borderColor: `color-mix(in srgb, ${toneColor[tone]} 28%, transparent)` }}
        >
          <span className="grid size-9 flex-none place-items-center rounded-xl" style={{ background: `color-mix(in srgb, ${toneColor[tone]} 18%, transparent)`, color: toneColor[tone] }}>
            <Compass className="size-[18px]" />
          </span>
          <div className="min-w-[240px] flex-1">
            <span className="mr-2 text-[11px] font-bold uppercase tracking-[.06em]" style={{ color: toneColor[tone] }}>
              Next step
            </span>
            <h2 className="inline text-[14px] font-semibold">{rec.label || 'Review ticket'}</h2>
            <p className="text-[12.5px] text-muted">{rec.guidance || ''}</p>
          </div>
          <div className="ml-auto flex flex-wrap items-center justify-end gap-1.5">
            <Chip title="Capability tier suggested for this step">
              Model <b className="text-fg">{rec.model || 'Tier Standard'}</b>
            </Chip>
            {secondary && (
              <Button size="sm" variant="secondary" onClick={() => void copy(secondary, `Copied "${secondary}" for Agent Chat`)}>
                Copy <code>{secondary.split(' ')[0]}</code>
              </Button>
            )}
            {rec.slashCommand && (
              <>
                <Button size="sm" variant="secondary" onClick={() => setRunOpen(true)} title="Start this as a Brommie run on the dashboard server. Ship authorisation only works on the production server page.">
                  Run in dashboard
                </Button>
                <Button size="sm" id="copyPrimarySlashBtn" title={primary} onClick={() => void copy(primary, `Copied "${primary}" for Agent Chat`)}>
                  Copy prompt <code>{primaryShort}</code>
                </Button>
              </>
            )}
          </div>
          {rec.frontierEscalationRecommended && (
            <div className="basis-full rounded-lg bg-fill p-2 text-[12.5px]" role="alert">
              <b>Frontier model recommended.</b> {rec.frontierEscalationReason || 'Use the largest model available for this ticket.'}
            </div>
          )}
        </div>

        {narrow && railOpen && <div className="mt-3 rounded-xl border border-line px-4">{railNode}</div>}

        <div className="mb-4 mt-5 flex gap-0.5 overflow-x-auto border-b border-line" role="tablist">
          {SUBTABS.map(([k, l]) => (
            <button
              key={k}
              type="button"
              role="tab"
              aria-selected={tab === k}
              data-subtab={k}
              onClick={() => setTab(k)}
              className={cn('relative inline-flex items-center gap-1.5 whitespace-nowrap px-3 pb-2.5 pt-2 text-muted hover:text-fg', tab === k && 'text-fg')}
            >
              {l}
              {k === 'po' && po > 0 && <Badge variant="amber">{po}</Badge>}
              {k === 'techspec' && dsp?.tier && <Badge variant="default">Tier {dsp.tier}</Badge>}
              {k === 'review' && m.workflowStage === 'IN_REVIEW' && m.seniorReview?.verdict === 'BLOCKED' && <Badge variant="amber">{String(m.seniorReview.blockerCount ?? '!')}</Badge>}
              {tab === k && <span className="absolute inset-x-2.5 -bottom-px h-0.5 rounded bg-accent" />}
            </button>
          ))}
        </div>
        <div id="ticketSubTabBody">{body}</div>
      </Pane>
      {!narrow && (
        <Pane className="min-w-0 px-4 pb-4 pt-1.5" aria-label="Ticket details" id="ticketRailPane">
          {railNode}
        </Pane>
      )}

      <RunDialog
        open={runOpen}
        onOpenChange={setRunOpen}
        ticketId={m.ticketId}
        command={primary}
        onStarted={(s) => toast(`Started ${s}`)}
      />
      <Dialog open={presenting} onOpenChange={setPresenting}>
        <DialogContent className="max-h-[90vh] max-w-6xl overflow-auto">
          <DialogHeader>
            <DialogTitle>Implementation Blueprint · {m.ticketId}</DialogTitle>
            <DialogDescription>Read-only walk-through for the Technical Analysis meeting.</DialogDescription>
          </DialogHeader>
          <BlueprintPanel plan={ticket.implementationPlan} error={ticket.implementationPlanError} large />
        </DialogContent>
      </Dialog>
    </>
  );
}
