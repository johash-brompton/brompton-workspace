import { NavLink } from 'react-router-dom';
import { PanelLeft } from 'lucide-react';
import { cn } from '@/lib/utils';
import { navSections } from './nav';
import { useShell } from './shell-state';
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip';
import { isoDate, leftToday } from '@/todos/model';
import { useNow, useTodos } from '@/todos/useTodos';
import { yourMoveCount } from '@/prs/model';
import { usePrs } from '@/prs/usePrs';

/** Tasks left today beside "To do", and the Your move count beside "Pull requests". Empty until each list has loaded. */
function useNavCounts(): Record<string, number | undefined> {
  const { tasks, loading } = useTodos();
  const now = useNow(60_000);
  const prs = usePrs();
  const move = yourMoveCount(prs.data);
  return {
    '/todos': loading ? undefined : leftToday(tasks, isoDate(now)),
    '/prs': prs.isLoading && !prs.data ? undefined : move ?? undefined,
  };
}

function countPhrase(to: string, count: number): string {
  return to === '/prs' ? `${count} your move` : `${count} left today`;
}

export function Sidebar() {
  const { sidebarOpen, setSidebarOpen } = useShell();
  const counts = useNavCounts();
  return (
    <aside
      aria-label="Workspace views"
      className={cn(
        'glass-sidebar flex h-full flex-none flex-col gap-px overflow-y-auto border-r border-line px-2.5 py-3.5 transition-[width] duration-200',
        sidebarOpen ? 'w-[228px]' : 'w-16 items-center',
      )}
    >
      <div className={cn('mb-2 flex items-center gap-2.5', sidebarOpen ? 'pl-1.5' : 'justify-center')}>
        <div
          className="grid size-[30px] flex-none place-items-center rounded-lg text-sm font-bold text-white shadow-[0_1px_2px_rgba(0,0,0,.3),inset_0_.5px_0_rgba(255,255,255,.45)]"
          style={{ background: 'linear-gradient(180deg,#42a5ff,#0a6cff)' }}
          aria-hidden
        >
          B
        </div>
        {sidebarOpen && <b className="text-[13px] font-semibold leading-tight">Brompton<br />Workspace</b>}
      </div>

      {navSections.map((sec) => (
        <div key={sec.title} className={cn('flex flex-col gap-px', !sidebarOpen && 'items-center')}>
          {sidebarOpen ? (
            <div className="px-2 pb-1 pt-3.5 text-[11px] font-semibold text-faint">{sec.title}</div>
          ) : (
            <div className="my-2 h-px w-6 bg-line" />
          )}
          {sec.items.map(({ to, label, icon: Icon, end }) => {
            const count = counts[to];
            const name = count != null ? `${label}, ${countPhrase(to, count)}` : label;
            const link = (
              <NavLink
                key={to}
                to={to}
                end={end}
                aria-label={name}
                className={({ isActive }) =>
                  cn(
                    'flex h-[30px] items-center gap-2.5 rounded-[7px] text-[13.5px] text-fg transition-colors hover:bg-fill',
                    sidebarOpen ? 'w-full px-2.5' : 'w-9 justify-center',
                    isActive && 'bg-[color-mix(in_srgb,var(--accent)_22%,transparent)] font-medium',
                  )
                }
              >
                <Icon className="size-4 flex-none text-accent-text" />
                {sidebarOpen && <span className="flex-1 truncate">{label}</span>}
                {sidebarOpen && count != null ? <em className="num text-[11.5px] not-italic text-muted">{count}</em> : null}
              </NavLink>
            );
            return sidebarOpen ? (
              link
            ) : (
              <Tooltip key={to}>
                <TooltipTrigger asChild>{link}</TooltipTrigger>
                <TooltipContent side="right">{count != null ? `${label} · ${count}` : label}</TooltipContent>
              </Tooltip>
            );
          })}
        </div>
      ))}

      <div className="flex-1" />
      <button
        type="button"
        onClick={() => setSidebarOpen(!sidebarOpen)}
        aria-label={sidebarOpen ? 'Collapse sidebar' : 'Expand sidebar'}
        className={cn('flex h-[30px] items-center gap-2.5 rounded-[7px] text-muted hover:bg-fill hover:text-fg', sidebarOpen ? 'w-full px-2.5' : 'w-9 justify-center')}
      >
        <PanelLeft className="size-4" />
        {sidebarOpen && <span className="text-[13px]">Collapse</span>}
      </button>
    </aside>
  );
}
