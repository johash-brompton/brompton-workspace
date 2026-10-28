import * as ScrollAreaPrimitive from '@radix-ui/react-scroll-area'
import type { ComponentProps } from 'react'
import { cn } from '@/lib/utils'

function ScrollBar({
  orientation = 'vertical',
}: {
  orientation?: 'vertical' | 'horizontal'
}) {
  return (
    <ScrollAreaPrimitive.ScrollAreaScrollbar
      orientation={orientation}
      className={cn(
        'flex touch-none bg-transparent select-none',
        orientation === 'vertical' ? 'h-full w-1.5' : 'h-1.5 w-full flex-col',
      )}
    >
      <ScrollAreaPrimitive.ScrollAreaThumb className="relative flex-1 bg-[#707070]" />
    </ScrollAreaPrimitive.ScrollAreaScrollbar>
  )
}

function ScrollArea({ className, children, ...props }: ComponentProps<typeof ScrollAreaPrimitive.Root>) {
  return (
    <ScrollAreaPrimitive.Root className={cn('relative overflow-hidden', className)} {...props}>
      <ScrollAreaPrimitive.Viewport className="h-full w-full">{children}</ScrollAreaPrimitive.Viewport>
      <ScrollBar />
      <ScrollBar orientation="horizontal" />
      <ScrollAreaPrimitive.Corner />
    </ScrollAreaPrimitive.Root>
  )
}

export { ScrollArea }
