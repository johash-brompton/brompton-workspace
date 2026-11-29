import { useEffect, useRef, useState } from 'react';
import { Diamond } from 'lucide-react';
import { api, routes } from '@/lib/api';
import { cn } from '@/lib/utils';
import { Composer, type ComposerHandle } from './Composer';
import { Boundary } from './Profile';
import { HistoryRow } from './History';
import { Note } from './Transcript';
import { alertChat, fromProfile, patchPick, startChat, type Any, type ChatRec, type ChatState } from './store';

// Skills with no task profile yet (DASH-3: /refine-story and /teach-me moved into the picker).
const STARTERS = ['bearings', 'wiki-lint'];
const PROFILE_GROUPS = [
  { id: 'chat', label: 'Chat', note: '' },
  { id: 'notes', label: 'Ticket notes', note: 'writes .wiki/ and .scratch/work/' },
  { id: 'workflow', label: 'Workflow', note: 'writes workflow files' },
  { id: 'code', label: 'Code', note: '' },
];
// Shown but not pickable until the ship profile exists (DASH-3 Phase 4).
const PLANNED_PROFILES: Any[] = [{ id: 'implement-ticket', label: 'Implement ticket', command: '/implement-ticket', group: 'code', hint: 'Phase 4', planned: true }];

export function NewChat({ id, rec, state }: { id: string; rec: ChatRec; state: ChatState }) {
  const pick = rec.pick!;
  const { profiles, tickets, skills, status } = state;
  const composer = useRef<ComposerHandle>(null);
  const [recent, setRecent] = useState<Any[]>([]);
  const filled = useRef('');
  const listId = `chat-tickets-${id}`;

  useEffect(() => {
    let live = true;
    api.get<Any>(`${routes.chats}/history`, { query: { limit: 4 } }).then((d) => { if (live) setRecent(d.sessions || []); }).catch(() => {});
    return () => { live = false; };
  }, []);

  // The list can arrive after this panel opens: take the profile's settings unless the developer changed them.
  useEffect(() => {
    if (!pick.touched) patchPick(id, fromProfile(pick.profileId));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [profiles]);

  // Picking a task fills the composer with its skill and ticket, unless the developer has typed their own text.
  const fill = (pid: string, ticket: string) => {
    const p = profiles.find((x) => x.id === pid);
    const cur = (pick.text ?? '').trim();
    if (cur && pick.text !== filled.current) return;
    filled.current = p?.command ? `${p.command}${ticket ? ` ${ticket}` : ''} ` : '';
    composer.current?.setText(filled.current);
  };
  const choose = (pid: string) => {
    const p = profiles.find((x) => x.id === pid);
    const ticket = p?.ticket === 'none' ? '' : pick.ticket;
    patchPick(id, { profileId: pid, ticket, ...fromProfile(pid), touched: false });
    fill(pid, ticket);
  };

  const all = [...profiles, ...PLANNED_PROFILES];
  const err = status.blocker || rec.error || rec.alert;

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <div className="min-h-0 flex-1 overflow-auto px-5 py-4">
        <div className="mb-4">
          <h2 className="text-lg font-semibold">What are we working on?</h2>
          <p className="mt-1 max-w-prose text-xs text-muted">
            Chats start on Sonnet 5.5 at medium effort in Auto mode: routine calls run, the hooks still refuse what they refuse, and anything they flag asks you. A task writes its own notes without asking.
          </p>
        </div>
        <div role="radiogroup" aria-label="Chat profile" className="space-y-1">
          {PROFILE_GROUPS.map((g) => {
            const members = all.filter((p) => (p.group || 'chat') === g.id);
            if (!members.length) return null;
            return (
              <div key={g.id}>
                <div className="mb-0.5 mt-2 text-[10px] font-semibold uppercase tracking-wide text-faint">{g.label}{g.note ? <small className="ml-2 font-normal normal-case">{g.note}</small> : null}</div>
                {members.map((p) => {
                  const on = pick.profileId === p.id;
                  return (
                    <div key={p.id}>
                      <button
                        type="button"
                        role="radio"
                        aria-checked={on}
                        disabled={p.planned}
                        title={p.planned ? 'Arrives in DASH-3 Phase 4' : p.description || p.label}
                        onClick={() => choose(p.id)}
                        className={cn('flex w-full items-center gap-2 rounded-md px-2.5 py-1.5 text-left text-xs disabled:opacity-50', on ? 'bg-accent text-accent-ink' : 'bg-panel-2 hover:bg-fill')}
                      >
                        <Diamond className={cn('size-3', (p.boundary || p.planned) && 'fill-current')} aria-hidden="true" />
                        <span><b>{p.label}</b>{p.hint ? <small className="ml-2 opacity-75">{p.hint}</small> : null}</span>
                        <span className="ml-auto font-mono opacity-75">{p.command || ''}</span>
                      </button>
                      {on && p.boundary ? (
                        <div className="my-1 rounded-md bg-panel-2 px-3 py-2 text-xs">
                          {p.description ? <div className="mb-1 text-muted">{p.description}</div> : null}
                          {p.ticket !== 'none' ? (
                            <div className="mb-1 flex items-center gap-2">
                              <label htmlFor={`${listId}-in`} className="font-semibold">Ticket</label>
                              <input
                                id={`${listId}-in`}
                                list={listId}
                                value={pick.ticket}
                                maxLength={24}
                                autoComplete="off"
                                spellCheck={false}
                                placeholder={tickets[0] || 'BS-1234'}
                                aria-label={`Ticket for ${p.label}`}
                                onChange={(e) => { const v = e.target.value.trim().toUpperCase(); patchPick(id, { ticket: v }); fill(pick.profileId, v); }}
                                className="h-7 w-32 rounded-md border border-line bg-fill px-2 font-mono text-xs outline-none focus:border-accent"
                              />
                              <span className="text-faint">{p.ticket}</span>
                            </div>
                          ) : null}
                          <Boundary b={p.boundary} />
                        </div>
                      ) : null}
                    </div>
                  );
                })}
              </div>
            );
          })}
          <datalist id={listId}>{tickets.map((tk) => <option key={tk} value={tk} />)}</datalist>
        </div>
        <div className="mt-3 flex gap-2">
          {STARTERS.map((name) => (
            <button key={name} type="button" className="pill" onClick={() => { composer.current?.setText(`/${name} `); }}>/{name}</button>
          ))}
        </div>
        {recent.length ? (
          <div className="mt-4">
            <div className="mb-1 text-[10px] font-semibold uppercase tracking-wide text-faint">Resume a recent chat</div>
            {recent.map((s) => <HistoryRow key={s.sessionId} s={s} />)}
          </div>
        ) : null}
      </div>
      {err ? <Note tone="error" text={err} className="mx-4" /> : null}
      <Composer
        ref={composer}
        placeholder="Ask anything, type / for skills, @ for files"
        skills={skills}
        running={false}
        stopped={false}
        value={pick.text}
        onValue={(text) => patchPick(id, { text })}
        settings={pick}
        onSettings={(change) => patchPick(id, { ...change, touched: true })}
        onSend={(text, images) => { void startChat(id, text, images); }}
        onError={(m) => alertChat(id, m)}
      />
    </div>
  );
}
