import type { ComponentProps } from 'react'
import { cn } from '@/lib/utils'

function Input({ className, ...props }: ComponentProps<'input'>) {
  return (
    <input
      className={cn(
        'h-8 w-full min-w-0 rounded-[6px] border border-line bg-elevated px-2.5 text-[12.5px] text-ink shadow-none outline-none placeholder:text-muted placeholder:opacity-100',
        className,
      )}
      {...props}
    />
  )
}

export { Input }
