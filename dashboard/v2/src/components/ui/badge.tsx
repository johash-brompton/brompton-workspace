import { cva, type VariantProps } from 'class-variance-authority'
import type { ComponentProps } from 'react'
import { cn } from '@/lib/utils'

const badgeVariants = cva(
  'inline-flex items-center rounded-full border px-1.5 py-px text-[11px] font-semibold',
  {
    variants: {
      variant: {
        neutral: 'border-line bg-elevated text-secondary',
        green: 'border-transparent bg-ready-soft text-ready',
        red: 'border-transparent bg-blocked-soft text-blocked',
        amber: 'border-transparent bg-warn-soft text-warn',
        purple: 'border-transparent bg-extra-soft text-extra',
        blue: 'border-transparent bg-accent-soft text-accent',
      },
    },
    defaultVariants: {
      variant: 'neutral',
    },
  },
)

function Badge({
  className,
  variant,
  ...props
}: ComponentProps<'span'> & VariantProps<typeof badgeVariants>) {
  return <span className={cn(badgeVariants({ variant }), className)} {...props} />
}

export { Badge }
