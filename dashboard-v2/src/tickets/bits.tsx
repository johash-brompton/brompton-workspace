import type { CSSProperties, ReactNode } from 'react';
import { cn } from '@/lib/utils';
import { Badge } from '@/components/ui/badge';
import { DEVOPS_CHIP, STAGE_COLOR, type Row, type StageCount, STAGE_LABELS } from './model';

const cv = (c: string): CSSProperties => ({ ['--c' as string]: c });

export function Dot({ color, className }: { color: string; className?: string }) {
  return <span className={cn('status-dot', className)} style={cv(color)} />;
}

/** A pill-shaped chip tinted by one colour token (as the mockup's `chip tone`). */
export function Chip({ color, children, className, title }: { color?: string; children: ReactNode; className?: string; title?: string }) {
  return (
    <span
      title={title}
      className={cn('inline-flex items-center gap-1.5 rounded-full bg-fill px-2.5 py-0.5 text-xs text-muted', className)}
      style={color ? { ...cv(color), background: 'color-mix(in srgb, var(--c) 16%, transparent)', color: 'var(--c)' } : undefined}
    >
      {children}
    </span>
  );
}

export function StageChip({ stage }: { stage: string | null }) {
  const c = STAGE_COLOR[stage || ''] || 'var(--grey)';
  return (
    <Chip color={c}>
      <Dot color={c} />
      {STAGE_LABELS[stage || ''] || stage || 'No stage'}
    </Chip>
  );
}

export function DevopsChip({ row }: { row: Pick<Row, 'devopsStatus' | 'devopsPaths' | 'devopsProvisional'> }) {
  const chip = row.devopsStatus ? DEVOPS_CHIP[row.devopsStatus] : null;
  if (!chip) return null;
  const lines = [chip.why, ...row.devopsPaths];
  if (row.devopsProvisional) lines.push('(provisional map, not yet confirmed by DevOps)');
  return (
    <Badge variant={chip.tone} title={lines.join('\n')}>
      {chip.text}
    </Badge>
  );
}

export function ChecklistChip({ checklist }: { checklist: Row['checklist'] }) {
  if (!checklist) return null;
  return (
    <Badge variant={checklist.verified === checklist.total ? 'green' : 'default'} title="Manual checks ticked by you. Unticked checks block nothing.">
      {checklist.verified} of {checklist.total} verified
    </Badge>
  );
}

/** Segmented progress bar by stage, as the mockup's `.pbar`. */
export function StageBar({ counts, className }: { counts: StageCount[]; className?: string }) {
  return (
    <span className={cn('flex h-1.5 gap-0.5 overflow-hidden rounded-[3px]', className)} role="img" aria-label={counts.map((c) => `${c.n} ${STAGE_LABELS[c.stage]}`).join(', ')}>
      {counts.map((c) => (
        <i key={c.stage} className="block rounded-[1px]" style={{ flex: c.n, background: STAGE_COLOR[c.stage] }} />
      ))}
    </span>
  );
}

export function Empty({ children }: { children: ReactNode }) {
  return <p className="px-4 py-7 text-center text-muted">{children}</p>;
}

export function SecHead({ title, meta, right }: { title: ReactNode; meta?: ReactNode; right?: ReactNode }) {
  return (
    <div className="mb-2.5 flex flex-wrap items-center gap-2.5">
      <h3 className="text-[13.5px] font-semibold">{title}</h3>
      {meta}
      {right ? <div className="ml-auto flex flex-wrap gap-1.5">{right}</div> : null}
    </div>
  );
}
