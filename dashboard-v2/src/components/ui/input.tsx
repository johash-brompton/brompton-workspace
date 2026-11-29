import * as React from 'react';
import { cn } from '@/lib/utils';

export const Input = React.forwardRef<HTMLInputElement, React.InputHTMLAttributes<HTMLInputElement>>(({ className, type, ...props }, ref) => (
  <input
    ref={ref}
    type={type}
    className={cn(
      'flex h-8 w-full rounded-md border-0 bg-fill px-3 text-[13px] text-fg placeholder:text-faint disabled:opacity-50',
      className,
    )}
    {...props}
  />
));
Input.displayName = 'Input';
