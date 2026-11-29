import { forwardRef, useEffect, useImperativeHandle, useRef, useState, type KeyboardEvent } from 'react';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import { cn } from '@/lib/utils';
import { Markdown } from './Markdown';
import { Diff } from './Transcript';
import { answerRequest, type Any, type T } from './store';
import { approvalKey, countdown, crewList, planText, requestOwner, requestRisk, toolDiff } from './model';

const Kbd = ({ k }: { k: string }) => <kbd className="ml-1 rounded bg-fill-strong px-1 font-mono text-[10px] opacity-80">{k}</kbd>;

/** "denies in 14:32", ticking once a second. */
function Timer({ expiresAt }: { expiresAt?: string }) {
  const [, tick] = useState(0);
  useEffect(() => {
    if (!expiresAt) return;
    const id = setInterval(() => tick((n) => n + 1), 1000);
    return () => clearInterval(id);
  }, [expiresAt]);
  return expiresAt ? <span className="ml-auto text-[11px] text-faint">denies in {countdown(expiresAt)}</span> : null;
}

const Shell = forwardRef<HTMLDivElement, { p: Any; label: string; tier?: string; onKeyDown?: (e: KeyboardEvent) => void; children: React.ReactNode }>(
  function Shell({ p, label, tier, onKeyDown, children }, ref) {
    return (
      <div
        ref={ref}
        tabIndex={-1}
        role="group"
        data-request={p.requestId}
        aria-label={label}
        onKeyDown={onKeyDown}
        className={cn('chat-ask my-1.5 rounded-lg bg-panel-2 px-3 py-2.5 text-xs outline-none ring-1 ring-line-strong focus:ring-2 focus:ring-accent', tier === 'outside' || tier === 'guard' ? 'ring-amber' : '')}
      >
        {children}
      </div>
    );
  },
);

function Plan({ chatId, p }: { chatId: string; p: Any }) {
  const [noting, setNoting] = useState(false);
  const [note, setNote] = useState('');
  const noteRef = useRef<HTMLInputElement>(null);
  const cardRef = useRef<HTMLDivElement>(null);
  const send = (body: Any) => answerRequest(chatId, p.requestId, body);
  const keep = () => send({ decision: 'deny', message: note.trim() || 'Keep planning. The developer did not approve this plan yet.' });
  const text = planText(p.input);
  useEffect(() => { if (noting) noteRef.current?.focus(); }, [noting]);
  return (
    <Shell
      ref={cardRef} p={p} label="The agent has a plan for you to approve"
      onKeyDown={(ev) => {
        const target = ev.target as HTMLElement;
        if (ev.altKey || ev.ctrlKey || ev.metaKey || target.closest('input, textarea')) return;
        const d = approvalKey(ev.key, 'panel');
        if (d === 'allow') { ev.preventDefault(); send({ decision: 'allow' }); } else if (d === 'deny') { ev.preventDefault(); setNoting(true); }
      }}
    >
      <div className="mb-1.5 flex items-center gap-2 font-semibold"><Badge variant="violet">Plan</Badge><span>Approve this plan?</span><Timer expiresAt={p.expiresAt} /></div>
      <div className="max-h-72 overflow-auto rounded-md bg-fill px-3 py-1"><Markdown text={text || 'The plan is in the chat above.'} /></div>
      <div className="mt-2 flex gap-2">
        <Button size="sm" onClick={() => send({ decision: 'allow' })}>Approve plan<Kbd k="1" /></Button>
        <Button size="sm" variant="secondary" onClick={() => setNoting(true)}>Keep planning…<Kbd k="3" /></Button>
      </div>
      {noting ? (
        <div className="mt-2 flex gap-2">
          <Input ref={noteRef} value={note} maxLength={500} placeholder="What should change in the plan?" aria-label="What should change in the plan" onChange={(e) => setNote(e.target.value)}
            onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); keep(); } if (e.key === 'Escape') { e.preventDefault(); setNoting(false); cardRef.current?.focus(); } }} />
          <Button size="sm" variant="secondary" onClick={keep}>Send<Kbd k="Enter" /></Button>
        </div>
      ) : null}
      <div className="mt-1.5 text-faint">Approving switches the chat back to Ask mode, so each edit still asks you.</div>
    </Shell>
  );
}

