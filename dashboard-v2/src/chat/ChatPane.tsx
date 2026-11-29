import { useCallback, useEffect, useRef, useState } from 'react';
import { Crosshair, FileText, X } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Composer, type ComposerHandle } from './Composer';
import { PendingList } from './Approvals';
import { ContextBanner, ContextRing } from './Context';
import { CrewDock } from './CrewDock';
import { KnowledgeDialog, RewindDialog, TodoStrip } from './Extras';
import { ProfileStrip } from './Profile';
import { Note, Transcript } from './Transcript';
import {
  ackAsked, alertChat, configureChat, dismissAlert, hideChat, interruptChat, sendMessage, stopChat,
  type Any, type ChatRec, type ChatState,
} from './store';
import { dotState, mainPending, modelLabel } from './model';

export const dotColour: Record<string, string> = { run: 'var(--blue)', wait: 'var(--amber)', idle: 'var(--green)', err: 'var(--red)', off: 'var(--grey)' };

export function ChatPane({ id, rec, state }: { id: string; rec: ChatRec; state: ChatState }) {
  const { t } = rec;
  const root = state.workspaceRoot;
  const composer = useRef<ComposerHandle>(null);
  const [openHelper, setOpenHelper] = useState<string | null>(null);
  const [rewind, setRewind] = useState<string | null>(null);
  const [panelId, setPanelId] = useState<string | null>(null);
  const [locateNote, setLocateNote] = useState(false);
  const closeRewind = useCallback(() => setRewind(null), []);

  // The first time a helper asks, its panel opens by itself (D11).
  useEffect(() => {
    const asking: string[] | undefined = t.__asking;
    if (asking?.length) { if (!openHelper) setOpenHelper(asking[0]); ackAsked(id, asking); }
  }, [t.__asking, id, openHelper]);

  // Another chat's helper makes no sense here.
  useEffect(() => { setOpenHelper(null); setRewind(null); }, [id]);
  useEffect(() => { composer.current?.focus(); }, [id]);

  const running = t.state === 'running' || t.state === 'waiting';
  const stopped = t.state === 'stopped';
  const dot = dotState(t);

  const locate = () => {
    const ask = { sessionIds: t.sessionIds, found: false };
    window.dispatchEvent(new CustomEvent('office-follow-agent', { detail: ask }));
    if (!ask.found) { setLocateNote(true); setTimeout(() => setLocateNote(false), 4000); }
  };

  return (
    <div className="flex min-h-0 flex-1 flex-col" data-chat-pane={id}>
      <header className="flex shrink-0 items-center gap-2 border-b border-line px-4 py-2">
        <span className="status-dot" style={{ ['--c' as string]: dotColour[dot] }} />
        <h2 className="min-w-0 truncate text-sm font-semibold">{rec.title || 'New chat'}</h2>
        <ContextRing t={t} />
        {t.permissionMode === 'plan' ? <Badge variant="violet" title="Plan mode: nothing changes until you approve the plan">Plan</Badge> : null}
        {t.model ? <span className="font-mono text-xs text-faint" title={t.model}>{[modelLabel(t.model), t.effort].filter(Boolean).join(' · ')}</span> : null}
        <span className="flex-1" />
        {t.panels?.length ? (
          <span className="flex items-center gap-1">
            {t.panels.slice(-3).map((p: Any) => (
              <button key={p.id} type="button" title={`Open panel: ${p.title}`} onClick={() => setPanelId(p.id)} className="pill max-w-[160px]"><FileText className="size-3" /><span className="truncate">{p.title}</span></button>
            ))}
          </span>
        ) : null}
        <Button variant="ghost" size="icon" aria-label="Show this chat's Brommie in the Office" title="Follow its Brommie" onClick={locate}><Crosshair /></Button>
        {!stopped ? <Button variant="outline" size="sm" title="End this chat. Hiding it does not." onClick={() => void stopChat(id)}>Stop</Button> : null}
        <Button variant="ghost" size="icon" aria-label="Close. The chat keeps running." title="Close. The chat keeps running." onClick={() => hideChat(id)}><X /></Button>
      </header>
      <ProfileStrip t={t} profiles={state.profiles} />
      <ContextBanner t={t} />
      <div className="sr-only" role="status">{dot === 'wait' ? 'Waiting for you' : ''}</div>
      {locateNote ? <Note text="No Brommie for this chat yet. It appears once the chat runs a turn." className="mx-4" /> : null}
      {rec.alert ? (
        <div className="mx-4 my-1 flex items-center gap-2 rounded-md bg-fill px-3 py-1.5 text-xs text-red" role="alert">
          <span className="flex-1">{rec.alert}</span>
          <button type="button" aria-label="Dismiss" onClick={() => dismissAlert(id)}><X className="size-3" /></button>
        </div>
      ) : null}
      <div className="flex min-h-0 flex-1">
        <div className="flex min-h-0 min-w-0 flex-1 flex-col">
          <Transcript
            t={t}
            history={rec.history}
            earlierWarning={rec.earlierWarning}
            root={root}
            onRewind={setRewind}
            onOpenHelper={setOpenHelper}
          />
          <PendingList chatId={id} pending={mainPending(t)} t={t} root={root} />
          <TodoStrip t={t} />
          <Composer
            ref={composer}
            skills={state.skills}
            reported={t.commands}
            running={running}
            stopped={stopped}
            settings={{ model: t.model, effort: t.effort, permissionMode: t.permissionMode || 'default' }}
            onSettings={(change) => void configureChat(id, change)}
            onSend={(text, images) => void sendMessage(id, text, images)}
            onInterrupt={() => void interruptChat(id)}
            onError={(m) => alertChat(id, m)}
          />
        </div>
        <CrewDock chatId={id} t={t} root={root} openId={openHelper} onOpen={setOpenHelper} />
      </div>
      <RewindDialog chatId={id} t={t} uuid={rewind} onClose={closeRewind} onText={(text) => composer.current?.setText(text)} />
      <KnowledgeDialog panelId={panelId} inline={t.panels?.find((p: Any) => p.id === panelId)} onClose={() => setPanelId(null)} />
    </div>
  );
}
