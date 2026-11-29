import * as React from 'react';
import { useSearchParams } from 'react-router-dom';
import { Check, ClipboardCopy, Pencil, Search, X } from 'lucide-react';
import { Pane } from '@/components/shell';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { api, openEvents, routes, ApiError } from '@/lib/api';
import { cn } from '@/lib/utils';
import { Markdown } from './Markdown';
import {
  CATEGORY_FILTERS,
  CATEGORY_LABELS,
  PROP_ROWS,
  bodyForReader,
  resolveWikiLink,
  slug,
  splitFrontmatter,
} from './frontmatter';

interface WikiFile {
  relPath: string;
  wikiRelPath: string;
  title: string;
  category: string;
  preview?: string;
  immutable?: boolean;
  lineCount?: number;
  lastModified?: string;
}
interface FileResponse {
  relPath: string;
  content: string;
  immutable: boolean;
}
interface SearchHit {
  relPath: string;
  title: string;
  lineHits: Array<{ lineNumber: number; text: string }>;
}

const DEFAULT_PATH = '.wiki/INDEX.md';

function fmtDate(v?: string) {
  if (!v) return '';
  const d = new Date(v);
  return Number.isNaN(d.getTime()) ? v : d.toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'short' });
}

export default function WikiView() {
  const [params, setParams] = useSearchParams();
  const activePath = params.get('path') || DEFAULT_PATH;

  const [files, setFiles] = React.useState<WikiFile[]>([]);
  const [filesError, setFilesError] = React.useState('');
  const [category, setCategory] = React.useState('ALL');
  const [filter, setFilter] = React.useState('');
  const [hits, setHits] = React.useState<SearchHit[]>([]);

  const [content, setContent] = React.useState('');
  const [immutable, setImmutable] = React.useState(true);
  const [loadError, setLoadError] = React.useState('');
  const [editing, setEditing] = React.useState(false);
  const [draft, setDraft] = React.useState('');
  const [saving, setSaving] = React.useState(false);
  const [notice, setNotice] = React.useState('');

  const readerRef = React.useRef<HTMLDivElement>(null);
  const [outline, setOutline] = React.useState<Array<{ id: string; level: number; text: string }>>([]);

  const dirty = editing && draft !== content;
  const flash = (msg: string) => {
    setNotice(msg);
    window.setTimeout(() => setNotice(''), 2200);
  };

  /* file list (same source as the current dashboard: /api/overview wiki.files) */
  const loadFiles = React.useCallback(async () => {
    try {
      const ov = await api.get<{ wiki?: { files?: WikiFile[] } }>(routes.overview);
      setFiles(ov.wiki?.files || []);
      setFilesError('');
    } catch (e) {
      setFilesError(e instanceof Error ? e.message : 'Could not load documents');
    }
  }, []);

  const loadPage = React.useCallback(async (path: string) => {
    try {
      const res = await api.get<FileResponse>(routes.file, { query: { path } });
      setContent(res.content);
      setImmutable(Boolean(res.immutable));
      setLoadError('');
    } catch (e) {
      setContent('');
      setImmutable(true);
      setLoadError(e instanceof ApiError ? e.message : `Could not read ${path}`);
    }
  }, []);

  React.useEffect(() => {
    void loadFiles();
    const sse = openEvents({
      onMessage: (data) => {
        const t = (data as { type?: string } | null)?.type;
        if (t === 'connected' || (t && t !== 'agent-state-updated')) void loadFiles();
      },
    });
    return () => sse.close();
  }, [loadFiles]);

  React.useEffect(() => {
    setEditing(false);
    void loadPage(activePath);
  }, [activePath, loadPage]);

  /* full-text hits from /api/search, shown under the list when the filter has 2+ characters */
  React.useEffect(() => {
    const q = filter.trim();
    if (q.length < 2) {
      setHits([]);
      return;
    }
    let cancelled = false;
    const t = window.setTimeout(async () => {
      try {
        const res = await api.get<{ results: SearchHit[] }>(routes.search, { query: { q } });
        if (!cancelled) setHits((res.results || []).filter((h) => h.relPath.startsWith('.wiki/')));
      } catch {
        if (!cancelled) setHits([]);
      }
    }, 250);
    return () => {
      cancelled = true;
      window.clearTimeout(t);
    };
  }, [filter]);

  const go = React.useCallback(
    (path: string) => {
      if (dirty && !window.confirm('Discard your unsaved edits?')) return;
      setParams(path === DEFAULT_PATH ? {} : { path }, { replace: false });
    },
    [dirty, setParams],
  );

  const filtered = React.useMemo(() => {
    const q = filter.trim().toLowerCase();
    return files.filter((f) => {
      if (category === 'index' && f.category !== 'index' && f.category !== 'log') return false;
      if (category !== 'ALL' && category !== 'index' && f.category !== category) return false;
      if (!q) return true;
      return (
        f.title.toLowerCase().includes(q) ||
        f.relPath.toLowerCase().includes(q) ||
        (f.preview || '').toLowerCase().includes(q)
      );
    });
  }, [files, category, filter]);

  const activeFile = files.find((f) => f.relPath === activePath) || null;
  const { props, body } = React.useMemo(() => splitFrontmatter(content), [content]);
  const readerSource = React.useMemo(() => bodyForReader(body), [body]);

  const onInternalLink = React.useCallback(
    (href: string) => {
      const target = resolveWikiLink(href, activePath);
      if (target) go(target);
    },
    [activePath, go],
  );

  /* outline from the rendered headings */
  React.useEffect(() => {
    if (editing || !readerRef.current) {
      setOutline([]);
      return;
    }
    const hs = [...readerRef.current.querySelectorAll<HTMLElement>('[data-heading]')];
    setOutline(
      hs
        .map((h) => ({ id: h.id, level: Number(h.tagName.slice(1)), text: (h.textContent || '').trim() }))
        .filter((h) => h.text && h.level > 1)
        .slice(0, 40),
    );
  }, [readerSource, editing, loadError]);

  const startEdit = () => {
    setDraft(content);
    setEditing(true);
  };
  const save = React.useCallback(async () => {
    setSaving(true);
    try {
      await api.put(routes.file, { relPath: activePath, content: draft });
      setContent(draft);
      setEditing(false);
      flash(`Saved ${activePath}`);
      void loadFiles();
    } catch (e) {
      flash(e instanceof Error ? `Could not save: ${e.message}` : 'Could not save document');
    } finally {
      setSaving(false);
    }
  }, [activePath, draft, loadFiles]);

  React.useEffect(() => {
    if (!editing) return;
    const onKey = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 's') {
        e.preventDefault();
        void save();
      } else if (e.key === 'Escape') {
        if (!dirty || window.confirm('Discard your unsaved edits?')) setEditing(false);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [editing, dirty, save]);

  const sectionLabel = activeFile ? CATEGORY_LABELS[activeFile.category] || activeFile.category : '';
  const fileName = activePath.split('/').pop() || activePath;
  const title = activeFile?.title || fileName;
  const propRows = props
    ? PROP_ROWS.map(([label, key]) => [label, props[key]] as const).filter(
        ([, v]) => v && (!Array.isArray(v) || v.length),
      )
    : [];

  return (
    <div className="grid min-h-0 flex-1 grid-cols-[300px_minmax(0,1fr)_260px] gap-3 max-[1180px]:grid-cols-[260px_minmax(0,1fr)]">
      {/* documents list */}
      <Pane className="flex flex-col overflow-hidden p-0">
        <div className="space-y-2 border-b border-line p-3">
          <div className="flex items-center gap-2">
            <h2 className="text-[13px] font-semibold">Documents</h2>
            <Badge variant="outline">{filtered.length}</Badge>
          </div>
          <select
            aria-label="Filter documents by section"
            value={category}
            onChange={(e) => setCategory(e.target.value)}
            className="h-8 w-full rounded-md border-0 bg-fill px-2 text-[13px] text-fg"
          >
            {CATEGORY_FILTERS.map(([v, l]) => (
              <option key={v} value={v}>
                {l}
              </option>
            ))}
          </select>
          <div className="relative">
            <Search className="pointer-events-none absolute left-2.5 top-2 size-4 text-faint" />
            <Input
              type="search"
              value={filter}
              onChange={(e) => setFilter(e.target.value)}
              placeholder="Filter documents"
              aria-label="Filter documents"
              className="pl-8"
            />
          </div>
        </div>
        <div className="min-h-0 flex-1 space-y-1 overflow-auto p-2">
          {filesError ? (
            <p className="p-3 text-xs text-red">{filesError}</p>
          ) : filtered.length === 0 ? (
            <p className="p-3 text-xs text-muted">No documents match this filter.</p>
          ) : (
            filtered.map((f) => {
              const active = f.relPath === activePath;
              return (
                <button
                  key={f.relPath}
                  type="button"
                  onClick={() => go(f.relPath)}
                  className={cn(
                    'block w-full rounded-lg px-2.5 py-2 text-left transition-colors',
                    active ? 'bg-accent text-accent-ink' : 'hover:bg-fill',
                  )}
                >
                  <div className="truncate text-[13px] font-medium">{f.title}</div>
                  <div className={cn('mt-0.5 flex items-center gap-2 text-[11px]', active ? 'opacity-85' : 'text-faint')}>
                    <span className="truncate font-mono">{f.wikiRelPath}</span>
                    <span className="ml-auto shrink-0">{CATEGORY_LABELS[f.category] || f.category}</span>
                  </div>
                </button>
              );
            })
          )}
          {hits.length > 0 && (
            <div className="mt-2 border-t border-line pt-2">
              <div className="px-2.5 pb-1 text-[11px] font-semibold uppercase tracking-wide text-faint">
                Text matches
              </div>
              {hits.map((h) => (
                <button
                  key={h.relPath}
                  type="button"
                  onClick={() => go(h.relPath)}
                  className="block w-full rounded-lg px-2.5 py-1.5 text-left hover:bg-fill"
                >
                  <div className="truncate text-[12.5px] font-medium">{h.title}</div>
                  {h.lineHits.slice(0, 2).map((l) => (
                    <div key={l.lineNumber} className="truncate text-[11px] text-muted">
                      <span className="text-faint">L{l.lineNumber}</span> {l.text}
                    </div>
                  ))}
                </button>
              ))}
            </div>
          )}
        </div>
      </Pane>

      {/* reader / editor */}
      <Pane className="flex flex-col overflow-hidden p-0">
        <div className="flex flex-wrap items-center gap-2 border-b border-line px-5 py-3">
          <div className="min-w-0 flex-1">
            <nav className="mb-0.5 flex items-center gap-1.5 text-[11.5px] text-faint" aria-label="Document location">
              <span>Knowledge base</span>
              {sectionLabel && (
                <>
                  <span aria-hidden>/</span>
                  <span>{sectionLabel}</span>
                </>
              )}
              <span aria-hidden>/</span>
              <span className="truncate text-muted">{fileName}</span>
            </nav>
            <h2 className="truncate text-[17px] font-semibold tracking-[-.015em]">
              {editing ? (
                <>
                  Editing <code className="font-mono text-[14px]">{activePath}</code>
                </>
              ) : (
                title
              )}
            </h2>
          </div>
          {notice && (
            <span className="flex items-center gap-1 text-xs text-green">
              <Check className="size-3.5" /> {notice}
            </span>
          )}
          {editing ? (
            <>
              <Button
                variant="secondary"
                size="sm"
                onClick={() => {
                  if (!dirty || window.confirm('Discard your unsaved edits?')) setEditing(false);
                }}
              >
                <X /> Cancel
              </Button>
              <Button size="sm" disabled={saving || !dirty} onClick={() => void save()}>
                {saving ? 'Saving…' : 'Save document'}
              </Button>
            </>
          ) : (
            <>
              <Button
                variant="secondary"
                size="sm"
                onClick={() => {
                  void navigator.clipboard?.writeText('/wiki-lint');
                  flash('Copied /wiki-lint');
                }}
              >
                <ClipboardCopy /> /wiki-lint
              </Button>
              {immutable ? (
                <Badge variant="outline">Reference doc, read-only</Badge>
              ) : (
                <Button size="sm" disabled={!!loadError} onClick={startEdit}>
                  <Pencil /> Edit document
                </Button>
              )}
            </>
          )}
        </div>
        <div className="min-h-0 flex-1 overflow-auto">
          {editing ? (
            <textarea
              autoFocus
              value={draft}
              onChange={(e) => setDraft(e.target.value)}
              spellCheck={false}
              className="block h-full min-h-[420px] w-full resize-none border-0 bg-transparent px-5 py-4 font-mono text-[12.5px] leading-relaxed text-fg outline-none"
            />
          ) : loadError ? (
            <div className="p-6">
              <h3 className="text-[15px] font-semibold">Document not found</h3>
              <p className="mt-1 text-[13px] text-muted">
                Could not read <code className="font-mono">{activePath}</code>: {loadError}
              </p>
            </div>
          ) : (
            <div ref={readerRef} className="mx-auto max-w-[860px] px-6 py-5">
              <Markdown source={readerSource} onInternalLink={onInternalLink} />
            </div>
          )}
        </div>
      </Pane>

      {/* rail: properties and outline */}
      <Pane className="space-y-5 p-4 max-[1180px]:hidden">
        {!editing && (
          <>
            <section>
              <h3 className="mb-2 text-[11px] font-semibold uppercase tracking-wide text-faint">Document</h3>
              <dl className="space-y-2 text-[12.5px]">
                <Row label="Section">{sectionLabel || '—'}</Row>
                <Row label="Path">
                  <code className="break-all font-mono text-[11.5px]">{activePath}</code>
                </Row>
                {activeFile?.lineCount ? <Row label="Lines">{activeFile.lineCount}</Row> : null}
                {activeFile?.lastModified ? <Row label="Modified">{fmtDate(activeFile.lastModified)}</Row> : null}
                <Row label="Access">{immutable ? 'Read-only reference' : 'Editable'}</Row>
                {propRows.map(([label, v]) => (
                  <Row key={label} label={label}>
                    {Array.isArray(v) ? v.join(', ') : v}
                  </Row>
                ))}
              </dl>
            </section>
            {outline.length > 0 && (
              <section>
                <h3 className="mb-2 flex items-center text-[11px] font-semibold uppercase tracking-wide text-faint">
                  On this page <span className="ml-auto font-normal">{outline.length}</span>
                </h3>
                <ol className="space-y-0.5">
                  {outline.map((h, i) => (
                    <li key={`${h.id}-${i}`} style={{ paddingLeft: (h.level - 2) * 10 }}>
                      <button
                        type="button"
                        onClick={() =>
                          (document.getElementById(h.id || slug(h.text)) || null)?.scrollIntoView({ behavior: 'smooth' })
                        }
                        className="w-full truncate rounded px-1.5 py-1 text-left text-[12px] text-muted hover:bg-fill hover:text-fg"
                      >
                        {h.text}
                      </button>
                    </li>
                  ))}
                </ol>
              </section>
            )}
          </>
        )}
      </Pane>
    </div>
  );
}

function Row({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div>
      <dt className="text-[11px] text-faint">{label}</dt>
      <dd className="text-fg">{children}</dd>
    </div>
  );
}