function Approval({ chatId, p, t, root }: { chatId: string; p: Any; t: T; root: string }) {
  const [denying, setDenying] = useState(false);
  const [reason, setReason] = useState('');
  const reasonRef = useRef<HTMLInputElement>(null);
  const cardRef = useRef<HTMLDivElement>(null);
  useEffect(() => { if (denying) reasonRef.current?.focus(); }, [denying]);
  if (p.toolName === 'ExitPlanMode') return <Plan chatId={chatId} p={p} />;
  const r = p.risk || requestRisk(p.toolName, p.input, { root, blockedPath: p.blockedPath, decisionReason: p.decisionReason });
  const send = (body: Any) => answerRequest(chatId, p.requestId, body);
  const rows = toolDiff(p.toolName, p.input || {});
  const owner = requestOwner(t, p);
  const k = owner ? crewList(t).find((x: Any) => x.id === owner) : null;
  const label = `Approval request: ${r.act}: ${r.target}${k ? `, asked by the ${k.label} subagent` : ''}`;
  const deny = () => send({ decision: 'deny', message: reason.trim() });
  return (
    <Shell
      ref={cardRef} p={p} label={label} tier={r.tier}
      onKeyDown={(ev) => {
        const target = ev.target as HTMLElement;
        if (ev.altKey || ev.ctrlKey || ev.metaKey || target.closest('input, textarea')) return;
        const d = approvalKey(ev.key, 'panel');
        if (!d || (d === 'allow-session' && !r.canSession)) return;
        ev.preventDefault();
        if (d === 'deny') setDenying(true); else send({ decision: d });
      }}
    >
      <div className="mb-1 flex items-center gap-2 font-semibold">
        {r.tag ? <Badge variant={r.tier === 'shell' ? 'blue' : 'amber'}>{r.tag}</Badge> : null}
        <span>{r.act}</span>
        <Timer expiresAt={p.expiresAt} />
      </div>
      {r.target ? <pre className="max-h-48 overflow-auto whitespace-pre-wrap break-all rounded-md bg-fill px-2.5 py-1.5 font-mono">{r.target}</pre> : null}
      {rows && rows.length ? <div className="mt-1.5"><Diff rows={rows} /></div> : r.delta ? <div className="mt-1 text-faint">{r.delta.text}</div> : null}
      {r.why ? <div className="mt-1 text-muted">{r.why}</div> : null}
      {k ? <div className="mt-1 text-faint">{`Asked by the ${k.label} subagent${k.task ? ` (${k.task})` : ''}.`}</div> : null}
      <div className="mt-2 flex flex-wrap gap-2">
        <Button size="sm" onClick={() => send({ decision: 'allow' })}>Allow once<Kbd k="1" /></Button>
        {r.canSession ? <Button size="sm" variant="secondary" title="Stop asking about matching requests until this chat ends" onClick={() => send({ decision: 'allow-session' })}>Allow for this chat<Kbd k="2" /></Button> : null}
        <Button size="sm" variant="outline" onClick={() => setDenying(true)}>Deny…<Kbd k="3" /></Button>
      </div>
      {denying ? (
        <div className="mt-2 flex gap-2">
          <Input ref={reasonRef} value={reason} maxLength={500} placeholder="Tell the agent what to do instead (optional)" aria-label="Reason for denying" onChange={(e) => setReason(e.target.value)}
            onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); deny(); } if (e.key === 'Escape') { e.preventDefault(); setDenying(false); cardRef.current?.focus(); } }} />
          <Button size="sm" variant="destructive" onClick={deny}>Deny<Kbd k="Enter" /></Button>
        </div>
      ) : null}
      {r.canSession ? <div className="mt-1.5 text-faint">“Allow for this chat” stops asking about matching requests until this chat ends.</div> : null}
    </Shell>
  );
}

