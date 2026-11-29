import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';

export type Theme = 'dark' | 'light';
const THEME_KEY = 'dash.theme';
const GLASS_KEY = 'dash.glass';

function systemTheme(): Theme {
  return window.matchMedia?.('(prefers-color-scheme: light)').matches ? 'light' : 'dark';
}
function storedTheme(): Theme | null {
  const t = localStorage.getItem(THEME_KEY);
  return t === 'light' || t === 'dark' ? t : null;
}
function storedGlass(): number {
  const n = Number(localStorage.getItem(GLASS_KEY));
  return Number.isFinite(n) ? Math.min(100, Math.max(0, Math.round(n))) : 0;
}

interface AppearanceValue {
  theme: Theme;
  setTheme: (t: Theme) => void;
  toggleTheme: () => void;
  /** 0 (solid) to 100 (full Liquid Glass). Writes --glass (0..1) on <html>. */
  glass: number;
  setGlass: (n: number) => void;
}

const Ctx = createContext<AppearanceValue | null>(null);

export function AppearanceProvider({ children }: { children: ReactNode }) {
  const [theme, setThemeState] = useState<Theme>(() => storedTheme() ?? systemTheme());
  const [glass, setGlassState] = useState<number>(() => storedGlass());

  useEffect(() => {
    document.documentElement.dataset.theme = theme;
  }, [theme]);
  useEffect(() => {
    document.documentElement.style.setProperty('--glass', String(glass / 100));
  }, [glass]);

  // Follow the system until the developer picks a theme with the toggle.
  useEffect(() => {
    const mq = window.matchMedia('(prefers-color-scheme: light)');
    const on = () => {
      if (!storedTheme()) setThemeState(mq.matches ? 'light' : 'dark');
    };
    mq.addEventListener('change', on);
    return () => mq.removeEventListener('change', on);
  }, []);

  const setTheme = useCallback((t: Theme) => {
    localStorage.setItem(THEME_KEY, t);
    setThemeState(t);
  }, []);
  const setGlass = useCallback((n: number) => {
    const v = Math.min(100, Math.max(0, Math.round(n)));
    localStorage.setItem(GLASS_KEY, String(v));
    setGlassState(v);
  }, []);

  const value = useMemo<AppearanceValue>(
    () => ({ theme, setTheme, toggleTheme: () => setTheme(theme === 'dark' ? 'light' : 'dark'), glass, setGlass }),
    [theme, glass, setTheme, setGlass],
  );
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useAppearance() {
  const v = useContext(Ctx);
  if (!v) throw new Error('useAppearance must be used inside <AppearanceProvider>');
  return v;
}
