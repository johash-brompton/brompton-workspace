// The inspector's ticket overlay view (System map): what one ticket's agent-tech-spec.md plans for
// the platform, read from GET /api/galaxy/ticket/:id. Ported from V1 renderTicketPanel.

import { cn } from '@/lib/utils';
import { Dot, FAINT, SOFT, nodeColor } from './Hud';
import { About, Cite, Eyebrow, H5, Row, RowHead, Tag, Tiles, Title } from './Inspector';
import { MATCH_TEXT, OVERLAY_KINDS, OVERLAY_TITLE, editorUrl, fileName, overlayPlaced, overlayUnmatched, plural, type OverlayKind, type OverlayState } from './model';
import type { SceneModel } from './scene-model';
import type { OverlayEntry, TicketOverlay } from './types';

/** Row dots per kind, as the map draws them: modify glows white, create is a ghost, leave is outlined. */
const KIND_DOT: Record<OverlayKind, string> = { modify: 'var(--text)', create: 'var(--blue)', leaveUnchanged: 'var(--faint)' };

const stageText = (s: string | undefined) => (s ?? '').replace(/_/g, ' ').toLowerCase();

export function OverlayLoading({ id, error, onRetry }: { id: string; error: string | null; onRetry: () => void }) {
  return (
    <>
      <Eyebrow>Ticket overlay</Eyebrow>
      <Title>{id}</Title>
      {error ? (
        <>
          <p className="mt-2 text-[13px] text-red">{error}</p>
          <button className="mt-2 text-[12.5px] text-accent-text hover:underline" onClick={onRetry}>
            Try again
          </button>
        </>
      ) : (
        <About>Loading the ticket's files from its agent-tech-spec.md…</About>
      )}
    </>
  );
}

function EntryRow({ model, e, onSelect }: { model: SceneModel; e: OverlayEntry; onSelect: (id: string) => void }) {
  const idx = model.index;
  const ids = e.fileIds ?? [];
  const one = ids.length === 1 ? ids[0] : null;
  const target = one ?? e.domains?.find((d) => idx.nodes.has(d)) ?? null;
  const domainNames = (e.domains ?? []).map((d) => idx.nodes.get(d)?.name ?? d).join(', ');
  const where = ids.length > 1 ? `${ids.length} files in ${domainNames}` : domainNames ? `in ${domainNames}` : '';
  // Only a file that exists gets an editor link; a planned file would open an empty buffer.
  const editor = e.match === 'file' && one ? editorUrl(idx.data.workspaceRoot, e.repo, idx.nodes.get(one)?.file?.path ?? e.path, null) : null;
  const stale = one ? model.stale.has(one) : false;
  return (
    <Row onClick={target ? () => onSelect(target) : undefined} title={e.note || (target ? 'Fly to it on the map' : undefined)}>
      <RowHead em={MATCH_TEXT[e.match ?? ''] ?? e.match} emClass={e.ghost ? 'text-blue' : undefined}>
        <Dot color={stale ? 'var(--amber)' : KIND_DOT[e.kind]} />
        <span className="truncate font-mono text-[12px]">{fileName(e.path)}</span>
      </RowHead>
      <Cite>
        {e.repo || 'repo not decided'}/{e.path}
      </Cite>
      {(where || editor) && (
        <div className={cn('mt-0.5 flex items-center gap-2 text-[11.5px]', FAINT)}>
          <span className="min-w-0 flex-1 truncate">{where}</span>
          {editor && (
            <a href={editor} onClick={(ev) => ev.stopPropagation()} className="shrink-0 font-medium text-accent-text hover:underline" title="Open the file in the editor">
              Open in editor
            </a>
          )}
        </div>
      )}
      {e.note && <div className={cn('mt-0.5 break-words text-[11.5px] [overflow-wrap:anywhere]', SOFT)}>{e.note}</div>}
    </Row>
  );
}

