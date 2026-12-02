import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AlertTriangle, Copy, RefreshCw, Search } from 'lucide-react';
import { Pane } from '@/components/shell';
import { Kbd, MiniButton } from '@/todos/parts';
import { isoDate } from '@/todos/model';
import { create, useNow } from '@/todos/useTodos';
import { cn } from '@/lib/utils';
import { Empty, Group } from './bits';
import { Hero } from './Hero';
import { Inspector } from './Inspector';
import {
  REPO_CHIPS, applyBaseline, arrangePrs, detailAge, needsStow, pruneSeen, shippedGroups, stowCommand,
  todayTitle, unseenActivity, weekOf,
  type Annotated, type Pr, type Seen,
} from './model';
import { PrRow } from './Row';
import { usePrs } from './usePrs';
import './prs.css';

const SEEN_KEY = 'brompton-pr-seen';
type Scope = 'move' | 'waiting' | 'shipped';
const SCOPES: Array<[Scope, string]> = [['move', 'Your move'], ['waiting', 'Waiting'], ['shipped', 'Shipped']];

function readSeen(): Seen {
  try { return JSON.parse(localStorage.getItem(SEEN_KEY) || '{}') || {}; } catch { return {}; }
}
function writeSeen(seen: Seen) {
  try { localStorage.setItem(SEEN_KEY, JSON.stringify(seen)); } catch { /* storage blocked */ }
}

