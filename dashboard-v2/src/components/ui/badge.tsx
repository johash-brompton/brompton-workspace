import * as React from 'react';
import { cva, type VariantProps } from 'class-variance-authority';
import { cn } from '@/lib/utils';

export const badgeVariants = cva(
  'inline-flex items-center gap-1 rounded-[5px] px-1.5 py-px text-[11px] font-semibold',
  {
    variants: {
      variant: {
        default: 'bg-fill text-muted',
        accent: 'bg-accent text-accent-ink',
        green: 'bg-[color-mix(in_srgb,var(--green)_16%,transparent)] text-green',
        amber: 'bg-[color-mix(in_srgb,var(--amber)_16%,transparent)] text-amber',
        red: 'bg-[color-mix(in_srgb,var(--red)_16%,transparent)] text-red',
        blue: 'bg-[color-mix(in_srgb,var(--blue)_16%,transparent)] text-blue',
        violet: 'bg-[color-mix(in_srgb,var(--violet)_16%,transparent)] text-violet',
        outline: 'border border-line-strong text-muted',
      },
    },
    defaultVariants: { variant: 'default' },
  },
);

export interface BadgeProps extends React.HTMLAttributes<HTMLSpanElement>, VariantProps<typeof badgeVariants> {}

export function Badge({ className, variant, ...props }: BadgeProps) {
  return <span className={cn(badgeVariants({ variant }), className)} {...props} />;
}
