import { Slot } from '@radix-ui/react-slot'
import { cva, type VariantProps } from 'class-variance-authority'
import type { ComponentProps } from 'react'
import { cn } from '@/lib/utils'

const buttonVariants = cva(
  'inline-flex cursor-pointer items-center justify-center gap-1.5 font-semibold whitespace-nowrap shadow-none disabled:cursor-not-allowed disabled:opacity-50',
  {
    variants: {
      variant: {
        primary: 'bg-accent text-white hover:bg-accent-hover',
        secondary: 'border border-line bg-elevated text-ink hover:bg-hover',
        ghost: 'text-secondary hover:bg-hover hover:text-ink',
        icon: 'border border-line bg-elevated text-ink hover:bg-hover',
      },
      size: {
        default: 'h-8 px-3 text-[12.5px] rounded-[6px]',
        sm: 'h-7 px-2.5 text-xs rounded-[6px]',
        xs: 'h-6 px-2 text-[11px] rounded-[6px]',
        icon: 'size-8 rounded-[6px]',
      },
    },
    compoundVariants: [
      {
        variant: 'icon',
        class: 'aspect-square p-0',
      },
    ],
    defaultVariants: {
      variant: 'primary',
      size: 'default',
    },
  },
)

function Button({
  className,
  variant,
  size,
  asChild = false,
  ...props
}: ComponentProps<'button'> & VariantProps<typeof buttonVariants> & { asChild?: boolean }) {
  const Comp = asChild ? Slot : 'button'
  return <Comp className={cn(buttonVariants({ variant, size }), className)} {...props} />
}

export { Button, buttonVariants }
