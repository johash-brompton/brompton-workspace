import { Check } from 'lucide-react';
import { cn } from '@/lib/utils';
import type { TaskStatus } from './types';

/** Round state marker: empty ring (to do), half ring (doing), filled check (done). */
export function StatusIcon({ status, className }: { status: TaskStatus; className?: string }) {
  const base = 'relative inline-flex size-4 shrink-0 items-center justify-center rounded-full border-[1.5px]';
  if (status === 'done') {
    return (
      <span aria-hidden className={cn(base, 'border-green bg-green text-white', className)}>
        <Check className="size-2.5" strokeWidth={3} />
      </span>
    );
  }
  if (status === 'doing') {
    return (
      <span aria-hidden className={cn(base, 'border-amber', className)}>
        <span className="size-1.5 rounded-full bg-amber" />
      </span>
    );
  }
  return <span aria-hidden className={cn(base, 'border-faint', className)} />;
}
