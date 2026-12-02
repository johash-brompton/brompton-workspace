import { Copy, ExternalLink, Plus } from 'lucide-react';
import { cn } from '@/lib/utils';
import { MiniButton, ON_ACCENT, ON_ACCENT_HOVER, ON_ACCENT_TEXT, Tag } from '@/todos/parts';
import { Lead, TicketTag } from './bits';
import {
  displayName, moveFor, moveHref, needsStow, repoShort, rowActionText, shortAge, sizeBucket, stripTitle, toneColor,
  type Annotated,
} from './model';

interface Props {
  pr: Annotated;
  selected: boolean;
  fresh: number;
  now: number;
  me: string;
  onSelect: () => void;
  onOpened: () => void;
  onToday: () => void;
  onStow: () => void;
}

/** One pull request. Hover or selection swaps the age for Today and Open. */
export function PrRow({ pr, selected, fresh, now, me, onSelect, onOpened, onToday, onStow }: Props) {
  const recent = pr.kind === 'recent';
  const action = rowActionText(pr, now);
  const bucket = sizeBucket(pr.size);
  const move = recent ? null : moveFor(pr, pr.kind, now);
  const href = move ? moveHref(pr, move) : pr.links.conversation;
  const openLabel = move?.link === 'files' ? 'Review' : 'Open';
  const age = recent ? '' : shortAge(pr.kind === 'review' ? pr.createdAt : pr.updatedAt, now);

  return (
    <div
      role="option"
      aria-selected={selected}
      data-url={pr.url}
      onClick={onSelect}
      className={cn('group relative mt-px flex cursor-default items-start gap-[11px] rounded-[10px] p-2', selected ? 'bg-accent text-accent-ink' : 'hover:bg-fill')}
    >
      {fresh > 0 && !selected ? <span className="absolute -left-[9px] top-[19px] size-[7px] rounded-full bg-accent" aria-hidden="true" /> : null}
      <Lead pr={pr} me={me} selected={selected} />
      <div className="min-w-0 flex-1">
        <div className="truncate text-[13.5px] font-medium" title={pr.title}>{stripTitle(pr.title)}</div>
        <div className={cn('mt-[3px] flex flex-wrap items-center gap-1.5 text-[11.5px]', selected ? ON_ACCENT_TEXT : 'text-faint')}>
          <span className={cn('font-semibold', selected && 'text-accent-ink')} style={selected ? undefined : { color: toneColor(action.tone) }}>{action.text}</span>
          <span className="font-mono">{repoShort(pr)} #{pr.number}</span>
          <TicketTag pr={pr} onAccent={selected} />
          {bucket && pr.size ? (
            <Tag onAccent={selected}>
              <span title={`${pr.size.additions} added, ${pr.size.deletions} removed, ${pr.size.files} files`}>{bucket}</span>
            </Tag>
          ) : null}
          {pr.kind === 'review' ? <span>by {displayName(pr.author)}</span> : null}
          {needsStow(pr) ? (
            <Tag onAccent={selected} className={selected ? undefined : 'bg-[color-mix(in_srgb,var(--blue)_16%,transparent)] text-blue'}>Not stowed</Tag>
          ) : null}
        </div>
      </div>
      <div className={cn('flex flex-col items-end gap-1 pt-px group-hover:hidden', selected && 'hidden')}>
        {age ? <span className="num text-[11.5px] text-faint">{age}</span> : null}
        {fresh > 0 ? (
          <span className={cn('inline-flex items-center gap-[5px] text-[11px] font-semibold', selected ? 'text-accent-ink' : 'text-accent-text')}>
            <span className={cn('size-[7px] rounded-full', selected ? 'bg-accent-ink' : 'bg-accent')} aria-hidden="true" />
            {fresh} new
          </span>
        ) : null}
      </div>
      <div className={cn('hidden items-center gap-1.5 self-center group-hover:flex', selected && 'flex')}>
        {recent && needsStow(pr) ? (
          <MiniButton onClick={(e) => { e.stopPropagation(); onStow(); }} className={cn(selected && [ON_ACCENT, ON_ACCENT_HOVER])}>
            <Copy />
            <span className="font-mono text-xs">/stow-knowledge</span>
          </MiniButton>
        ) : null}
        {!recent ? (
          <MiniButton onClick={(e) => { e.stopPropagation(); onToday(); }} className={cn(selected && [ON_ACCENT, ON_ACCENT_HOVER])}>
            <Plus />
            Today
          </MiniButton>
        ) : null}
        <a
          href={href}
          target="_blank"
          rel="noopener noreferrer"
          onClick={(e) => { e.stopPropagation(); onOpened(); }}
          className={cn(
            'inline-flex h-7 items-center gap-1.5 whitespace-nowrap rounded-[7px] bg-fill px-[11px] text-[12.5px] font-medium hover:bg-fill-strong [&_svg]:size-3.5',
            selected && [ON_ACCENT, ON_ACCENT_HOVER],
          )}
        >
          <ExternalLink />
          {openLabel}
        </a>
      </div>
    </div>
  );
}
