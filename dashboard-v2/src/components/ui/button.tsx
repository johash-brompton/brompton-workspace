import * as React from 'react';
import { Slot } from '@radix-ui/react-slot';
import { cva, type VariantProps } from 'class-variance-authority';
import { cn } from '@/lib/utils';

export const buttonVariants = cva(
  'inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-md text-[13px] font-medium transition-colors disabled:pointer-events-none disabled:opacity-50 [&_svg]:size-4 [&_svg]:shrink-0',
  {
    variants: {
      variant: {
        default: 'bg-accent text-accent-ink hover:brightness-110',
        secondary: 'bg-fill text-fg hover:bg-fill-strong',
        outline: 'border border-line-strong bg-transparent text-fg hover:bg-fill',
        ghost: 'text-muted hover:bg-fill hover:text-fg',
        destructive: 'bg-red text-white hover:brightness-110',
        link: 'text-accent-text underline-offset-4 hover:underline',
      },
      size: { default: 'h-8 px-3.5', sm: 'h-7 px-2.5 text-xs', lg: 'h-10 px-5', icon: 'size-8' },
    },
    defaultVariants: { variant: 'default', size: 'default' },
  },
);

export interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement>, VariantProps<typeof buttonVariants> {
  asChild?: boolean;
}

export const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(({ className, variant, size, asChild, ...props }, ref) => {
  const Comp = asChild ? Slot : 'button';
  return <Comp ref={ref} className={cn(buttonVariants({ variant, size }), className)} {...props} />;
});
Button.displayName = 'Button';
