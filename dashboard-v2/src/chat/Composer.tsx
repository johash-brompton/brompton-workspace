import { forwardRef, useCallback, useEffect, useImperativeHandle, useMemo, useRef, useState } from 'react';
import { ArrowUp, Square, X } from 'lucide-react';
import { api, routes } from '@/lib/api';
import { cn } from '@/lib/utils';
import type { Any } from './store';
import {
  mergeCommands, filterCommands, mentionAt, matchFiles, insertMention, pastedImageItems,
  MODEL_CHOICES, EFFORT_CHOICES, MODE_CHOICES, modelLabel,
} from './model';

export interface ComposerHandle { focus: () => void; setText: (text: string) => void }

export interface ComposerSettings { model?: string | null; effort?: string | null; permissionMode?: string | null }

interface Props {
  placeholder?: string;
  /** Slash-menu skills from the server, and the commands the live chat reported in its `init`. */
  skills: { name: string; description?: string }[];
  reported?: string[];
  running: boolean;
  stopped: boolean;
  settings?: ComposerSettings;
  onSettings?: (change: Record<string, string | null>) => void;
  onSend: (text: string, images: { mediaType: string; data: string }[]) => void;
  onInterrupt?: () => void;
  onError: (message: string) => void;
  /** Initial and live text for a draft (kept when the developer switches away). */
  value?: string;
  onValue?: (text: string) => void;
}

const MAX_SIDE = 1568;
const MAX_B64 = 1_000_000;

/** Downscales a pasted image so its longest side is at most 1568 px and re-encodes it to fit the server's limit. */
async function shrinkImage(file: File | null) {
  if (!file) throw new Error('empty clipboard item');
  const bitmap = await createImageBitmap(file);
  const scale = Math.min(1, MAX_SIDE / Math.max(bitmap.width, bitmap.height));
  const canvas = document.createElement('canvas');
  canvas.width = Math.max(1, Math.round(bitmap.width * scale));
  canvas.height = Math.max(1, Math.round(bitmap.height * scale));
  canvas.getContext('2d')!.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  bitmap.close?.();
  const tries: [string, number?][] = [['image/png'], ['image/jpeg', 0.9], ['image/jpeg', 0.75], ['image/jpeg', 0.6], ['image/jpeg', 0.45]];
  for (const [type, quality] of tries) {
    const url = canvas.toDataURL(type, quality);
    const data = url.slice(url.indexOf(',') + 1);
    if (data.length <= MAX_B64) return { mediaType: type, data, url };
  }
  throw new Error('it is too large even after shrinking');
}

// The workspace file list for `@` mentions is loaded once, on the first `@`.
let mentionCache: string[] | null = null;
let mentionLoading = false;