export default function PrsView() {
  const { data, isLoading, isFetching, error, refresh } = usePrs();
  const nowDate = useNow(60_000);
  const now = nowDate.getTime();
  const [scope, setScope] = useState<Scope>('move');
  const [text, setText] = useState('');
  const [repo, setRepo] = useState('');
  const [selectedUrl, setSelectedUrl] = useState<string | null>(null);
  const [seen, setSeen] = useState<Seen>(readSeen);
  const [notice, setNotice] = useState('');
  const filterRef = useRef<HTMLInputElement>(null);
  const listRef = useRef<HTMLDivElement>(null);
  const fromKeys = useRef(false);
  const noticeTimer = useRef(0);

  const flash = useCallback((message: string) => {
    setNotice(message);
    window.clearTimeout(noticeTimer.current);
    noticeTimer.current = window.setTimeout(() => setNotice(''), 2200);
  }, []);

  useEffect(() => {
    if (!data || data.error) return;
    const next = pruneSeen(applyBaseline(readSeen(), data), data);
    writeSeen(next);
    setSeen(next);
  }, [data]);

  const signedOut = data?.error?.kind === 'gh-auth' || data?.error?.kind === 'gh-missing';
  const arranged = useMemo(() => arrangePrs(data, { text, repo }), [data, text, repo]);
  const week = useMemo(() => weekOf(arranged.all, data?.login || '', now), [arranged.all, data?.login, now]);
  const visible = scope === 'move' ? [...arranged.reviews, ...arranged.yours] : scope === 'waiting' ? arranged.waiting : arranged.recent;
  const selected = visible.some((pr) => pr.url === selectedUrl) ? selectedUrl : visible[0]?.url ?? null;
  const current = arranged.all.find((pr) => pr.url === selected) || null;
  const showCounts = !!data && !signedOut && !(isLoading && !data);
  const thrown = error instanceof Error ? error.message : '';
  const banner = signedOut ? '' : data?.error?.message || thrown;

  const mark = useCallback((pr: Pr) => {
    if (!data?.fetchedAt) return;
    const next = { ...readSeen(), [pr.url]: data.fetchedAt };
    writeSeen(next);
    setSeen(next);
  }, [data?.fetchedAt]);

  const copyText = useCallback(async (value: string, message: string) => {
    try {
      await navigator.clipboard.writeText(value);
      flash(message);
    } catch {
      flash('Copy failed.');
    }
  }, [flash]);

  const addToday = useCallback(async (pr: Annotated) => {
    const title = todayTitle(pr);
    try {
      await create({ title, plannedFor: isoDate(new Date()) });
      flash(`Added to Today: ${title}`);
    } catch (err) {
      flash(err instanceof Error ? err.message : 'Could not add that to Today.');
    }
  }, [flash]);

  const openGitHub = useCallback((pr: Pr) => {
    mark(pr);
  }, [mark]);

  useEffect(() => {
    if (!fromKeys.current || !selected) return;
    fromKeys.current = false;
    listRef.current?.querySelector(`[data-url="${CSS.escape(selected)}"]`)?.scrollIntoView({ block: 'nearest' });
  }, [selected]);

  const keys = useRef({ scope, selected, visible, signedOut });
  keys.current = { scope, selected, visible, signedOut };

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (target?.closest('input, textarea, select, [contenteditable="true"]')) {
        if (e.key === 'Escape') target.blur();
        return;
      }
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      const key = e.key.toLowerCase();
      const k = keys.current;
      if (key === '/') {
        e.preventDefault();
        filterRef.current?.focus();
        return;
      }
      if (key === 'r') {
        e.preventDefault();
        void refresh(true);
        return;
      }
      if (key === '1' || key === '2' || key === '3') {
        setScope(SCOPES[Number(key) - 1][0]);
        setSelectedUrl(null);
        return;
      }
      if (k.signedOut) return;
      const urls = k.visible.map((pr) => pr.url);
      const index = urls.indexOf(k.selected || '');
      if (key === 'arrowdown' || key === 'arrowup') {
        e.preventDefault();
        const next = key === 'arrowdown' ? Math.min(urls.length - 1, index + 1) : Math.max(0, index - 1);
        if (urls[next]) {
          fromKeys.current = true;
          setSelectedUrl(urls[next]);
        }
        return;
      }
      const pr = k.visible.find((item) => item.url === k.selected);
      if (!pr || target?.closest('button, a, [role="tab"]')) return;
      if (key === 'enter') {
        e.preventDefault();
        mark(pr);
        window.open(pr.links.conversation, '_blank', 'noopener,noreferrer');
      } else if (key === 'a') {
        e.preventDefault();
        void addToday(pr);
      } else if (key === 'e') {
        e.preventDefault();
        mark(pr);
      }
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [addToday, mark, refresh]);

  const hero = arranged.reviews[0] || arranged.yours[0] || null;
  const restReviews = arranged.reviews.filter((pr) => pr.url !== hero?.url);
  const restYours = arranged.yours.filter((pr) => pr.url !== hero?.url);
  const waitingOnReviewers = arranged.waiting.filter((pr) => pr.action.key === 'waiting');
  const waitingOnChecks = arranged.waiting.filter((pr) => pr.action.key === 'checks-running');
  const drafts = arranged.waiting.filter((pr) => pr.action.key === 'draft');
  const shipped = shippedGroups(arranged.recent, now);
  const notStowed = arranged.recent.filter((pr) => needsStow(pr)).length;
  const freshOf = (pr: Annotated) => (pr.kind === 'recent' ? [] : unseenActivity(pr, seen)).length;

  const row = (pr: Annotated) => (
    <PrRow
      key={pr.url}
      pr={pr}
      selected={pr.url === selected}
      fresh={freshOf(pr)}
      now={now}
      me={data?.login || ''}
      onSelect={() => setSelectedUrl(pr.url)}
      onOpened={() => { setSelectedUrl(pr.url); openGitHub(pr); }}
      onToday={() => void addToday(pr)}
      onStow={() => void copyText(stowCommand(pr.ticketId || ''), `Copied ${stowCommand(pr.ticketId || '')}`)}
    />
  );

  let body: React.ReactNode;
  if (isLoading && !data) {
    body = (
      <>
        <div className="mb-4 h-[230px] animate-pulse rounded-[14px] bg-fill" />
        {Array.from({ length: 5 }, (_, i) => <div key={i} className="mb-1 h-[52px] animate-pulse rounded-[10px] bg-fill" />)}
      </>
    );
  } else if (signedOut) {
    body = (
      <div className="glass-inset m-[18px] grid grid-cols-[40px_minmax(0,1fr)] gap-3.5 rounded-[14px] p-[22px]">
        <span className="grid size-10 place-items-center rounded-xl bg-[color-mix(in_srgb,var(--amber)_18%,transparent)] text-amber">
          <AlertTriangle />
        </span>
        <div>
          <h3 className="text-[15px] font-semibold">{data?.error?.kind === 'gh-missing' ? 'The GitHub CLI is not installed' : 'The GitHub CLI is not signed in'}</h3>
          <p className="mb-3 mt-[3px] text-[12.5px] text-muted">{data?.error?.message}</p>
          <div className="flex h-9 max-w-[340px] items-center gap-2.5 rounded-[9px] bg-fill pl-3 pr-1.5 font-mono text-[12.5px]">
            <span className="flex-1">gh auth login</span>
            <MiniButton onClick={() => void copyText('gh auth login', 'Copied gh auth login')}><Copy />Copy</MiniButton>
          </div>
          <div className="mt-3">
            <MiniButton large primary onClick={() => void refresh(true)}><RefreshCw className="size-3.5" />Refresh</MiniButton>
          </div>
        </div>
      </div>
    );
  } else if (scope === 'move') {
    body = (
      <>
        {banner ? <div role="alert" className="mb-3 rounded-[10px] bg-fill px-3 py-2 text-xs text-red">{banner}</div> : null}
        {data?.errors?.length ? (
          <div className="mb-3 rounded-[10px] bg-fill px-3 py-2 text-xs text-amber">
            Could not load {data.errors.map((item) => item.pr).join(', ')}: {data.errors[0].message}
          </div>
        ) : null}
        {!data?.error ? (
          <Hero
            top={hero}
            reviews={arranged.reviews}
            waitingCount={arranged.waiting.length}
            week={week}
            selected={!!hero && hero.url === selected}
            now={now}
            onSelect={setSelectedUrl}
            onToday={(pr) => void addToday(pr)}
            onOpened={(pr) => { setSelectedUrl(pr.url); openGitHub(pr); }}
            onShowWaiting={() => { setScope('waiting'); setSelectedUrl(null); }}
          />
        ) : null}
        {restReviews.length ? <>{<Group label="Also waiting for your review" meta={restReviews.length} />}{restReviews.map(row)}</> : null}
        {restYours.length ? (
          <>
            <Group label="Your pull requests" meta={`${restYours.length} need you · ${arranged.waiting.length} waiting`} className={restReviews.length ? 'mt-3.5' : undefined} />
            {restYours.map(row)}
          </>
        ) : null}
        {!arranged.reviews.length && !arranged.yours.length && text.trim() ? <Empty title="No match.">Nothing on your move matches “{text.trim()}”.</Empty> : null}
      </>
    );
  } else if (scope === 'waiting') {
    body = arranged.waiting.length ? (
      <>
        {waitingOnReviewers.length ? <>{<Group label="Waiting on reviewers" meta={waitingOnReviewers.length} />}{waitingOnReviewers.map(row)}</> : null}
        {waitingOnChecks.length ? <><Group label="Checks running" meta={waitingOnChecks.length} className={waitingOnReviewers.length ? 'mt-3.5' : undefined} />{waitingOnChecks.map(row)}</> : null}
        {drafts.length ? <><Group label="Drafts" meta={drafts.length} className={waitingOnReviewers.length || waitingOnChecks.length ? 'mt-3.5' : undefined} />{drafts.map(row)}</> : null}
      </>
    ) : (
      <Empty title={text.trim() ? 'No match.' : 'Nothing is waiting on others.'}>
        {text.trim() ? `Nothing waiting matches “${text.trim()}”.` : 'Your open pull requests all need something from you.'}
      </Empty>
    );
  } else {
    body = arranged.recent.length ? (
      <>
        <p className="px-2 pb-3 text-[12.5px] text-muted">
          Merged or closed in the last 7 days.
          {notStowed ? <> <b className="font-semibold text-blue">{notStowed} not stowed yet</b>: run <span className="font-mono">/stow-knowledge</span> so the ticket records where it shipped.</> : null}
        </p>
        {shipped.map((group, i) => (
          <div key={group.label}>
            <Group label={group.label} meta={group.items.length} className={i ? 'mt-3.5' : undefined} />
            {group.items.map(row)}
          </div>
        ))}
      </>
    ) : (
      <Empty title={text.trim() ? 'No match.' : 'Nothing shipped this week.'} />
    );
  }

  const freshLine = signedOut
    ? 'GitHub CLI signed out'
    : data?.login
      ? `${data.login} · updated ${detailAge(data.fetchedAt, now)}`
      : '';

  return (
    <div className="flex min-h-0 flex-1 gap-3">
      <Pane className="flex min-w-0 flex-1 flex-col overflow-hidden" aria-label="Pull requests">
        <div className="flex items-center gap-3 px-[18px] pb-2.5 pt-4">
          <h1 className="whitespace-nowrap text-[22px] font-semibold tracking-[-.02em]">Pull requests</h1>
          <div role="tablist" aria-label="Lists" className="ml-auto inline-flex flex-none rounded-[9px] bg-fill p-0.5">
            {SCOPES.map(([key, label]) => {
              const count = key === 'move' ? arranged.counts.move : key === 'waiting' ? arranged.counts.waiting : arranged.counts.shipped;
              const on = scope === key;
              return (
                <button
                  key={key}
                  type="button"
                  role="tab"
                  aria-selected={on}
                  onClick={() => { setScope(key); setSelectedUrl(null); }}
                  className={cn('inline-flex items-center gap-1.5 rounded-[7px] px-3 py-1 text-[12.5px] text-muted', on && 'bg-seg-on text-fg shadow-[0_1px_3px_rgba(0,0,0,.2)]')}
                >
                  {label}
                  {showCounts ? (
                    <i className={cn('num text-[11px] not-italic', on ? 'text-muted' : key === 'move' && count ? 'font-semibold text-amber' : 'text-faint')}>{count}</i>
                  ) : null}
                </button>
              );
            })}
          </div>
          <button
            type="button"
            aria-label="Refresh"
            title="Refresh (R). Also refreshes every 5 minutes while this tab is open."
            disabled={isFetching}
            onClick={() => void refresh(true)}
            className="grid size-8 flex-none place-items-center rounded-lg text-muted hover:bg-fill hover:text-fg disabled:opacity-60"
          >
            <RefreshCw className={cn('size-4', isFetching && 'animate-spin')} />
          </button>
        </div>
        <label className="mx-[18px] mb-3 flex h-[38px] items-center gap-2.5 rounded-[10px] bg-fill px-3 text-faint focus-within:shadow-[0_0_0_3px_color-mix(in_srgb,var(--accent)_45%,transparent)]">
          <Search className="size-4" />
          <input
            ref={filterRef}
            value={text}
            onChange={(e) => setText(e.target.value)}
            placeholder="Filter by title, ticket, repo or person"
            autoComplete="off"
            aria-label="Filter by title, ticket, repo or person"
            className="min-w-0 flex-1 bg-transparent text-[13.5px] text-fg outline-none placeholder:text-faint"
          />
          <span className="flex gap-1">
            {REPO_CHIPS.map((chip) => (
              <button
                key={chip.id}
                type="button"
                aria-pressed={repo === chip.id}
                onClick={(e) => { e.preventDefault(); setRepo((currentRepo) => currentRepo === chip.id ? '' : chip.id); }}
                className={cn('h-[22px] rounded-md px-2 text-[11.5px] text-muted hover:bg-fill-strong hover:text-fg', repo === chip.id && 'bg-[color-mix(in_srgb,var(--accent)_18%,transparent)] text-accent-text')}
              >
                {chip.label}
              </button>
            ))}
          </span>
          <Kbd>/</Kbd>
        </label>
        <div ref={listRef} role="listbox" aria-label="Pull requests" className="min-h-0 flex-1 overflow-auto px-[18px] pb-[18px]">
          {body}
        </div>
        <div className="flex flex-none flex-wrap items-center gap-3.5 border-t border-line px-[18px] py-[9px] text-[11.5px] text-faint">
          {([
            [['↑', '↓'], 'Move'],
            [['Enter'], 'Open on GitHub'],
            [['A'], 'Add to Today'],
            [['E'], 'Mark seen'],
            [['1', '2', '3'], 'Lists'],
            [['/'], 'Filter'],
            [['R'], 'Refresh'],
          ] as const).map(([ks, label]) => (
            <span key={label} className="inline-flex items-center gap-[5px]">
              {ks.map((k) => <Kbd key={k}>{k}</Kbd>)}
              {label}
            </span>
          ))}
          <span className="ml-auto" title="Refreshes every 5 minutes while this tab is open">{freshLine}</span>
        </div>
      </Pane>
      <Inspector
        key={selected ?? 'none'}
        pr={signedOut || (isLoading && !data) ? null : current}
        me={data?.login || ''}
        now={now}
        seen={seen}
        onSeen={mark}
        onToday={(pr) => void addToday(pr)}
        onCopy={(value, message) => void copyText(value, message)}
      />
      <div role="status" aria-live="polite" className={cn('glass-popover pointer-events-none fixed bottom-4 left-1/2 z-50 -translate-x-1/2 rounded-xl px-3.5 py-[9px] text-[12.5px] transition-opacity', notice ? 'opacity-100' : 'opacity-0')}>
        {notice}
      </div>
    </div>
  );
}
