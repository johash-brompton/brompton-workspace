// The glass tour card at the bottom centre of the Galaxy stage (the mockup's `.tour`): the tour's
// name, "Stop N of M", the stop's title and caption, a stale warning, the cite, a progress bar and
// Exit / Back / Next. Every value comes from the map response's `tours`.

import { AlertTriangle } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Progress } from '@/components/ui/progress';
import { cn } from '@/lib/utils';
import { FAINT, SOFT } from './Hud';
import { citeLine, editorUrl, formatCite, tourStopStaleReason } from './model';
import type { GalaxyTour } from './types';

export const TOUR_CARD_WIDTH = 440;

interface Props {
  tour: GalaxyTour;
  index: number;
  workspaceRoot?: string;
  onBack: () => void;
  onNext: () => void;
  onExit: () => void;
}

export function TourCard({ tour, index, workspaceRoot, onBack, onNext, onExit }: Props) {
  const stop = tour.stops[index];
  if (!stop) return null;
  const total = tour.stops.length;
  const last = index === total - 1;
  const stale = tourStopStaleReason(stop);
  const cite = formatCite(stop.cite);
  const href = stop.cite ? editorUrl(workspaceRoot, stop.cite.repo, stop.cite.path, citeLine(stop.cite.lines)) : null;
  return (
    <section
      className="glass-popover max-w-[calc(100vw-32px)] rounded-[18px] px-4 pb-3 pt-3.5 text-fg animate-in fade-in-0 zoom-in-95"
      style={{ width: TOUR_CARD_WIDTH }}
      aria-label={`Guided tour: ${tour.title}`}
      aria-live="polite"
    >
      <div className={cn('flex justify-between gap-3 text-[11px] font-semibold uppercase tracking-[.04em]', FAINT)}>
        <span className="truncate">{tour.title}</span>
        <span className="shrink-0">
          Stop {index + 1} of {total}
        </span>
      </div>
      <h3 className="mb-1 mt-1 text-[16px] font-semibold leading-snug tracking-[-.015em]">{stop.title}</h3>
      <p className={cn('max-h-[132px] overflow-auto text-[12.5px] leading-[1.45]', SOFT)}>{stop.caption}</p>
      {stale && (
        <div className="mt-2 flex gap-2 rounded-[10px] bg-[color-mix(in_srgb,var(--amber)_14%,transparent)] px-2.5 py-1.5 text-[12px]">
          <AlertTriangle className="mt-px h-3.5 w-3.5 shrink-0 text-amber" aria-hidden />
          <div>
            <div className="text-amber">{stale.text}</div>
            <div className={cn('mt-0.5 text-[11.5px]', FAINT)}>{stale.next}</div>
          </div>
        </div>
      )}
      {cite && (
        <div className="mt-2 flex items-center gap-2">
          <span className={cn('min-w-0 flex-1 truncate font-mono text-[10.5px]', FAINT)} title={cite}>
            {cite}
          </span>
          {href ? (
            <a href={href} className="shrink-0 text-[11.5px] font-medium text-accent-text hover:underline" title="Open the cited lines in the editor">
              Open in editor
            </a>
          ) : (
            <span className={cn('shrink-0 text-[11.5px]', FAINT)} title="The workspace root or repository is unknown.">
              Open in editor
            </span>
          )}
        </div>
      )}
      <Progress value={((index + 1) / total) * 100} className="my-2.5 h-[3px]" aria-label={`Stop ${index + 1} of ${total}`} />
      <div className="flex items-center gap-2">
        <Button variant="ghost" size="sm" onClick={onExit} title="Leave the tour (Esc)">
          Exit
        </Button>
        <span className="flex-1" />
        <Button variant="secondary" size="sm" onClick={onBack} disabled={index === 0} title="Previous stop (←)">
          Back
        </Button>
        <Button size="sm" onClick={onNext} title={last ? 'End the tour' : 'Next stop (→)'}>
          {last ? 'Finish' : 'Next'}
        </Button>
      </div>
    </section>
  );
}
