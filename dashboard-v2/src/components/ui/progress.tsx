import * as React from 'react';
import * as ProgressPrimitive from '@radix-ui/react-progress';
import { cn } from '@/lib/utils';

type Props = React.ComponentPropsWithoutRef<typeof ProgressPrimitive.Root> & { barClassName?: string };

/** Slim 4px bar like the mockup's stage and wave bars. Set the colour with barClassName (e.g. "bg-green"). */
export const Progress = React.forwardRef<React.ElementRef<typeof ProgressPrimitive.Root>, Props>(
  ({ className, barClassName, value, ...props }, ref) => (
    <ProgressPrimitive.Root ref={ref} className={cn('relative h-1 w-full overflow-hidden rounded-sm bg-surface-3', className)} value={value} {...props}>
      <ProgressPrimitive.Indicator
        className={cn('h-full rounded-sm bg-accent transition-all', barClassName)}
        style={{ width: `${Math.min(100, Math.max(0, value || 0))}%` }}
      />
    </ProgressPrimitive.Root>
  ),
);
Progress.displayName = 'Progress';
