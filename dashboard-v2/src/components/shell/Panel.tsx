import * as React from 'react';
import { cn } from '@/lib/utils';

/**
 * Shared surfaces. Every view MUST build its panels from these (or from the bg-panel / bg-panel-2 /
 * bg-pane utilities), never from a hard-coded colour, so the Liquid Glass setting reaches every view.
 *
 *  <Pane>   a large scrolling region (a list column, a detail column, a whole view body)
 *  <Card>   a padded content box on a dashboard (title row + body)
 *  <Panel>  the bare glass surface both of the above are made from
 *  <Inset>  a tile / stage / row sitting inside a Panel, Pane or Card (uses bg-panel-2)
 */
type DivProps = React.HTMLAttributes<HTMLDivElement>;

export const Panel = React.forwardRef<HTMLDivElement, DivProps>(({ className, ...props }, ref) => (
  <div ref={ref} className={cn('glass-panel rounded-[14px]', className)} {...props} />
));
Panel.displayName = 'Panel';

export const Pane = React.forwardRef<HTMLDivElement, DivProps>(({ className, ...props }, ref) => (
  <div ref={ref} className={cn('glass-panel min-h-0 overflow-auto rounded-[14px]', className)} {...props} />
));
Pane.displayName = 'Pane';

export const Card = React.forwardRef<HTMLDivElement, DivProps>(({ className, ...props }, ref) => (
  <div ref={ref} className={cn('glass-panel rounded-[14px] px-[18px] py-4', className)} {...props} />
));
Card.displayName = 'Card';

export function CardHeader({
  title,
  meta,
  right,
  className,
}: {
  title: React.ReactNode;
  meta?: React.ReactNode;
  right?: React.ReactNode;
  className?: string;
}) {
  return (
    <div className={cn('mb-3.5 flex items-baseline gap-2.5', className)}>
      <h2 className="text-[15px] font-semibold tracking-[-.012em]">{title}</h2>
      {meta ? <span className="text-xs text-faint">{meta}</span> : null}
      {right ? <div className="ml-auto">{right}</div> : null}
    </div>
  );
}

export const Inset = React.forwardRef<HTMLDivElement, DivProps>(({ className, ...props }, ref) => (
  <div ref={ref} className={cn('glass-inset rounded-[10px] px-3 py-3', className)} {...props} />
));
Inset.displayName = 'Inset';
