import React from 'react';
import ReactDOM from 'react-dom/client';
import { HashRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { AppearanceProvider } from '@/lib/appearance';
import { ShellStateProvider } from '@/app/shell-state';
import { AppRoutes } from '@/app/routes';
import './index.css';

const queryClient = new QueryClient({ defaultOptions: { queries: { refetchOnWindowFocus: false, retry: 1 } } });

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <QueryClientProvider client={queryClient}>
      <AppearanceProvider>
        <ShellStateProvider>
          <HashRouter>
            <AppRoutes />
          </HashRouter>
        </ShellStateProvider>
      </AppearanceProvider>
    </QueryClientProvider>
  </React.StrictMode>,
);
