import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  AlertTriangle, BookOpen, Check, Clock, Copy, ExternalLink, Eye, GitBranch, GitMerge, GitPullRequest,
  GitPullRequestClosed, GitPullRequestDraft, Hand, MessageSquare, MoreHorizontal, Plus, X,
} from 'lucide-react';
import { Pane } from '@/components/shell';
import { Dot, MiniButton } from '@/todos/parts';
import { ToneTag } from './bits';
import {
  BUCKET_WORD, STAGE_CHIP, VERDICT_LABELS, activityVerb, calloutColor, detailAge, displayName, hue, initials,
  moveFor, moveHref, needsStow, nudgeText, plural, readiness, repoSlug, sizeBucket, stowCommand, stripTitle,
  unseenActivity, type Annotated, type Move, type Pr, type Seen,
} from './model';

interface Props {
  pr: Annotated | null;
  me: string;
  now: number;
  seen: Seen;
  onSeen: (pr: Pr) => void;
  onToday: (pr: Annotated) => void;
  onCopy: (text: string, message: string) => void;
}

function iconFor(move: Move, key: string) {
  if (move.nudge || key === 'checks-running' || key === 'waiting') return <Clock className="size-3.5" />;
  if (key === 'checks-failing') return <AlertTriangle className="size-3.5" />;
  if (move.link === 'files') return <Eye className="size-3.5" />;
  if (key === 'ready') return <GitMerge className="size-3.5" />;
  if (key === 'conflicts' || key === 'behind') return <GitBranch className="size-3.5" />;
  if (key === 'changes') return <MessageSquare className="size-3.5" />;
  if (key === 'no-reviewers') return <Hand className="size-3.5" />;
  if (key === 'draft') return <GitPullRequestDraft className="size-3.5" />;
  return <GitPullRequest className="size-3.5" />;
}

function StepIcon({ tone, children }: { tone: string; children: React.ReactNode }) {
  if (tone === 'grey') {
    return (
      <span className="grid size-[22px] place-items-center rounded-full" style={{ color: 'var(--grey)', boxShadow: 'inset 0 0 0 1.75px var(--grey)' }}>
        {children}
      </span>
    );
  }
  const color = tone === 'accent' ? 'var(--accent)' : `var(--${tone})`;
  return (
    <span className="grid size-[22px] place-items-center rounded-full text-accent-ink" style={{ background: color }}>
      {children}
    </span>
  );
}

function Avatar({ login, state }: { login: string; state?: string }) {
  const badge = state === 'APPROVED' ? { color: 'var(--green)', icon: <Check className="size-2" strokeWidth={3} /> }
    : state === 'CHANGES_REQUESTED' ? { color: 'var(--red)', icon: <X className="size-2" strokeWidth={3} /> }
    : state === 'COMMENTED' ? { color: 'var(--grey)', icon: <MoreHorizontal className="size-2" /> }
    : null;
  return (
    <span className="relative grid size-[22px] flex-none place-items-center rounded-full text-[10px] font-bold" style={{ background: `color-mix(in srgb, ${hue(login)} 24%, transparent)`, color: hue(login) }}>
      {initials(login)}
      {badge ? (
        <span className="absolute -bottom-[3px] -right-[3px] grid size-3 place-items-center rounded-full text-accent-ink" style={{ background: badge.color, boxShadow: '0 0 0 1.5px var(--panel-2)' }}>
          {badge.icon}
        </span>
      ) : null}
    </span>
  );
}

