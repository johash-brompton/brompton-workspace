import { createContext, useCallback, useContext, useMemo, useState, type ReactNode } from 'react';

interface ShellState {
  sidebarOpen: boolean;
  setSidebarOpen: (v: boolean) => void;
  /** Agent Bot toolbar toggle. When true the shell mounts <Brommie/>. */
  botOn: boolean;
  setBotOn: (v: boolean) => void;
}

const Ctx = createContext<ShellState | null>(null);
const read = (k: string, d: boolean) => {
  const v = localStorage.getItem(k);
  return v === null ? d : v === '1';
};

export function ShellStateProvider({ children }: { children: ReactNode }) {
  const [sidebarOpen, setOpen] = useState(() => read('dash.sidebar', true));
  const [botOn, setBot] = useState(() => read('dash.bot', true));
  const setSidebarOpen = useCallback((v: boolean) => {
    localStorage.setItem('dash.sidebar', v ? '1' : '0');
    setOpen(v);
  }, []);
  const setBotOn = useCallback((v: boolean) => {
    localStorage.setItem('dash.bot', v ? '1' : '0');
    setBot(v);
  }, []);
  const value = useMemo(() => ({ sidebarOpen, setSidebarOpen, botOn, setBotOn }), [sidebarOpen, botOn, setSidebarOpen, setBotOn]);
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useShell() {
  const v = useContext(Ctx);
  if (!v) throw new Error('useShell must be used inside <ShellStateProvider>');
  return v;
}