export function OverlayPanel({ model, overlay, state, onSelect }: { model: SceneModel; overlay: TicketOverlay; state: OverlayState; onSelect: (id: string) => void }) {
  const unmatched = overlayUnmatched(overlay);
  const placed = Object.fromEntries(OVERLAY_KINDS.map((k) => [k, overlayPlaced(overlay, k)])) as Record<OverlayKind, OverlayEntry[]>;
  const domains = [...state.lit].filter((id) => model.index.nodes.get(id)?.level === 1);
  return (
    <>
      <Eyebrow>Ticket overlay</Eyebrow>
      <Title>{overlay.ticketId}</Title>
      {overlay.title && <p className="text-[13.5px] font-medium leading-snug text-fg">{overlay.title}</p>}
      <div className="mt-2 flex flex-wrap gap-1.5">
        {overlay.workflowStage && <Tag tone="accent">{stageText(overlay.workflowStage)}</Tag>}
        {(overlay.targetRepositories ?? []).map((r) => (
          <Tag key={r}>{r}</Tag>
        ))}
      </div>
      <About>
        From section 4 of the ticket's agent-tech-spec.md. Files to modify glow white, a new file is a dashed ghost in the domain that claims it, and files to
        leave unchanged wear an outline. Click a row to fly to it.
      </About>
      {(overlay.warnings ?? []).map((w, i) => (
        <div key={i} className="mb-1.5 rounded-[11px] bg-[color-mix(in_srgb,var(--amber)_14%,transparent)] px-[11px] py-2 text-[12px] text-amber">
          {w}
        </div>
      ))}
      <Tiles items={[[placed.modify.length, 'Modify'], [placed.create.length, 'Create'], [placed.leaveUnchanged.length, 'Leave']]} />

      {OVERLAY_KINDS.map((k) => (
        <div key={k}>
          <H5 count={placed[k].length}>{OVERLAY_TITLE[k]}</H5>
          {placed[k].length ? (
            placed[k].map((e, i) => <EntryRow key={`${e.path}-${i}`} model={model} e={e} onSelect={onSelect} />)
          ) : (
            <p className={cn('text-[12px]', SOFT)}>None.</p>
          )}
        </div>
      ))}

      {unmatched.length > 0 && (
        <>
          <H5 count={unmatched.length}>
            <span className="text-amber">Not on the map</span>
          </H5>
          {unmatched.map((e, i) => (
            <Row key={`${e.path}-${i}`}>
              <RowHead em={`${OVERLAY_TITLE[e.kind] ?? e.kind}`}>
                <Dot color="var(--amber)" />
                <span className="truncate font-mono text-[12px]">{e.path}</span>
              </RowHead>
              <Cite>{e.repo || 'repo not decided'}</Cite>
              {e.reason && <div className={cn('mt-0.5 text-[12px] [overflow-wrap:anywhere]', SOFT)}>{e.reason}</div>}
              {(e.candidates ?? []).length > 0 && (
                <div className="mt-1 flex flex-wrap gap-1">
                  {e.candidates!.map((c) => (
                    <button
                      key={c}
                      onClick={() => onSelect(c)}
                      className="rounded-full bg-fill px-2 py-px font-mono text-[11px] text-fg hover:bg-fill-strong"
                      title="A file that may be what the spec means"
                    >
                      {model.index.nodes.get(c)?.name ?? c}
                    </button>
                  ))}
                </div>
              )}
            </Row>
          ))}
        </>
      )}

      <H5 count={domains.length}>Touched domains</H5>
      {domains.length ? (
        <div className="flex flex-wrap gap-1.5">
          {domains.map((d) => {
            const files = (model.index.nodes.get(d)?.domain?.files ?? []).filter((f) => state.fileKind.has(f)).length;
            const ghosts = state.ghostsByDomain.get(d)?.length ?? 0;
            return (
              <button
                key={d}
                onClick={() => onSelect(d)}
                title={[files && plural(files, 'file'), ghosts && `${plural(ghosts, 'new file')} not in the graph`].filter(Boolean).join(', ') || undefined}
                className="inline-flex h-[26px] items-center gap-1.5 rounded-full bg-fill px-2.5 text-[12px] text-fg transition-colors hover:bg-fill-strong"
              >
                <Dot color={nodeColor(model, d)} />
                {model.index.nodes.get(d)?.name ?? d}
              </button>
            );
          })}
        </div>
      ) : (
        <p className={cn('text-[12px]', SOFT)}>No mapped domain is touched.</p>
      )}
    </>
  );
}