/** The selected pull request: the next move, the path to merge, the conversation, the ticket and the size. */
export function Inspector({ pr, me, now, seen, onSeen, onToday, onCopy }: Props) {
  const navigate = useNavigate();
  const [expanded, setExpanded] = useState(false);
  if (!pr) {
    return (
      <Pane aria-label="Selected pull request" className="flex w-[340px] flex-none flex-col items-center justify-center p-[18px] text-center text-muted min-[1240px]:w-[400px]">
        <b className="mb-[3px] block text-[15px] text-fg">Nothing selected</b>
        Choose a pull request to see what it needs.
      </Pane>
    );
  }

  const recent = pr.kind === 'recent';
  const ready = readiness(pr, { me, kind: pr.kind });
  const move = moveFor(pr, pr.kind, now);
  const fresh = recent ? [] : unseenActivity(pr, seen);
  const acts = pr.activity || [];
  const shown = expanded ? acts : acts.slice(0, Math.max(3, fresh.length));
  const bucket = sizeBucket(pr.size);
  const nudgeWho = displayName((pr.pendingReviewers || []).find((login) => login !== me) || pr.pendingReviewers?.[0] || '');
  const reviewers = [
    ...(pr.verdicts || []).map((v) => ({ login: v.login, state: v.state })),
    ...(pr.pendingReviewers || []).map((login) => ({ login, state: 'PENDING' })),
  ];
  const done = [ready.checks, ready.reviews, ready.branch].filter((ring) => ring.tone === 'green').length;
  const mergeTone = recent && pr.state === 'MERGED' ? 'green' : ready.ok && !pr.isDraft ? 'accent' : 'grey';
  const chip = pr.localTicket?.stage ? STAGE_CHIP[pr.localTicket.stage] : undefined;
  const openDays = pr.mergedAt && pr.createdAt ? ((Date.parse(pr.mergedAt) - Date.parse(pr.createdAt)) / 86400000).toFixed(1) : '';

  let callout: React.ReactNode;
  if (recent && needsStow(pr)) {
    const command = stowCommand(pr.ticketId || '');
    callout = (
      <Callout color="var(--blue)" icon={<BookOpen className="size-3.5" />} title="Stow what this PR taught you">
        <p className="mb-2.5 mt-0.5 text-[12.5px] text-muted">
          {pr.ticketId} has no record that it shipped. <span className="font-mono">/stow-knowledge</span> adds this PR to the ticket and folds new facts into the wiki.
        </p>
        <MiniButton primary onClick={() => onCopy(command, `Copied ${command}`)}>
          <Copy />
          Copy <span className="font-mono">{command}</span>
        </MiniButton>
      </Callout>
    );
  } else if (recent) {
    const merged = pr.state === 'MERGED';
    callout = (
      <Callout color={merged ? 'var(--violet)' : 'var(--grey)'} icon={merged ? <Check className="size-3.5" /> : <GitPullRequestClosed className="size-3.5" />} title={merged ? 'Shipped' : 'Closed without merging'}>
        <p className="mt-0.5 text-[12.5px] text-muted">
          {merged
            ? `Merged ${detailAge(pr.mergedAt, now)}, after ${openDays} days open.${pr.localTicket?.shipped ? ' Stowed in the wiki.' : ''}`
            : `Closed ${detailAge(pr.closedAt, now)}.`}
        </p>
      </Callout>
    );
  } else {
    const color = calloutColor(pr.action.tone);
    callout = (
      <Callout color={color} icon={iconFor(move, pr.action.key)} title={move.verb}>
        <p className="mb-2.5 mt-0.5 text-[12.5px] text-muted">{move.why}</p>
        <div className="flex flex-wrap gap-2">
          {move.nudge ? (
            <MiniButton primary onClick={() => onCopy(nudgeText(pr), `Nudge copied. Paste it to ${nudgeWho} in chat.`)}>
              <Copy />
              Copy a nudge for {nudgeWho}
            </MiniButton>
          ) : (
            <a href={moveHref(pr, move)} target="_blank" rel="noopener noreferrer" onClick={() => onSeen(pr)} className="inline-flex h-7 items-center gap-1.5 rounded-[7px] bg-accent px-[11px] text-[12.5px] font-medium text-accent-ink hover:brightness-110 [&_svg]:size-3">
              {move.btn}
              <ExternalLink />
            </a>
          )}
          <MiniButton onClick={() => onToday(pr)}>
            <Plus />
            Add to Today
          </MiniButton>
        </div>
      </Callout>
    );
  }

  return (
    <Pane aria-label="Selected pull request" className="flex w-[340px] flex-none flex-col overflow-hidden min-[1240px]:w-[400px]">
      <div className="min-h-0 flex-1 overflow-auto p-[18px]">
        <div className="flex items-center gap-2 text-xs text-muted">
          {recent ? (
            pr.state === 'MERGED'
              ? <ToneTag color="var(--violet)"><GitMerge className="size-3" />Merged</ToneTag>
              : <ToneTag>Closed</ToneTag>
          ) : pr.isDraft ? <ToneTag>Draft</ToneTag> : <ToneTag color="var(--green)"><GitPullRequest className="size-3" />Open</ToneTag>}
          <span className="font-mono">{repoSlug(pr)} #{pr.number}</span>
        </div>
        <h2 className="mb-1 mt-2 text-lg font-semibold leading-[1.3] tracking-[-.015em]">{stripTitle(pr.title)}</h2>
        <div className="text-xs text-faint">
          {pr.kind === 'review' ? <>by <b className="font-medium text-muted">{pr.author}</b> · </> : null}
          opened {detailAge(pr.createdAt, now)}
          {pr.updatedAt && !recent ? <> · updated {detailAge(pr.updatedAt, now)}</> : null}
        </div>
        {callout}

        <section className="mt-[18px]">
          <div className="mb-1.5 flex items-baseline gap-2 text-xs text-muted">
            Path to merge
            <span className="ml-auto">
              {recent ? '' : ready.ok ? <span className="text-green">Ready</span> : `${done} of 3 done`}
            </span>
          </div>
          <div className="glass-inset overflow-hidden rounded-xl">
            <Step label="Checks" value={ready.checks.value} icon={<StepIcon tone={ready.checks.tone}>{ready.checks.tone === 'green' ? <Check className="size-3" /> : ready.checks.tone === 'red' ? <X className="size-3" /> : ready.checks.tone === 'grey' ? <MoreHorizontal className="size-3" /> : <Clock className="size-3" />}</StepIcon>} />
            {pr.checks?.failing?.length ? (
              <ul className="border-t border-line px-3 pb-2.5 pl-11">
                {pr.checks.failing.map((check) => (
                  <li key={check.name} className="flex items-center gap-2 py-[3px] text-[12.5px] text-red">
                    <X className="size-3" />
                    <a href={check.url || pr.links.checks} target="_blank" rel="noopener noreferrer" className="hover:underline" onClick={() => onSeen(pr)}>{check.name}</a>
                    <ExternalLink className="size-3" />
                  </li>
                ))}
              </ul>
            ) : null}
            <Step label="Reviews" value={ready.reviews.value} icon={<StepIcon tone={ready.reviews.tone}>{ready.reviews.tone === 'green' ? <Check className="size-3" /> : ready.reviews.tone === 'red' ? <X className="size-3" /> : ready.reviews.tone === 'grey' ? <Hand className="size-3" /> : <Clock className="size-3" />}</StepIcon>} />
            {reviewers.length ? (
              <ul className="border-t border-line px-3 pb-2.5 pl-11">
                {reviewers.map((reviewer, i) => {
                  const label = reviewer.state === 'PENDING'
                    ? (reviewer.login === me ? 'Waiting on you' : 'Not reviewed yet')
                    : (VERDICT_LABELS[reviewer.state] || reviewer.state);
                  const color = reviewer.state === 'APPROVED' ? 'var(--green)'
                    : reviewer.state === 'CHANGES_REQUESTED' ? 'var(--red)'
                    : reviewer.state === 'PENDING' ? (reviewer.login === me ? 'var(--amber)' : 'var(--faint)')
                    : 'var(--muted)';
                  return (
                    <li key={`${reviewer.login}-${reviewer.state}-${i}`} className="flex items-center gap-2 py-[3px] text-[12.5px]">
                      <Avatar login={reviewer.login} state={reviewer.state === 'PENDING' ? undefined : reviewer.state} />
                      <span className="min-w-0 flex-1 truncate">{reviewer.login === me ? 'You' : reviewer.login}</span>
                      <span className="text-[11.5px]" style={{ color }}>{label}</span>
                    </li>
                  );
                })}
              </ul>
            ) : null}
            <Step label="Branch" value={ready.branch.value} icon={<StepIcon tone={ready.branch.tone}>{ready.branch.tone === 'green' ? <Check className="size-3" /> : <GitBranch className="size-3" />}</StepIcon>} />
            <Step
              label="Merge"
              value={recent ? (pr.state === 'MERGED' ? 'Merged' : 'Closed') : ready.ok ? undefined : 'After the three above'}
              icon={mergeTone === 'green'
                ? <StepIcon tone="green"><Check className="size-3" /></StepIcon>
                : <StepIcon tone={mergeTone}><GitMerge className="size-3" /></StepIcon>}
              extra={recent || !ready.ok ? null : <a href={pr.links.conversation} target="_blank" rel="noopener noreferrer" className="text-xs font-medium text-accent-text hover:underline" onClick={() => onSeen(pr)}>On GitHub ↗</a>}
            />
          </div>
        </section>

        {!recent ? (
          <section className="mt-[18px]">
            <div className="mb-1.5 flex items-baseline gap-2 text-xs text-muted">
              {fresh.length ? <><span className="font-semibold text-accent-text">{fresh.length} new</span> since you last looked</> : 'Conversation'}
              {fresh.length ? (
                <button type="button" className="ml-auto text-xs font-medium text-accent-text hover:underline" onClick={() => onSeen(pr)}>Mark seen</button>
              ) : <span className="ml-auto" />}
            </div>
            {acts.length ? (
              <>
                <ul className="pr-tl">
                  {shown.map((item, i) => {
                    const isNew = fresh.includes(item);
                    return (
                      <li key={`${item.url}-${i}`} className={isNew ? 'fresh' : undefined}>
                        <Avatar login={item.author} state={item.kind === 'review' ? item.state : undefined} />
                        <div>
                          <div className="text-[12.5px]">
                            {isNew ? <span className="mr-1.5 inline-block size-[7px] rounded-full bg-accent align-[1px]" aria-hidden="true" /> : null}
                            <b className="font-semibold">{item.author === me ? 'You' : displayName(item.author)}</b>
                            {' '}{activityVerb(item)}
                            {item.path ? <> on <span className="font-mono text-[11px] text-faint">{item.path}</span></> : null}
                            <span className="ml-1 text-[11.5px] text-faint">{detailAge(item.at, now)}</span>
                          </div>
                          {item.excerpt ? <q className="mt-[3px] block text-[12.5px] leading-[1.45] text-muted before:content-['“'] after:content-['”']">{item.excerpt}</q> : null}
                        </div>
                      </li>
                    );
                  })}
                </ul>
                {acts.length > shown.length ? (
                  <button type="button" className="pt-1.5 text-xs text-faint hover:text-muted" onClick={() => setExpanded(true)}>
                    Show {acts.length - shown.length} earlier
                  </button>
                ) : null}
              </>
            ) : <p className="text-[12.5px] text-faint">No comments or reviews yet.</p>}
          </section>
        ) : null}

        {pr.ticketId ? (
          <section className="mt-[18px]">
            <div className="mb-1.5 text-xs text-muted">Ticket</div>
            <button
              type="button"
              onClick={() => navigate(`/tickets/${encodeURIComponent(pr.ticketId || '')}`)}
              className="glass-inset flex w-full items-center gap-2.5 rounded-xl px-3 py-2.5 text-left"
            >
              <Dot color={chip?.color || 'var(--grey)'} />
              <span className="min-w-0 flex-1">
                <b className="font-mono text-xs font-semibold">{pr.ticketId}</b>
                {' '}
                <span className="text-xs" style={{ color: chip?.color || 'var(--faint)' }}>{chip?.label || 'Not in this workspace'}</span>
                <span className="block truncate text-[12.5px] text-muted">{pr.localTicket?.title || 'Opens Jira'}</span>
              </span>
              <span className="text-xs font-medium text-accent-text">Open →</span>
            </button>
          </section>
        ) : null}

        {pr.size && bucket ? (
          <section className="mt-[18px]">
            <div className="mb-1.5 flex items-baseline text-xs text-muted">
              Size
              <span className="ml-auto">{bucket} · {BUCKET_WORD[bucket]}</span>
            </div>
            <div className="my-1.5 flex h-1.5 gap-0.5 overflow-hidden rounded-[3px]">
              <i className="block h-full rounded-[2px] bg-green" style={{ flex: pr.size.additions }} />
              <i className="block h-full rounded-[2px] bg-red" style={{ flex: Math.max(pr.size.deletions, 1) }} />
            </div>
            <div className="text-[12.5px] text-muted">
              <span className="num text-green">+{pr.size.additions}</span>{' '}
              <span className="num text-red">−{pr.size.deletions}</span>
              {' '}across {plural(pr.size.files, 'file')}
              <a href={pr.links.files} target="_blank" rel="noopener noreferrer" onClick={() => onSeen(pr)} className="ml-1.5 text-xs font-medium text-accent-text hover:underline">Files ↗</a>
            </div>
          </section>
        ) : null}
      </div>
      <div className="flex flex-none items-center gap-2 border-t border-line px-[18px] py-2.5">
        <span className="mr-auto text-[11px] leading-snug text-faint">Read only. Approve, comment and merge on GitHub.</span>
        <a href={pr.links.conversation} target="_blank" rel="noopener noreferrer" onClick={() => onSeen(pr)} className="inline-flex h-7 items-center gap-1.5 rounded-[7px] bg-fill px-[11px] text-[12.5px] font-medium hover:bg-fill-strong [&_svg]:size-3">
          Conversation
          <ExternalLink />
        </a>
        <a href={pr.links.files} target="_blank" rel="noopener noreferrer" onClick={() => onSeen(pr)} className="inline-flex h-7 items-center gap-1.5 rounded-[7px] bg-fill px-[11px] text-[12.5px] font-medium hover:bg-fill-strong [&_svg]:size-3">
          Files
          <ExternalLink />
        </a>
      </div>
    </Pane>
  );
}

function Callout({ color, icon, title, children }: { color: string; icon: React.ReactNode; title: string; children: React.ReactNode }) {
  return (
    <div
      className="mt-3.5 grid grid-cols-[30px_minmax(0,1fr)] gap-[11px] rounded-xl px-3.5 py-3"
      style={{ background: `color-mix(in srgb, ${color} 11%, var(--panel-2))`, boxShadow: `inset 0 0 0 1px color-mix(in srgb, ${color} 28%, transparent)` }}
    >
      <span className="grid size-[30px] place-items-center rounded-[9px] text-accent-ink" style={{ background: color }}>{icon}</span>
      <div>
        <h3 className="text-[13.5px] font-semibold">{title}</h3>
        {children}
      </div>
    </div>
  );
}

function Step({ icon, label, value, extra }: { icon: React.ReactNode; label: string; value?: string; extra?: React.ReactNode }) {
  return (
    <div className="grid grid-cols-[22px_minmax(0,1fr)_auto] items-center gap-2.5 border-t border-line px-3 py-[9px] first:border-t-0">
      {icon}
      <span className="text-[13px] font-medium">{label}</span>
      <span className="text-right text-xs text-muted">{extra || value}</span>
    </div>
  );
}
