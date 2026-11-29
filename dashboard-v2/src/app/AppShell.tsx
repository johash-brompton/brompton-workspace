import { Suspense } from 'react';
import { Outlet } from 'react-router-dom';
import { Brommie } from '@/brommie';
import { TooltipProvider } from '@/components/ui/tooltip';
import { Sidebar } from './Sidebar';
import { Toolbar } from './Toolbar';
import { useShell } from './shell-state';

export function AppShell() {
  const { botOn } = useShell();
  return (
    <TooltipProvider delayDuration={250}>
      <div className="flex h-screen">
        <Sidebar />
        <div className="flex min-h-0 min-w-0 flex-1 flex-col gap-2.5 px-4 pb-3.5 pt-2.5">
          <Toolbar />
          <main className="flex min-h-0 flex-1 flex-col">
            <Suspense fallback={<div className="p-6 text-muted">Loading…</div>}>
              <Outlet />
            </Suspense>
          </main>
        </div>
      </div>
      {botOn && <Brommie />}
    </TooltipProvider>
  );
}
