import { useEffect, useRef, useState } from 'react';
import { Check, ChevronRight, Circle, Play } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { api, routes } from '@/lib/api';
import { cn } from '@/lib/utils';
import { Markdown } from './Markdown';
import { rewindChat, rewindPreview, type Any, type T } from './store';
import { rewindPlan, todoList, todoSummary } from './model';

const plural = (n: number, one: string, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;

/** The task list for the current work: a one-line summary that opens into the full list. */
export function TodoStrip({ t }: { t: T }) {
  const list = todoList(t);
  const s = todoSummary(list);
  if (!s) return null;
  return (
    <details className="shrink-0 border-t border-line px-4 py-1.5 text-xs">
      <summary className="flex cursor-pointer items-center gap-2">
        <ChevronRight className="size-3 text-faint" />
        <b>Tasks {s.done}/{s.total}</b>
        <span className={cn('truncate', !s.now && 'text-faint')}>{s.now || (s.done === s.total ? 'All done' : 'Waiting to start')}</span>
      </summary>
      <ol className="mt-1 space-y-0.5">
        {list.map((x: Any) => (
          <li key={x.id} className={cn('flex items-center gap-2', x.status === 'completed' && 'text-faint line-through')}>
            {x.status === 'completed' ? <Check className="size-3 text-green" /> : x.status === 'in_progress' ? <Play className="size-3 text-accent-text" /> : <Circle className="size-3 text-faint" />}
            <span>{x.content}</span><span className="sr-only"> ({String(x.status).replace('_', ' ')})</span>
          </li>
        ))}
      </ol>
    </details>
  );
}

/** Rewind dialog: nothing on disk changes until the button is pressed, and the button says whether files are restored. */
export function RewindDialog({
  chatId, t, uuid, onClose, onText,
}: {
  chatId: string; t: T; uuid: string | null; onClose: () => void; onText: (text: string) => void;
}) {
  const plan = uuid ? rewindPlan(t, uuid) : null;
  const [files, setFiles] = useState(false);
  const [preview, setPreview] = useState<Any>(null);
  const [previewErr, setPreviewErr] = useState('');
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const seq = useRef(0);

  useEffect(() => {
    setFiles(false); setPreview(null); setPreviewErr(''); setErr(''); setBusy(false);
    if (!uuid) return;
    const mine = ++seq.current;
    rewindPreview(chatId, uuid)
      .then((r) => { if (mine === seq.current) setPreview(r.preview); })
      .catch((e) => { if (mine === seq.current) setPreviewErr((e as Error).message); });
  }, [chatId, uuid]);

  // A new turn closes an open dialog.
  useEffect(() => { if (uuid && t.state !== 'idle') onClose(); }, [uuid, t.state, onClose]);

  const parts = plan
    ? [`${plural(plan.messages, 'message')} of yours`, plural(plan.replies, 'reply', 'replies'), plural(plan.tools, 'tool call')].filter((s) => !s.startsWith('0 '))
    : [];
  const canFiles = Boolean(preview?.canRewind && preview.files.length);
  const note = previewErr ? `Not available: ${previewErr}`
    : !preview ? 'Checking which files changed…'
    : !preview.canRewind ? `Not available: ${preview.error || 'this chat has no file history for that message'}. A chat opened from History keeps file history only from when it was opened here.`
    : !preview.files.length ? 'No file was changed by Write or Edit since then.'
    : `Also puts back the ${plural(preview.files.length, 'file')} that Write and Edit changed since then (+${preview.insertions} −${preview.deletions} lines):`;

  const go = async () => {
    if (!uuid || !plan) return;
    setBusy(true); setErr('');
    try {
      const res = await rewindChat(chatId, uuid, files);
      onClose();
      onText(res.text || plan.text);
    } catch (e) { setErr((e as Error).message); setBusy(false); }
  };

  return (
    <Dialog open={Boolean(uuid && plan)} onOpenChange={(o) => { if (!o) onClose(); }}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle>Rewind to this message?</DialogTitle>
          <DialogDescription>
            {parts.length ? `This removes ${parts.join(', ')}. ` : ''}Your message comes back into the box so you can change it.{plan?.images ? ' Pasted images are not put back.' : ''}
          </DialogDescription>
        </DialogHeader>
        <label className="flex items-start gap-2 text-sm">
          <input type="radio" name="rw" checked={!files} onChange={() => setFiles(false)} className="mt-1" />
          <span><b>Conversation only</b><small className="block text-faint">The agent forgets what came after. Files on disk stay as they are now.</small></span>
        </label>
        <label className={cn('flex items-start gap-2 text-sm', !canFiles && 'opacity-60')}>
          <input type="radio" name="rw" checked={files} disabled={!canFiles} onChange={() => setFiles(true)} className="mt-1" />
          <span>
            <b>Conversation and files</b><small className="block text-faint">{note}</small>
            {canFiles ? (
              <ul className="mt-1 max-h-32 overflow-auto font-mono text-xs text-muted">
                {preview.files.slice(0, 20).map((f: string) => <li key={f}>{f}</li>)}
                {preview.files.length > 20 ? <li className="text-faint">and {preview.files.length - 20} more</li> : null}
              </ul>
            ) : null}
          </span>
        </label>
        <div className="rounded-md bg-fill px-2.5 py-1.5 text-xs text-amber">Shell commands are not undone: anything Bash changed, and edits made by subagents, stay as they are.</div>
        {err ? <div role="alert" className="text-xs text-red">{err}</div> : null}
        <div className="flex justify-end gap-2">
          <Button variant="secondary" size="sm" onClick={onClose}>Cancel</Button>
          <Button size="sm" disabled={busy} onClick={go}>{files ? `Rewind and restore ${plural(preview?.files?.length || 0, 'file')}` : 'Rewind the conversation'}</Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}

/** A knowledge panel an agent's `show_panel` tool saved: Markdown, a Mermaid diagram (as text) or code. */
export function KnowledgeDialog({ panelId, inline, onClose }: { panelId: string | null; inline?: Any; onClose: () => void }) {
  const [panel, setPanel] = useState<Any>(inline || null);
  const [err, setErr] = useState('');
  useEffect(() => {
    setErr('');
    if (!panelId) { setPanel(null); return; }
    if (inline && inline.content != null) { setPanel(inline); return; }
    let live = true;
    api.get<Any>(`${routes.chats}/panels/${encodeURIComponent(panelId)}`).then((d) => { if (live) setPanel(d.panel); }).catch((e) => { if (live) setErr((e as Error).message); });
    return () => { live = false; };
  }, [panelId, inline]);
  return (
    <Dialog open={Boolean(panelId)} onOpenChange={(o) => { if (!o) onClose(); }}>
      <DialogContent className="flex max-h-[80vh] max-w-3xl flex-col">
        <DialogHeader>
          <DialogTitle>{panel?.title || 'Panel'}</DialogTitle>
          <DialogDescription>{panel ? (panel.kind === 'code' && panel.language ? `code · ${panel.language}` : panel.kind) : err || 'Loading…'}</DialogDescription>
        </DialogHeader>
        <div className="min-h-0 flex-1 overflow-auto">
          {panel?.kind === 'markdown' ? <Markdown text={panel.content} /> : null}
          {panel && panel.kind !== 'markdown' ? (
            <>
              {panel.kind === 'mermaid' ? <div className="mb-1 text-xs text-faint">Diagram source (the Mermaid renderer is served by the production dashboard only).</div> : null}
              <pre className="overflow-auto rounded-md bg-fill px-3 py-2 font-mono text-xs">{panel.content}</pre>
            </>
          ) : null}
        </div>
        {panel ? <div className="flex justify-end"><Button size="sm" variant="secondary" onClick={() => { try { void navigator.clipboard.writeText(panel.content); } catch { /* no clipboard */ } }}>Copy source</Button></div> : null}
      </DialogContent>
    </Dialog>
  );
}