function Select({ label, value, options, onChange, disabled, title }: {
  label: string; value: string; options: { value: string; label: string }[]; onChange: (v: string) => void; disabled?: boolean; title?: string;
}) {
  const list = options.some((o) => o.value === value) ? options : [...options, { value, label: modelLabel(value) || value }];
  return (
    <select
      aria-label={label}
      title={title || label}
      value={value}
      disabled={disabled}
      onChange={(e) => onChange(e.target.value)}
      className="h-7 rounded-md border border-line bg-fill px-1.5 text-xs text-fg outline-none focus:border-accent disabled:opacity-50"
    >
      {list.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
    </select>
  );
}

export const Composer = forwardRef<ComposerHandle, Props>(function Composer(props, ref) {
  const { skills, reported = [], running, stopped, settings, onSettings, onSend, onInterrupt, onError, value, onValue } = props;
  const placeholder = props.placeholder ?? 'Reply, type / for skills, @ for files';
  const ta = useRef<HTMLTextAreaElement>(null);
  const [text, setTextState] = useState(value ?? '');
  const [images, setImages] = useState<{ mediaType: string; data: string; url: string }[]>([]);
  const [caret, setCaret] = useState(0);
  const [active, setActive] = useState(0);
  const [menuOpen, setMenuOpen] = useState(false);
  const [, bump] = useState(0);
  const menuId = useRef(`chat-menu-${Math.random().toString(36).slice(2, 8)}`).current;

  const setText = useCallback((v: string) => { setTextState(v); onValue?.(v); }, [onValue]);
  useImperativeHandle(ref, () => ({
    focus: () => ta.current?.focus(),
    setText: (v: string) => {
      setText(v);
      requestAnimationFrame(() => { const el = ta.current; if (el) { el.focus(); el.setSelectionRange(v.length, v.length); } });
    },
  }), [setText]);

  useEffect(() => {
    const el = ta.current;
    if (!el) return;
    el.style.height = 'auto';
    el.style.height = `${Math.min(180, el.scrollHeight)}px`;
  }, [text]);

  const mention = useMemo(() => mentionAt(text, caret), [text, caret]);
  useEffect(() => {
    if (!mention || mentionCache || mentionLoading) return;
    mentionLoading = true;
    api.get<Any>(`${routes.chats}/files`).then((d) => { mentionCache = d.files || []; }).catch(() => {}).finally(() => { mentionLoading = false; bump((n) => n + 1); });
  }, [mention]);

  const commands = useMemo(() => mergeCommands(skills, reported as Any), [skills, reported]);
  const slash = /^\/([\w:-]*)$/.exec(text);
  const kind: 'mention' | 'slash' = mention ? 'mention' : 'slash';
  const matches: Any[] = useMemo(
    () => (mention ? matchFiles(mentionCache || [], mention.query) : slash ? filterCommands(commands, slash[1]) : []),
    // mentionCache is module state; `bump` re-renders after it loads
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [mention, slash?.[1], commands, mentionCache],
  );
  const open = menuOpen && matches.length > 0;
  const act = Math.min(active, Math.max(0, matches.length - 1));

  const pick = (n: number) => {
    const m = matches[n];
    if (!m) return;
    const el = ta.current;
    if (kind === 'mention' && mention) {
      const next = insertMention(text, el?.selectionStart ?? text.length, mention.start, m);
      setText(next.text);
      requestAnimationFrame(() => { el?.setSelectionRange(next.caret, next.caret); setCaret(next.caret); });
    } else setText(`/${m.name} `);
    el?.focus();
  };

  const submit = () => {
    const body = text.trim();
    if ((!body && !images.length) || stopped) return;
    const sent = images.map(({ mediaType, data }) => ({ mediaType, data }));
    setText('');
    setImages([]);
    onSend(body, sent);
  };

  const hasInput = Boolean(text.trim()) || images.length > 0;

  return (
    <div className="relative shrink-0 border-t border-line px-3 pb-2.5 pt-2">
      {open ? (
        <div id={menuId} role="listbox" aria-label="Suggestions" className="glass-popover absolute inset-x-3 bottom-full z-20 mb-1 max-h-64 overflow-auto rounded-lg p-1 text-xs">
          {matches.map((m, n) => {
            const sec = kind === 'mention' ? (n === 0 ? 'Files' : '') : (n === 0 || (matches[n - 1].kind === 'skill') !== (m.kind === 'skill') ? (m.kind === 'skill' ? 'Workspace skills' : 'Commands') : '');
            return (
              <div key={kind === 'mention' ? m : m.name}>
                {sec ? <div className="px-2 pb-0.5 pt-1.5 text-[10px] font-semibold uppercase tracking-wide text-faint">{sec}</div> : null}
                <div
                  role="option"
                  id={`${menuId}-${n}`}
                  aria-selected={n === act}
                  onMouseDown={(e) => { e.preventDefault(); pick(n); }}
                  className={cn('flex cursor-pointer items-baseline gap-2 rounded px-2 py-1', n === act && 'bg-accent text-accent-ink')}
                >
                  {kind === 'mention'
                    ? (<><b className="font-medium">{m.slice(m.lastIndexOf('/') + 1)}</b><span className="truncate opacity-70">{m.lastIndexOf('/') > 0 ? m.slice(0, m.lastIndexOf('/')) : ''}</span></>)
                    : (<><b className="font-medium">/{m.name}</b><span className="truncate opacity-70">{m.description || ''}</span></>)}
                </div>
              </div>
            );
          })}
        </div>
      ) : null}
      {images.length ? (
        <div className="mb-1.5 flex gap-2" aria-label="Pasted images">
          {images.map((img, n) => (
            <span key={n} className="relative">
              <img src={img.url} alt={`Pasted image ${n + 1}`} className="size-12 rounded-md object-cover" />
              <button type="button" aria-label={`Remove image ${n + 1}`} className="absolute -right-1 -top-1 rounded-full bg-fill-strong p-0.5" onClick={() => { setImages((l) => l.filter((_, i) => i !== n)); ta.current?.focus(); }}>
                <X className="size-3" />
              </button>
            </span>
          ))}
        </div>
      ) : null}
      <textarea
        ref={ta}
        rows={1}
        value={text}
        disabled={stopped}
        aria-label="Message"
        aria-controls={menuId}
        aria-autocomplete="list"
        aria-activedescendant={open ? `${menuId}-${act}` : undefined}
        placeholder={stopped ? 'This chat has stopped.' : placeholder}
        className="block w-full resize-none rounded-lg border border-line bg-fill px-3 py-2 text-[13px] text-fg outline-none placeholder:text-faint focus:border-accent disabled:opacity-60"
        onChange={(e) => { setText(e.target.value); setCaret(e.target.selectionStart ?? e.target.value.length); setActive(0); setMenuOpen(true); }}
        onClick={(e) => setCaret(e.currentTarget.selectionStart ?? 0)}
        onKeyUp={(e) => setCaret(e.currentTarget.selectionStart ?? 0)}
        onFocus={() => setMenuOpen(true)}
        onBlur={() => setTimeout(() => setMenuOpen(false), 120)}
        onPaste={async (e) => {
          const items = pastedImageItems(e.clipboardData?.items, 4 - images.length) as DataTransferItem[];
          if (!items.length) return;
          e.preventDefault();
          for (const it of items) {
            try { const img = await shrinkImage(it.getAsFile()); setImages((l) => [...l, img]); } catch (err) { onError(`That image could not be read: ${(err as Error).message}`); }
          }
        }}
        onKeyDown={(e) => {
          if (open) {
            if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); setActive((act + (e.key === 'ArrowDown' ? 1 : -1) + matches.length) % matches.length); return; }
            const slashPick = kind === 'slash' && e.key === 'Enter' && !e.shiftKey && !/\s/.test(text);
            if (e.key === 'Tab' || slashPick || (kind === 'mention' && e.key === 'Enter' && !e.shiftKey)) { e.preventDefault(); pick(act); return; }
            if (e.key === 'Escape') { e.preventDefault(); setMenuOpen(false); return; }
          }
          if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) { e.preventDefault(); submit(); }
          else if (e.key === 'Escape' && running) { e.preventDefault(); onInterrupt?.(); }
        }}
      />
      <div className="mt-1.5 flex items-center gap-1.5">
        {settings ? (
          <>
            <Select label="Model" value={settings.model || ''} options={MODEL_CHOICES.map((m: Any) => ({ value: m.value, label: m.label }))} disabled={stopped} onChange={(v) => onSettings?.({ model: v || null })} />
            <Select label="Effort" value={settings.effort || ''} options={EFFORT_CHOICES.map((e: string) => ({ value: e, label: `${e} effort` }))} disabled={stopped} onChange={(v) => onSettings?.({ effort: v || null })} />
            <Select
              label="Permission mode" value={settings.permissionMode || 'auto'} disabled={stopped}
              options={MODE_CHOICES.map((m: Any) => ({ value: m.value, label: m.label }))}
              title={MODE_CHOICES.find((m: Any) => m.value === (settings.permissionMode || 'auto'))?.hint || 'Permission mode'}
              onChange={(v) => onSettings?.({ permissionMode: v || null })}
            />
          </>
        ) : null}
        <span className="ml-auto text-[11px] text-faint">
          {running ? <><kbd className="font-mono">Enter</kbd> send · <kbd className="font-mono">Esc</kbd> interrupt</> : <><kbd className="font-mono">Enter</kbd> send · <kbd className="font-mono">Shift</kbd>+<kbd className="font-mono">Enter</kbd> new line</>}
        </span>
        <button
          type="button"
          aria-label={running && !hasInput ? 'Interrupt this turn (Esc)' : 'Send'}
          title={running && !hasInput ? 'Interrupt this turn (Esc). The chat stays open.' : 'Send (Enter)'}
          onClick={() => (running && !hasInput ? onInterrupt?.() : submit())}
          className={cn('grid size-7 place-items-center rounded-full', running && !hasInput ? 'bg-red text-white' : 'bg-accent text-accent-ink')}
        >
          {running && !hasInput ? <Square className="size-3 fill-current" /> : <ArrowUp className="size-4" />}
        </button>
      </div>
    </div>
  );
});
