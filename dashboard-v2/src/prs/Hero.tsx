import { AlertTriangle, Check, Clock, ExternalLink, Eye, GitBranch, GitMerge, GitPullRequestDraft, Hand, MessageSquare, Plus } from 'lucide-react';
import { cn } from '@/lib/utils';
import { Eyebrow, MiniButton, Tag } from '@/todos/parts';
import { TicketTag } from './bits';
import {
  displayName, moveFor, moveHref, plural, repoSlug, shortAge, sizeBucket, stripTitle,
  type Annotated, type Move, type WeekSummary,
} from './model';

function iconFor(move: Move, key: string) {
  if (move.nudge || key === 'checks-running' || key === 'waiting') return <Clock />;
  if (key === 'checks-failing') return <AlertTriangle />;
  if (move.link === 'files') return <Eye />;
  if (key === 'ready') return <GitMerge />;
  if (key === 'conflicts' || key === 'behind') return <GitBranch />;
  if (key === 'changes') return <MessageSquare />;
  if (key === 'no-reviewers') return <Hand />;
  if (key === 'draft') return <GitPullRequestDraft />;
  return <Eye />;
}

interface Props {
  top: Annotated | null;
  reviews: Annotated[];
  waitingCount: number;
  week: WeekSummary;
  selected: boolean;
  now: number;
  onSelect: (url: string) => void;
  onToday: (pr: Annotated) => void;
  onOpened: (pr: Annotated) => void;
  onShowWaiting: () => void;
}

/** The one next move, who is waiting, and the last seven days. */
export function Hero({ top, reviews, waitingCount, week, selected, now, onSelect, onToday, onOpened, onShowWaiting }: Props) {
  const oldest = reviews.reduce<Annotated | null>((pick, pr) => (!pick || String(pr.createdAt) < String(pick.createdAt) ? pr : pick), null);
  const move = top ? moveFor(top, top.kind, now) : null;
  const bucket = top ? sizeBucket(top.size) : null;

  let left: React.ReactNode;
  if (top && move) {
    left = (
      <div className="min-w-0 cursor-pointer px-[18px] pb-3.5 pt-4" data-url={top.url} onClick={() => onSelect(top.url)}>
        <Eyebrow>
          <span className="pr-pulse" aria-hidden="true" />
          Your next move · {move.verb}
        </Eyebrow>
        <h2 className="mb-1 mt-1.5 line-clamp-2 text-xl font-semibold leading-[1.25] tracking-[-.018em]">{stripTitle(top.title)}</h2>
        <p className="mb-2.5 text-[12.5px] text-muted">{move.why}</p>
        <div className="mb-3 flex flex-wrap items-center gap-1.5">
          <Tag className="font-mono text-[11px]">{repoSlug(top)} #{top.number}</Tag>
          <TicketTag pr={top} />
          {bucket && top.size ? (
            <Tag>
              {bucket} · <span className="text-green">+{top.size.additions}</span> <span className="text-red">−{top.size.deletions}</span>
            </Tag>
          ) : null}
        </div>
        <div className="flex flex-wrap gap-2">
          <a
            href={moveHref(top, move)}
            target="_blank"
            rel="noopener noreferrer"
            onClick={(e) => { e.stopPropagation(); onOpened(top); }}
            className="inline-flex h-8 items-center gap-1.5 whitespace-nowrap rounded-[7px] bg-accent px-[13px] text-[13px] font-medium text-accent-ink hover:brightness-110 [&_svg]:size-3.5"
          >
            {iconFor(move, top.action.key)}
            {move.btn}
            <ExternalLink className="size-3" />
          </a>
          <MiniButton large onClick={(e) => { e.stopPropagation(); onToday(top); }}>
            <Plus />
            Add to Today
          </MiniButton>
        </div>
      </div>
    );
  } else {
    left = (
      <div className="min-w-0 px-[18px] pb-3.5 pt-4">
        <Eyebrow className="text-green">
          <Check className="size-3" />
          All clear
        </Eyebrow>
        <h2 className="mb-1 mt-1.5 text-xl font-medium leading-[1.25] tracking-[-.018em] text-muted">Nothing on GitHub is waiting on you.</h2>
        <p className="mb-2.5 text-[12.5px] text-muted">
          {waitingCount
            ? `${plural(waitingCount, 'pull request')} of yours ${waitingCount === 1 ? 'is' : 'are'} with other people. They are under Waiting.`
            : 'You have no open pull requests.'}
        </p>
        {waitingCount ? (
          <MiniButton large onClick={onShowWaiting}>See what is waiting</MiniButton>
        ) : null}
      </div>
    );
  }

  return (
    <section className={cn('glass-inset mb-4 rounded-[14px] border border-transparent', selected && 'border-[color-mix(in_srgb,var(--accent)_60%,transparent)]')}>
      <div className="grid grid-cols-[minmax(0,1fr)_190px]">
        {left}
        <div className="flex flex-col justify-center border-l border-line px-[18px] py-4">
          <Eyebrow>{reviews.length ? 'People waiting on you' : 'Waiting on you'}</Eyebrow>
          <div className="num mt-0.5 text-[30px] font-semibold leading-[1.2] tracking-[-.03em]">{reviews.length}</div>
          <span className="text-xs text-muted">
            {oldest ? `longest: ${displayName(oldest.author)}, ${shortAge(oldest.createdAt, now)}` : 'No review requests'}
          </span>
        </div>
      </div>
      <Week week={week} />
    </section>
  );
}

function Week({ week }: { week: WeekSummary }) {
  return (
    <div className="border-t border-line px-[18px] pb-3.5 pt-3">
      <div className="mb-2 flex items-baseline gap-2">
        <Eyebrow>Your week</Eyebrow>
        <span className="ml-auto text-[11.5px] text-faint">
          <b className="num font-semibold text-fg">{week.merged}</b> merged
          {week.medianDays != null ? (
            <>
              {' '}· open for <b className="num font-semibold text-fg">{week.medianDays.toFixed(1)}</b> days before merging, typically
            </>
          ) : null}
        </span>
      </div>
      <div className="grid grid-cols-7 gap-1">
        {week.days.map((day) => (
          <div
            key={day.label}
            title={day.marks.length ? day.marks.join(', ') : 'Nothing'}
            className={cn('flex min-h-[62px] flex-col justify-between rounded-lg px-1 pb-[5px] pt-1.5 text-center', day.today ? 'bg-[color-mix(in_srgb,var(--accent)_16%,transparent)]' : 'bg-fill')}
          >
            <div className="flex min-h-[30px] flex-wrap content-end justify-center gap-[3px]">
              {day.marks.map((mark, i) => <i key={`${mark}-${i}`} className={cn('pr-mark', `pr-mark-${mark}`)} />)}
            </div>
            <div className={cn('num mt-1 text-[10.5px] text-faint', day.today && 'font-semibold text-accent-text')}>{day.label}</div>
          </div>
        ))}
      </div>
      <div className="mt-2 flex flex-wrap gap-x-3.5 gap-y-1 text-[11px] text-faint">
        <span className="inline-flex items-center gap-[5px]"><i className="pr-mark pr-mark-merged" />Merged</span>
        <span className="inline-flex items-center gap-[5px]"><i className="pr-mark pr-mark-opened" />Opened</span>
        <span className="inline-flex items-center gap-[5px]"><i className="pr-mark pr-mark-rv" />You reviewed</span>
        <span className="inline-flex items-center gap-[5px]"><i className="pr-mark pr-mark-closed" />Closed</span>
      </div>
    </div>
  );
}
