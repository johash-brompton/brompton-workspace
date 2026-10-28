import type { ComponentProps } from 'react'
import { cn } from '@/lib/utils'

function Textarea({ className, ...props }: ComponentProps<'textarea'>) {
  return (
    <textarea
      className={cn(
        'min-h-20 w-full rounded-[6px] border border-line bg-elevated px-2.5 py-2 font-mono text-[12.5px] leading-[1.4] text-ink shadow-none outline-none placeholder:text-muted placeholder:opacity-100',
        className,
      )}
      {...props}
    />
  )
}

export { Textarea }