function Question({ chatId, p }: { chatId: string; p: Any }) {
  const qs: Any[] = Array.isArray(p.input?.questions) ? p.input.questions : [];
  const [picked, setPicked] = useState<Record<string, string | string[]>>({});
  const [other, setOther] = useState<Record<string, string>>({});
  const complete = qs.every((q) => { const v = picked[q.question]; return Array.isArray(v) ? v.length : v; });
  const send = () => { if (complete) void answerRequest(chatId, p.requestId, { decision: 'allow', answers: picked }); };
  const choose = (q: Any, label: string) => {
    setOther((o) => ({ ...o, [q.question]: '' }));
    setPicked((cur) => {
      if (!q.multiSelect) return { ...cur, [q.question]: label };
      const arr = Array.isArray(cur[q.question]) ? (cur[q.question] as string[]) : [];
      return { ...cur, [q.question]: arr.includes(label) ? arr.filter((x) => x !== label) : [...arr, label] };
    });
  };
  const typed = (q: Any, text: string) => {
    setOther((o) => ({ ...o, [q.question]: text }));
    setPicked((cur) => {
      const next = { ...cur };
      if (text.trim()) next[q.question] = q.multiSelect ? [text.trim()] : text.trim(); else delete next[q.question];
      return next;
    });
  };
  const isOn = (q: Any, label: string) => { const v = picked[q.question]; return Array.isArray(v) ? v.includes(label) : v === label; };
  return (
    <Shell
      p={p} label="The agent is asking"
      onKeyDown={(ev) => {
        const target = ev.target as HTMLElement;
        if (ev.altKey || ev.ctrlKey || ev.metaKey || target.closest('input, textarea')) return;
        if (ev.key === 'Enter' && !target.closest('button')) { ev.preventDefault(); send(); return; }
        if (ev.key === 'Escape') { ev.preventDefault(); void answerRequest(chatId, p.requestId, { decision: 'deny' }); return; }
        if (qs.length === 1 && /^[1-9]$/.test(ev.key)) { const o = qs[0].options?.[Number(ev.key) - 1]; if (o) { ev.preventDefault(); choose(qs[0], o.label); } }
      }}
    >
      <div className="mb-1.5 flex items-center font-semibold">{qs.length > 1 ? `The agent has ${qs.length} questions` : 'The agent is asking'}<Timer expiresAt={p.expiresAt} /></div>
      {qs.map((q) => (
        <div key={q.question} className="mb-2">
          <div className="mb-1 text-[13px]">{q.question}</div>
          <div role={q.multiSelect ? 'group' : 'radiogroup'} aria-label={q.question} className="flex flex-col gap-1">
            {(q.options || []).map((o: Any, n: number) => (
              <button
                key={o.label}
                type="button"
                role={q.multiSelect ? 'checkbox' : 'radio'}
                aria-checked={isOn(q, o.label)}
                onClick={() => choose(q, o.label)}
                className={cn('flex items-start gap-2 rounded-md px-2.5 py-1.5 text-left', isOn(q, o.label) ? 'bg-accent text-accent-ink' : 'bg-fill hover:bg-fill-strong')}
              >
                {qs.length === 1 && n < 9 ? <Kbd k={String(n + 1)} /> : null}
                <span><span className="font-medium">{o.label}</span>{o.description ? <small className="block opacity-75">{o.description}</small> : null}</span>
              </button>
            ))}
          </div>
          <Input className="mt-1" value={other[q.question] || ''} maxLength={500} placeholder="Other: your own answer" aria-label={`Other answer to: ${q.question}`}
            onChange={(e) => typed(q, e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); send(); } }} />
        </div>
      ))}
      <div className="flex gap-2">
        <Button size="sm" disabled={!complete} onClick={send}>Send<Kbd k="Enter" /></Button>
        <Button size="sm" variant="secondary" onClick={() => answerRequest(chatId, p.requestId, { decision: 'deny' })}>Decline<Kbd k="Esc" /></Button>
      </div>
    </Shell>
  );
}

export interface PendingHandle { focusFirst: () => boolean }

/** One card per parked request, oldest first. Alt+A (handled by the page) focuses the first card. */
export const PendingList = forwardRef<PendingHandle, { chatId: string; pending: Any[]; t: T; root: string }>(function PendingList({ chatId, pending, t, root }, ref) {
  const box = useRef<HTMLDivElement>(null);
  useImperativeHandle(ref, () => ({
    focusFirst: () => {
      const el = box.current?.querySelector<HTMLElement>('.chat-ask');
      el?.scrollIntoView?.({ block: 'nearest' });
      el?.focus();
      return Boolean(el);
    },
  }));
  if (!pending.length) return null;
  const sorted = pending.slice().sort((a, b) => String(a.expiresAt || '').localeCompare(String(b.expiresAt || '')));
  return (
    <div ref={box} className="max-h-[45%] shrink-0 overflow-auto px-4">
      {sorted.map((p) => (p.type === 'question' ? <Question key={p.requestId} chatId={chatId} p={p} /> : <Approval key={p.requestId} chatId={chatId} p={p} t={t} root={root} />))}
    </div>
  );
});
