import { lazy } from 'react';
import { Route, Routes } from 'react-router-dom';
import { AppShell } from './AppShell';

// One lazily imported default export per lane. Lanes replace the file contents and keep path + default export.
const Home = lazy(() => import('@/home'));
const Tickets = lazy(() => import('@/tickets'));
const Wiki = lazy(() => import('@/wiki'));
const Todos = lazy(() => import('@/todos'));
const Prs = lazy(() => import('@/prs'));
const Security = lazy(() => import('@/security'));
const Galaxy = lazy(() => import('@/galaxy'));
const Office = lazy(() => import('@/office'));
const Chat = lazy(() => import('@/chat'));

export function AppRoutes() {
  return (
    <Routes>
      <Route element={<AppShell />}>
        <Route index element={<Home />} />
        <Route path="tickets" element={<Tickets />} />
        <Route path="tickets/:id" element={<Tickets />} />
        <Route path="wiki" element={<Wiki />} />
        <Route path="todos" element={<Todos />} />
        <Route path="prs" element={<Prs />} />
        <Route path="security" element={<Security />} />
        <Route path="galaxy" element={<Galaxy />} />
        <Route path="office" element={<Office />} />
        <Route path="chat" element={<Chat />} />
        <Route path="*" element={<Home />} />
      </Route>
    </Routes>
  );
}
