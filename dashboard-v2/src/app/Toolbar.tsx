import { useEffect, useRef, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { Bell, Bot, Moon, Plus, Search, SlidersHorizontal, Sun } from 'lucide-react';
import { api, openEvents, routes } from '@/lib/api';
import { useAppearance } from '@/lib/appearance';
import { Button } from '@/components/ui/button';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { Slider } from '@/components/ui/slider';
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip';
import { cn } from '@/lib/utils';
import { useShell } from './shell-state';

interface Stats {
  ready: number;
  blocked: number;
  total: number;
}

/** Loose read of /api/overview: tickets carry a stage/status string. Missing data shows a dash. */
function useStats(): Stats | null {
  const [stats, setStats] = useState<Stats | null>(null);
  useEffect(() => {
    let alive = true;
    let timer: number | undefined;
    const load = () =>
      api
        .get<{ tickets?: Array<Record<string, unknown>> }>(routes.overview)
        .then((o) => {
          if (!alive) return;
          const tickets = Array.isArray(o.tickets) ? o.tickets : [];
          const st = (t: Record<string, unknown>) => String(t.stage ?? t.status ?? '');
          setStats({
            total: tickets.length,
            ready: tickets.filter((t) => st(t) === 'READY_TO_IMPLEMENT').length,
            blocked: tickets.filter((t) => st(t) === 'BLOCKED_ON_PO').length,
          });
        })
        .catch(() => alive && setStats(null));
    load();
    const sse = openEvents({
      onMessage: (d) => {
        const type = (d as { type?: string } | null)?.type;
        if (type && type !== 'connected' && !type.startsWith('agent-')) {
          window.clearTimeout(timer);
          timer = window.setTimeout(load, 400);
        }
      },
    });
    return () => {
      alive = false;
      window.clearTimeout(timer);
      sse.close();
    };
  }, []);
  return stats;
}

function StatPill({ color, label, value, onClick }: { color: string; label: string; value: number | string; onClick?: () => void }) {
  return (
    <button type="button" className="pill hidden lg:inline-flex" onClick={onClick}>
      <span className="status-dot" style={{ ['--c' as string]: `var(--${color})` }} />
      {label} <b className="num">{value}</b>
    </button>
  );
}

export function AppearanceControl() {
  const { glass, setGlass, theme } = useAppearance();
  return (
    <Popover>
      <Tooltip>
        <TooltipTrigger asChild>
          <PopoverTrigger asChild>
            <Button variant="ghost" size="icon" aria-label="Appearance">
              <SlidersHorizontal />
            </Button>
          </PopoverTrigger>
        </TooltipTrigger>
        <TooltipContent>Appearance</TooltipContent>
      </Tooltip>
      <PopoverContent className="w-72">
        <div className="mb-1 text-[13px] font-semibold">Appearance</div>
        <p className="mb-3 text-xs text-muted">{theme === 'dark' ? 'Dark' : 'Light'} theme. Liquid Glass adds blur and tint to panels.</p>
        <div className="flex items-center gap-3">
          <span className="text-[12.5px] font-medium">Liquid Glass</span>
          <Slider min={0} max={100} step={1} value={[glass]} onValueChange={([v]) => setGlass(v)} aria-label="Liquid Glass" />
          <output className="num w-9 text-right text-xs text-muted">{glass}</output>
        </div>
        <div className="mt-3 flex justify-between text-[11px] text-faint">
          <span>Solid</span>
          <button type="button" className="text-accent-text hover:underline" onClick={() => setGlass(0)}>
            Reset
          </button>
          <span>Glass</span>
        </div>
      </PopoverContent>
    </Popover>
  );
}

export function Toolbar() {
  const { theme, toggleTheme } = useAppearance();
  const { botOn, setBotOn } = useShell();
  const navigate = useNavigate();
  const loc = useLocation();
  const stats = useStats();
  const [q, setQ] = useState('');
  const input = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        input.current?.focus();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    const v = q.trim();
    navigate(v ? `/tickets?q=${encodeURIComponent(v)}` : '/tickets');
  };

  return (
    <header className="glass-toolbar flex flex-none items-center gap-2 rounded-[14px] px-0 py-0 [padding:calc(var(--glass)*4px)_calc(var(--glass)*8px)]">
      <StatPill color="green" label="Ready to build" value={stats?.ready ?? '–'} onClick={() => navigate('/tickets?seg=READY')} />
      <StatPill color="red" label="Blocked" value={stats?.blocked ?? '–'} onClick={() => navigate('/tickets?seg=BLOCKED')} />
      <StatPill color="grey" label="Tickets" value={stats?.total ?? '–'} onClick={() => navigate('/tickets')} />

      <form onSubmit={submit} className="relative ml-auto w-full max-w-[320px]" role="search">
        <Search className="pointer-events-none absolute left-2.5 top-1/2 size-4 -translate-y-1/2 text-faint" />
        <input
          ref={input}
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder="Search tickets…  Ctrl K"
          aria-label="Search"
          className="h-8 w-full rounded-full bg-fill pl-8 pr-3 text-[13px] text-fg placeholder:text-faint"
        />
      </form>

      <button type="button" className="pill" aria-pressed={botOn} onClick={() => setBotOn(!botOn)} title="Show or hide the robots">
        <Bot className="size-4" style={{ color: botOn ? 'var(--accent-text)' : undefined }} />
        <span className="hidden xl:inline">Agent Bot</span>
        <b className={cn('text-[11px]', !botOn && 'text-faint')}>{botOn ? 'On' : 'Off'}</b>
      </button>

      <Popover>
        <Tooltip>
          <TooltipTrigger asChild>
            <PopoverTrigger asChild>
              <Button variant="ghost" size="icon" aria-label="Notifications">
                <Bell />
              </Button>
            </PopoverTrigger>
          </TooltipTrigger>
          <TooltipContent>Notifications</TooltipContent>
        </Tooltip>
        <PopoverContent className="w-80">
          <div className="mb-1 text-[13px] font-semibold">Notifications</div>
          <p className="text-xs text-muted">Jira drift, DevOps sign-off and sibling alerts will appear here. The Home lane wires the feed.</p>
        </PopoverContent>
      </Popover>

      <AppearanceControl />

      <Tooltip>
        <TooltipTrigger asChild>
          <Button variant="ghost" size="icon" aria-label="Toggle theme" onClick={toggleTheme}>
            {theme === 'dark' ? <Sun /> : <Moon />}
          </Button>
        </TooltipTrigger>
        <TooltipContent>{theme === 'dark' ? 'Light theme' : 'Dark theme'}</TooltipContent>
      </Tooltip>

      <Button onClick={() => navigate(`/tickets?new=1${loc.pathname === '/tickets' ? '&t=' + Date.now() : ''}`)}>
        <Plus /> New ticket
      </Button>
    </header>
  );
}
