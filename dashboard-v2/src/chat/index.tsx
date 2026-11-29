import { useEffect, useRef } from 'react';
import { History as HistoryIcon, Plus } from 'lucide-react';
import { Pane } from '@/components/shell';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';
import { ChatPane, dotColour } from './ChatPane';
import { History } from './History';
import { NewChat } from './NewChat';
import {
  HISTORY_ID, boot, getState, newChat, openHistory, reorderChat, selectChat, showChat, useChatState,
  type ChatRec, type ChatState,
} from './store';
import { dotState } from './model';

function ChatList({ state }: { state: ChatState }) {
  const { chats, order, selected, status } = state;
  const live = Object.entries(chats).filter(([id, c]) => !c.draft && id !== HISTORY_ID && c.t.state !== 'stopped').length;
  const drag = useRef<string | null>(null);
  return (
    <Pane className="flex w-[250px] shrink-0 flex-col p-2" aria-label="Chats">
      <div className="flex gap-1.5 pb-2">
        <Button size="sm" className="flex-1" onClick={newChat}><Plus /> New chat</Button>
        <Button size="sm" variant="secondary" title="Past chats in this workspace" onClick={openHistory}><HistoryIcon /> History</Button>
      </div>
      <div className="min-h-0 flex-1 overflow-auto" role="list">
        {order.map((id) => {
          const c: ChatRec = chats[id];
          if (!c || id === HISTORY_ID) return null;
          const dot = c.draft ? 'off' : dotState(c.t);
          const waiting = c.t.pending.length;
          const on = selected === id;
          return (
            <button
              key={id}
              type="button"
              role="listitem"
              draggable
              aria-current={on}
              aria-keyshortcuts="Shift+ArrowUp Shift+ArrowDown"
              title={c.hidden ? `${c.title || 'Chat'}: closed, ${c.t.state === 'stopped' ? 'stopped' : 'still running'}. Click to reopen.` : c.title || 'New chat'}
              onClick={() => (c.hidden ? showChat(id) : selectChat(id))}
              onDragStart={(e) => { drag.current = id; e.dataTransfer.setData('text/chat-id', id); }}
              onDragOver={(e) => e.preventDefault()}
              onDrop={(e) => { e.preventDefault(); const from = drag.current; if (from && from !== id) reorderChat(from, order.indexOf(id)); drag.current = null; }}
              onKeyDown={(e) => {
                if (!e.shiftKey || (e.key !== 'ArrowUp' && e.key !== 'ArrowDown')) return;
                e.preventDefault();
                reorderChat(id, order.indexOf(id) + (e.key === 'ArrowUp' ? -1 : 1));
              }}
              className={cn(
                'mb-1 flex w-full items-center gap-2 rounded-md px-2.5 py-1.5 text-left text-xs',
                on ? 'bg-accent text-accent-ink' : 'bg-panel-2 hover:bg-fill',
                c.hidden && !on && 'opacity-60',
              )}
            >
              <span className="status-dot" style={{ ['--c' as string]: dotColour[dot] }} />
              <span className="min-w-0 flex-1 truncate">{c.title || 'New chat'}</span>
              {waiting ? <span title="Waiting for you" className="rounded-full bg-amber px-1.5 text-[10px] text-black">{waiting}</span> : null}
            </button>
          );
        })}
        {!order.filter((id) => id !== HISTORY_ID).length ? <p className="px-2 py-3 text-xs text-faint">{state.booted ? 'No chats yet. Start one with New chat.' : 'Loading chats…'}</p> : null}
      </div>
      <div className="flex items-center justify-between px-1 pt-2 text-[11px] text-faint">
        <span title="Live chats against the soft limit" className={cn(live > status.softLimit && 'text-amber')}>{live} / {status.softLimit} live</span>
        <span className="flex items-center gap-1"><span className="status-dot" style={{ ['--c' as string]: state.connected ? 'var(--green)' : 'var(--grey)' }} />{state.connected ? 'connected' : 'offline'}</span>
      </div>
    </Pane>
  );
}

/** Alt+A moves focus to the oldest waiting request, then the next on each press (never takes it while you type). */
function useApprovalShortcut() {
  useEffect(() => {
    const onKey = (ev: KeyboardEvent) => {
      if (!ev.altKey || ev.ctrlKey || ev.metaKey || ev.key.toLowerCase() !== 'a') return;
      const { chats, selected } = getState();
      const cards = Array.from(document.querySelectorAll<HTMLElement>('[data-chat-pane] .chat-ask'));
      const at = cards.findIndex((el) => el.contains(document.activeElement));
      if (cards.length && at >= 0 && at < cards.length - 1) { ev.preventDefault(); cards[at + 1].focus(); return; }
      const waiting = Object.entries(chats)
        .filter(([id, c]) => !c.draft && id !== HISTORY_ID && c.t.pending.length)
        .sort((a, b) => String(a[1].t.pending[0]?.expiresAt || '').localeCompare(String(b[1].t.pending[0]?.expiresAt || '')))
        .map(([id]) => id);
      if (!waiting.length) return;
      ev.preventDefault();
      const next = waiting[(waiting.indexOf(selected as string) + 1) % waiting.length];
      if (next === selected && cards.length) { cards[0].focus(); return; }
      showChat(next);
      setTimeout(() => document.querySelector<HTMLElement>('[data-chat-pane] .chat-ask')?.focus(), 80);
    };
    window.addEventListener('keydown', onKey, true);
    return () => window.removeEventListener('keydown', onKey, true);
  }, []);
}

export default function ChatView() {
  const state = useChatState();
  useApprovalShortcut();
  useEffect(() => { void boot(); }, []);

  const rec = state.selected ? state.chats[state.selected] : null;
  const selectedId = state.selected;

  // The Office lights the focused chat's Brommie and helpers (kept for that lane).
  const sessionKey = rec && !rec.draft && selectedId !== HISTORY_ID ? rec.t.sessionIds.join(',') : '';
  useEffect(() => {
    window.dispatchEvent(new CustomEvent('chat-focus', { detail: { chatId: sessionKey ? selectedId : null, sessionIds: sessionKey ? sessionKey.split(',') : [] } }));
    return () => { window.dispatchEvent(new CustomEvent('chat-focus', { detail: { chatId: null, sessionIds: [] } })); };
  }, [selectedId, sessionKey]);

  return (
    <div className="flex min-h-0 flex-1 gap-3">
      <ChatList state={state} />
      <Pane className="flex min-w-0 flex-1 flex-col overflow-hidden" aria-label="Chat">
        {rec && selectedId ? (
          selectedId === HISTORY_ID ? (
            <>
              <div className="flex shrink-0 items-center border-b border-line px-4 py-2"><h2 className="text-sm font-semibold">History</h2></div>
              <History promptsToday={state.status.promptsToday} />
            </>
          ) : rec.draft ? (
            <NewChat key={selectedId} id={selectedId} rec={rec} state={state} />
          ) : (
            <ChatPane key={selectedId} id={selectedId} rec={rec} state={state} />
          )
        ) : (
          <div className="grid flex-1 place-items-center p-6 text-center">
            <div>
              <h2 className="text-lg font-semibold">Agent Chat</h2>
              <p className="mt-1 text-xs text-muted">{state.status.blocker || 'Pick a chat on the left, or start a new one.'}</p>
              <div className="mt-3 flex justify-center gap-2">
                <Button size="sm" onClick={newChat}><Plus /> New chat</Button>
                <Button size="sm" variant="secondary" onClick={openHistory}><HistoryIcon /> History</Button>
              </div>
            </div>
          </div>
        )}
      </Pane>
    </div>
  );
}
