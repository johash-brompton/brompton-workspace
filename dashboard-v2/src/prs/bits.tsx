import { GitMerge, GitPullRequestClosed, GitPullRequestDraft } from 'lucide-react';
import { cn } from '@/lib/utils';
import { Dot, Tag } from '@/todos/parts';
import { STAGE_CHIP, readiness, type Annotated, type Pr, type PrKind } from './model';

const RADII = [15, 10.5, 6];

/** Checks (outer), reviews (middle), branch (inner). A full green set glows. */
export function Rings({ pr, me, kind }: { pr: Pr; me?: string; kind: PrKind }) {
  const ready = readiness(pr, { me, kind });
  const rings = [ready.checks, ready.reviews, ready.branch];
  const label = `Checks: ${ready.checks.value}. Reviews: ${ready.reviews.value}. Branch: ${ready.branch.value}.`;
  return (
    <span className={cn('pr-ring', ready.ok && 'pr-ring-ok')} role="img" aria-label={label} title={label}>
      <svg viewBox="0 0 36 36" aria-hidden="true">
        {rings.map((ring, i) => (
          <g key={ring.value + i}>
            <circle className="pr-trk" cx="18" cy="18" r={RADII[i]} />
            <circle
              className="pr-arc"
              cx="18"
              cy="18"
              r={RADII[i]}
              pathLength={100}
              stroke={`var(--${ring.tone})`}
              strokeDasharray={`${(ring.p * 100).toFixed(1)} 100`}
              opacity={ring.tone === 'grey' ? 0 : 1}
            />
          </g>
        ))}
      </svg>
    </span>
  );
}

function Glyph({ icon, color, selected }: { icon: React.ReactNode; color: string; selected?: boolean }) {
  return (
    <span
      className={cn('pr-glyph', selected && 'bg-[color-mix(in_srgb,var(--accent-ink)_22%,transparent)] text-accent-ink')}
      style={selected ? undefined : { background: `color-mix(in srgb, ${color} 18%, transparent)`, color }}
    >
      {icon}
    </span>
  );
}

/** Rings for an open PR, a draft mark, or a merged/closed mark. */
export function Lead({ pr, me, selected }: { pr: Annotated; me: string; selected?: boolean }) {
  if (pr.kind === 'recent') {
    const merged = pr.state === 'MERGED';
    return <Glyph selected={selected} color={merged ? 'var(--violet)' : 'var(--grey)'} icon={merged ? <GitMerge /> : <GitPullRequestClosed />} />;
  }
  if (pr.isDraft) return <Glyph selected={selected} color="var(--grey)" icon={<GitPullRequestDraft />} />;
  return <Rings pr={pr} me={me} kind={pr.kind} />;
}

export function Group({ label, meta, className }: { label: string; meta?: React.ReactNode; className?: string }) {
  return (
    <div className={cn('flex items-baseline gap-2 px-2 pb-1.5 text-[11px] font-semibold uppercase tracking-[.06em] text-faint', className)}>
      {label}
      <span className="ml-auto font-normal normal-case tracking-normal">{meta}</span>
    </div>
  );
}

export function Empty({ title, children }: { title: string; children?: React.ReactNode }) {
  return (
    <div className="px-2 py-[26px] text-center text-muted">
      <b className="mb-[3px] block text-[15px] text-fg">{title}</b>
      {children}
    </div>
  );
}

export function TicketTag({ pr, onAccent }: { pr: Pr; onAccent?: boolean }) {
  if (!pr.ticketId) return null;
  const chip = pr.localTicket?.stage ? STAGE_CHIP[pr.localTicket.stage] : undefined;
  return (
    <Tag onAccent={onAccent}>
      <Dot color={onAccent ? 'var(--accent-ink)' : chip?.color || 'var(--grey)'} />
      {pr.ticketId}
      {chip ? ` · ${chip.label}` : ''}
    </Tag>
  );
}

export function ToneTag({ color, className, children }: { color?: string; className?: string; children: React.ReactNode }) {
  if (!color) return <Tag className={className}>{children}</Tag>;
  return (
    <span
      className={cn('inline-flex h-5 items-center gap-[5px] whitespace-nowrap rounded-md px-[7px] text-[11.5px]', className)}
      style={{ background: `color-mix(in srgb, ${color} 16%, transparent)`, color }}
    >
      {children}
    </span>
  );
}
