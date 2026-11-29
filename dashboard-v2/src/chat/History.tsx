import { useEffect, useRef, useState } from 'react';
import { Search } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import { api, routes } from '@/lib/api';
import { Note } from './Transcript';
import { KnowledgeDialog } from './Extras';
import { resume, type Any } from './store';
import { groupHistory, promptsLine, usageLine } from './model';

const when = (ms: number) => {
  if (!ms) return '';
  const d = new Date(ms);
  const today = new Date(); today.setHours(0, 0, 0, 0);
  if (ms >= today.getTime()) return d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  if (ms >= today.getTime() - 6 * 864e5) return d.toLocaleDateString([], { weekday: 'short' });
  return d.toLocaleDateString([], { day: 'numeric', month: 'short' });
};

const escapeRe = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

function Snippet({ s, query }: { s: Any; query: string }) {
  const text: string = s.firstPrompt && s.firstPrompt !== s.title ? s.firstPrompt : s.gitBranch ? `branch ${s.gitBranch}` : '';
  if (!text) return null;
  const word = query.split(/\s+/)[0];
  if (!word) return <span className="block truncate text-faint">{text.slice(0, 160)}</span>;
  const at = Math.max(0, text.toLowerCase().indexOf(word.toLowerCase()));
  const from = Math.max(0, at - 30);
  const clip = (from ? '…' : '') + text.slice(from, from + 160);
  // React escapes the text; the highlight is built from split parts, never from HTML.
  const parts = clip.split(new RegExp(`(${escapeRe(word)})`, 'ig'));
  return <span className="block truncate text-faint">{parts.map((p, i) => (i % 2 ? <mark key={i} className="rounded bg-fill-strong px-0.5 text-fg">{p}</mark> : p))}</span>;
}

export function HistoryRow({ s, query = '' }: { s: Any; query?: string }) {
  const cost = usageLine(s.usage);
  return (
    <button
      type="button"
      disabled={Boolean(s.liveElsewhere)}
      title={s.liveElsewhere ? 'This session is live in another window. Close it there first.' : 'Open'}
      onClick={() => void resume(s)}
      className="mb-1 block w-full rounded-md bg-panel-2 px-3 py-1.5 text-left text-xs hover:bg-fill disabled:opacity-60"
    >
      <span className="flex items-center gap-2">
        <b className="min-w-0 flex-1 truncate">{s.title || s.sessionId}</b>
        {s.openChatId ? <Badge variant="green">open</Badge> : s.liveElsewhere ? <Badge variant="amber">live in another window</Badge> : <span className="text-faint">{when(s.lastModified)}</span>}
      </span>
      <Snippet s={s} query={query} />
      {cost ? <span className="block text-faint" title="Cost and tokens recorded for this session (D14)">{cost}</span> : null}
    </button>
  );
}

export function History({ promptsToday }: { promptsToday?: Any }) {
  const [q, setQ] = useState('');
  const [sessions, setSessions] = useState<Any[] | null>(null);
  const [error, setError] = useState('');
  const [prompts, setPrompts] = useState('');
  const [panels, setPanels] = useState<Any[]>([]);
  const [panelId, setPanelId] = useState<string | null>(null);
  const seq = useRef(0);

  useEffect(() => {
    const mine = ++seq.current;
    const id = setTimeout(async () => {
      try {
        const d = await api.get<Any>(`${routes.chats}/history`, { query: { limit: 60, q: q.trim() } });
        if (mine !== seq.current) return;
        setSessions(d.sessions || []); setError('');
        setPrompts(promptsLine(d.promptsToday || promptsToday));
        api.get<Any>(`${routes.chats}/panels`).then((p) => { if (mine === seq.current) setPanels(p.panels || []); }).catch(() => {});
      } catch (e) {
        if (mine === seq.current) setError((e as Error).message);
      }
    }, q ? 250 : 0);
    return () => clearTimeout(id);
  }, [q, promptsToday]);

  const groups = sessions ? groupHistory(sessions) : [];
  return (
    <div className="flex min-h-0 flex-1 flex-col px-4 py-3">
      <label className="flex items-center gap-2 rounded-lg border border-line bg-fill px-3">
        <Search className="size-4 text-faint" aria-hidden="true" />
        <Input type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search past chats" aria-label="Search past chats" className="border-0 bg-transparent px-0 focus-visible:ring-0" />
      </label>
      {prompts ? <div role="status" className="mt-2 text-xs text-faint">{prompts}</div> : null}
      <div className="mt-2 min-h-0 flex-1 overflow-auto">
        {panels.length ? (
          <div className="mb-3">
            <div className="mb-1 text-[10px] font-semibold uppercase tracking-wide text-faint">Saved panels</div>
            {panels.slice(0, 12).map((p) => (
              <button key={p.id} type="button" title="Reopen this panel" onClick={() => setPanelId(p.id)} className="mb-1 flex w-full items-center gap-2 rounded-md bg-panel-2 px-3 py-1.5 text-left text-xs hover:bg-fill">
                <b className="min-w-0 flex-1 truncate">{p.title}</b><Badge variant="outline">{p.kind}</Badge><span className="text-faint">{when(p.createdAt)}</span>
              </button>
            ))}
          </div>
        ) : null}
        {sessions === null && !error ? <Note text="Loading…" /> : null}
        {error ? <Note tone="error" text={error} /> : null}
        {sessions && !groups.length ? <Note text="No chats match." /> : null}
        {groups.map((g: Any) => (
          <div key={g.label} className="mb-2">
            <div className="mb-1 text-[10px] font-semibold uppercase tracking-wide text-faint">{g.label}</div>
            {g.rows.map((s: Any) => <HistoryRow key={s.sessionId} s={s} query={q.trim()} />)}
          </div>
        ))}
      </div>
      <KnowledgeDialog panelId={panelId} onClose={() => setPanelId(null)} />
    </div>
  );
}
