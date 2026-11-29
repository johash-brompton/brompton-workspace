import { useState } from 'react';
import { Copy, Check } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';
import { TIER_ORDER, type Unit } from './model';

export function tierVariant(tier: string): 'red' | 'amber' | 'blue' | 'default' {
  return tier === 'P0' ? 'red' : tier === 'P1' ? 'amber' : tier === 'P2' ? 'blue' : 'default';
}

export function TierPill({ tier }: { tier: string }) {
  return <Badge variant={tierVariant(tier)} className="font-semibold">{tier}</Badge>;
}

export function EffortChip({ sp }: { sp?: number | string | null }) {
  if (sp === undefined || sp === null) return null;
  return <Badge variant="outline" title="Rough effort in story points">{sp} SP</Badge>;
}

export function CopyButton({ text, label, className }: { text: string; label: string; className?: string }) {
  const [state, setState] = useState<'idle' | 'ok' | 'fail'>('idle');
  const onClick = async () => {
    try {
      await navigator.clipboard.writeText(text);
      setState('ok');
    } catch {
      setState('fail');
    }
    setTimeout(() => setState('idle'), 1400);
  };
  return (
    <Button type="button" variant="secondary" size="sm" className={className} onClick={onClick} title={`Copy ${text}`}>
      {state === 'ok' ? <Check /> : <Copy />}
      {state === 'ok' ? 'Copied' : state === 'fail' ? 'Copy failed' : label}
    </Button>
  );
}

export function CmdLine({ cmd }: { cmd: string }) {
  return (
    <div className="flex items-center gap-2">
      <code className="min-w-0 flex-1 truncate rounded-md bg-fill px-2 py-1 font-mono text-xs">{cmd}</code>
      <CopyButton text={cmd} label="Copy" />
    </div>
  );
}

export function LinkButton({ className, ...props }: React.ButtonHTMLAttributes<HTMLButtonElement>) {
  return <button type="button" className={cn('text-xs text-accent-text hover:underline', className)} {...props} />;
}

export function Note({ children, warn }: { children: React.ReactNode; warn?: boolean }) {
  return <p className={cn('text-xs', warn ? 'text-amber' : 'text-muted')}>{children}</p>;
}

export function DevopsChip({ unit }: { unit: Unit }) {
  const d = unit.devops;
  if (!d) return null;
  const approved = Boolean(unit.ticket?.devopsApprovedBy);
  const owned = d.level === 'owned';
  const text = approved ? 'DevOps: approved' : owned ? 'DevOps: ask first' : 'DevOps: shared';
  const title = [...(d.areas || []), ...(d.paths || []), d.provisional ? '(provisional map, not yet confirmed by DevOps)' : '']
    .filter(Boolean)
    .join('\n');
  return <Badge variant={approved ? 'green' : owned ? 'red' : 'amber'} title={title}>{text}</Badge>;
}

export function TierStrip({ tiers = {} }: { tiers?: Record<string, number> }) {
  return (
    <div className="flex gap-2">
      {TIER_ORDER.map((t) => {
        const n = tiers[t] || 0;
        return (
          <div key={t} className={cn('flex min-w-[64px] items-baseline justify-between gap-2 rounded-lg bg-panel-2 px-3 py-2', n === 0 && 'opacity-50')}>
            <span className={cn('text-[11px] font-semibold', n > 0 && t === 'P0' && 'text-red', n > 0 && t === 'P1' && 'text-amber', n > 0 && t === 'P2' && 'text-blue')}>{t}</span>
            <span className="text-lg font-semibold tabular-nums">{n}</span>
          </div>
        );
      })}
    </div>
  );
}
