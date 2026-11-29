import { useEffect, useMemo, useState, type FormEvent } from 'react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { api, ApiError, routes } from '@/lib/api';
import { cn } from '@/lib/utils';
import { copyText } from './clip';
import { REPOS, SHIP_SKILLS, TYPE_LABELS, skillIdOf, type Json } from './model';

const selectCls = 'h-8 w-full rounded-md border-0 bg-fill px-2 text-[13px] text-fg';
const field = 'grid gap-1 text-xs text-muted';

/* ------------------------------------------------------------------ New ticket / scaffold roadmap child */

export interface NewTicketSeed {
  ticketId?: string;
  title?: string;
  parentEpicId?: string;
  ticketType?: string;
  /** roadmap child being scaffolded: carries order, wave, dependencies, UML layer */
  child?: Json | null;
}

export function NewTicketDialog({
  open,
  onOpenChange,
  seed,
  onCreate,
  onCreated,
}: {
  open: boolean;
  onOpenChange: (o: boolean) => void;
  seed: NewTicketSeed;
  onCreate: (body: Json) => Promise<{ ok: boolean; error?: string }>;
  onCreated: (id: string, cmd: string) => void;
}) {
  const [ticketId, setTicketId] = useState('');
  const [epic, setEpic] = useState('');
  const [title, setTitle] = useState('');
  const [type, setType] = useState('STORY');
  const [reqs, setReqs] = useState('4');
  const [model, setModel] = useState('Tier Standard');
  const [repos, setRepos] = useState<string[]>(['brompton-vsf']);
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!open) return;
    setTicketId(seed.ticketId || '');
    setTitle(seed.title || '');
    setEpic(seed.parentEpicId || '');
    setType(seed.ticketType || 'STORY');
    setErr('');
  }, [open, seed]);

  const cmdName = type === 'BUG' ? '/triage-bug' : '/refine-story';
  const submit = async (e: FormEvent) => {
    e.preventDefault();
    const id = ticketId.trim().toUpperCase();
    setBusy(true);
    const c = seed.child;
    const r = await onCreate({
      ticketId: id,
      parentEpicId: epic.trim().toUpperCase(),
      title: title.trim(),
      ticketType: type,
      recommendedModel: model,
      totalRequirements: Number(reqs || 4),
      targetRepositories: repos,
      implementationOrder: c?.implementationOrder ?? null,
      implementationPhase: c?.implementationPhase ?? null,
      dependsOn: c?.dependsOn || [],
      umlLayer: c?.umlLayer ?? null,
    });
    setBusy(false);
    if (!r.ok) return setErr(r.error || 'Could not create ticket');
    onOpenChange(false);
    onCreated(id, `${type === 'BUG' ? '/triage-bug' : '/refine-story'} ${id}`);
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-xl">
        <DialogHeader>
          <DialogTitle>{seed.child ? `Scaffold ${seed.ticketId}` : 'New ticket workspace'}</DialogTitle>
          <DialogDescription>Creates a ticket folder under .scratch/work/ with the starter documents.</DialogDescription>
        </DialogHeader>
        <form onSubmit={submit} className="grid gap-3">
          <div className="grid grid-cols-2 gap-3">
            <label className={field}>
              Jira ticket ID *
              <Input id="newTicketId" required pattern="^BS-[0-9]+$" placeholder="BS-3801" value={ticketId} onChange={(e) => setTicketId(e.target.value)} />
            </label>
            <label className={field}>
              Parent epic ID
              <Input id="newParentEpicId" placeholder="BS-3798 (optional)" value={epic} onChange={(e) => setEpic(e.target.value)} />
            </label>
          </div>
          <label className={field}>
            Story title *
            <Input id="newTicketTitle" required placeholder="e.g., Test ride request form: layout and store selector" value={title} onChange={(e) => setTitle(e.target.value)} />
          </label>
          <div className="grid grid-cols-2 gap-3">
            <label className={field}>
              Ticket type
              <select id="newTicketType" className={selectCls} value={type} onChange={(e) => setType(e.target.value)}>
                {Object.entries(TYPE_LABELS).map(([k, l]) => (
                  <option key={k} value={k}>
                    {l}
                  </option>
                ))}
              </select>
            </label>
            <label className={field}>
              Acceptance criteria count
              <Input id="newTicketTotalReqs" type="number" min={0} max={30} value={reqs} onChange={(e) => setReqs(e.target.value)} />
            </label>
          </div>
          <label className={field}>
            Recommended model
            <select id="newTicketModel" className={selectCls} value={model} onChange={(e) => setModel(e.target.value)}>
              <option value="Tier Standard">Tier Standard (Default)</option>
              <option value="Tier Deep">Tier Deep (Complex / Multi-Story)</option>
              <option value="Tier Fast">Tier Fast (Quick / Lightweight)</option>
            </select>
          </label>
          <fieldset className="grid gap-1">
            <legend className="mb-1 text-xs text-muted">Target repositories</legend>
            {REPOS.map((r) => (
              <label key={r} className="flex items-center gap-2 text-[13px]">
                <Checkbox checked={repos.includes(r)} onCheckedChange={(c) => setRepos((l) => (c === true ? [...new Set([...l, r])] : l.filter((x) => x !== r)))} />
                {r}
              </label>
            ))}
          </fieldset>
          {err && <p className="text-red" role="alert">{err}</p>}
          <DialogFooter>
            <Button type="button" variant="secondary" onClick={() => onOpenChange(false)}>
              Cancel
            </Button>
            <Button type="submit" disabled={busy}>
              Create &amp; copy <code>{cmdName}</code>
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

/* ------------------------------------------------------------------ start an agent run (needs ship authorisation for implement-ticket) */

export function RunDialog({
  open,
  onOpenChange,
  ticketId,
  command,
  onStarted,
}: {
  open: boolean;
  onOpenChange: (o: boolean) => void;
  ticketId: string;
  command: string;
  onStarted: (slash: string) => void;
}) {
  const skillId = skillIdOf(command);
  const ship = SHIP_SKILLS.has(skillId);
  const [models, setModels] = useState<{ id: string; label?: string }[]>([]);
  const [def, setDef] = useState<string | null>(null);
  const [model, setModel] = useState('');
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    if (!open) return;
    setErr('');
    api
      .get<{ models?: { id: string; label?: string }[]; defaultModel?: string | null }>(routes.models)
      .then((d) => {
        setModels(d.models || []);
        setDef(d.defaultModel || null);
      })
      .catch(() => undefined);
  }, [open]);

  const start = async () => {
    setBusy(true);
    setErr('');
    try {
      const grant = ship ? await api.post<{ grantId: string }>(routes.runsAuthorise, { ticketId }) : null;
      const data = await api.post<{ slashCommand?: string }>(routes.runs, { skillId, ticketId, grantId: grant?.grantId, model: model || undefined });
      onOpenChange(false);
      onStarted(data.slashCommand || command);
    } catch (e) {
      setErr(e instanceof ApiError || e instanceof Error ? e.message : 'Could not start the run.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Run in the dashboard</DialogTitle>
          <DialogDescription>
            Starts <code>{command}</code> as a Brommie bot run on the dashboard server.
          </DialogDescription>
        </DialogHeader>
        <label className={field}>
          Model
          <select className={selectCls} value={model} onChange={(e) => setModel(e.target.value)}>
            <option value="">{def ? `Default (${def})` : 'Default (Cursor CLI)'}</option>
            {models.map((m) => (
              <option key={m.id} value={m.id}>
                {m.label || m.id}
              </option>
            ))}
          </select>
        </label>
        {ship && (
          <p className={cn('rounded-lg bg-fill p-3 text-xs text-muted')}>
            This run may edit product code, so it asks the server for a one-time ship authorisation first. Commit and push stay blocked. Authorisation
            (<code>POST /api/runs/authorise</code>) only works from the production dashboard page, because the ship secret lives only there. Under{' '}
            <code>npm run dashboard:v2</code> it is refused: copy the command into an IDE chat instead.
          </p>
        )}
        {err && <p className="text-red" role="alert">{err}</p>}
        <DialogFooter>
          <Button variant="secondary" onClick={() => onOpenChange(false)}>
            Cancel
          </Button>
          <Button onClick={() => void start()} disabled={busy}>
            {ship ? 'Authorise and run' : 'Run'}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

/* ------------------------------------------------------------------ Epic map (chronological flow and UML layers) */

const mid = (s: string) => s.replace(/-/g, '_');
function mermaidSource(h: Json, view: 'flow' | 'uml'): string {
  if (view === 'uml') {
    const lines = ['flowchart TB'];
    for (const pkg of h.umlPackages || []) {
      if (!pkg.stories.length) continue;
      lines.push(`  subgraph ${String(pkg.key).replace(/[^a-zA-Z0-9]/g, '_')}["«${pkg.stereotype}» ${pkg.label}"]`);
      for (const sid of pkg.stories) {
        const c = h.children.find((x: Json) => x.ticketId === sid);
        if (c) lines.push(`    ${mid(sid)}["${sid}: ${String(c.title).replace(/"/g, "'").slice(0, 40)}"]`);
      }
      lines.push('  end');
    }
    for (const c of h.children) for (const d of c.dependsOn || []) lines.push(`  ${mid(d)} --> ${mid(c.ticketId)}`);
    return lines.join('\n');
  }
  const lines = ['flowchart LR'];
  (h.phases || []).forEach((p: Json, i: number) => {
    lines.push(`  subgraph wave_${i}["${String(p.name).replace(/"/g, "'")}"]`);
    for (const sid of p.stories) {
      const c = h.children.find((x: Json) => x.ticketId === sid);
      if (c) lines.push(`    ${mid(sid)}["Step ${c.implementationOrder}: ${sid}"]`);
    }
    lines.push('  end');
  });
  for (const c of h.children) for (const d of c.dependsOn || []) lines.push(`  ${mid(d)} --> ${mid(c.ticketId)}`);
  return lines.join('\n');
}

export function EpicMapDialog({
  open,
  onOpenChange,
  hierarchy,
  initialId,
  onOpenTicket,
  onScaffold,
  onCopied,
}: {
  open: boolean;
  onOpenChange: (o: boolean) => void;
  hierarchy: Json | null;
  initialId: string | null;
  onOpenTicket: (id: string) => void;
  onScaffold: (child: Json) => void;
  onCopied: (msg: string) => void;
}) {
  const [view, setView] = useState<'flow' | 'uml'>('flow');
  const [sel, setSel] = useState<string | null>(null);
  useEffect(() => {
    if (open) setSel(initialId);
  }, [open, initialId]);
  const children: Json[] = hierarchy?.children || [];
  const child = children.find((c) => c.ticketId === sel) || null;
  const groups = useMemo(() => {
    if (!hierarchy) return [] as { name: string; stories: string[] }[];
    if (view === 'uml') return (hierarchy.umlPackages || []).map((p: Json) => ({ name: `«${p.stereotype}» ${p.label}`, stories: p.stories }));
    return (hierarchy.phases || []).map((p: Json) => ({ name: p.name, stories: p.stories }));
  }, [hierarchy, view]);
  if (!hierarchy) return null;
  const dependents = child ? children.filter((c) => (c.dependsOn || []).includes(child.ticketId)) : [];
  const chipBtn = (id: string) => (
    <Button key={id} size="sm" variant="secondary" onClick={() => setSel(id)}>
      {id}
    </Button>
  );
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[85vh] max-w-4xl overflow-auto">
        <DialogHeader>
          <DialogTitle>
            Epic map · {hierarchy.epicId}
          </DialogTitle>
          <DialogDescription>{hierarchy.title}</DialogDescription>
        </DialogHeader>
        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex rounded-[9px] bg-fill p-0.5">
            {(
              [
                ['flow', 'Chronological flow'],
                ['uml', 'UML layers'],
              ] as const
            ).map(([k, l]) => (
              <button key={k} type="button" onClick={() => setView(k)} className={cn('rounded-[7px] px-3 py-1 text-[13px] text-muted', view === k && 'bg-seg-on text-fg')}>
                {l}
              </button>
            ))}
          </div>
          <Button
            size="sm"
            variant="secondary"
            onClick={async () => {
              await copyText(mermaidSource(hierarchy, view));
              onCopied('Copied Mermaid source');
            }}
          >
            Copy Mermaid source
          </Button>
          <span className="text-xs text-faint">
            {hierarchy.progress?.total ?? children.length} stories · {hierarchy.progress?.scaffolded ?? 0} scaffolded · {hierarchy.progress?.green ?? 0} ready · {hierarchy.progress?.red ?? 0} blocked
          </span>
        </div>
        <div className="grid gap-4 md:grid-cols-[minmax(0,1fr)_300px]">
          <div className="space-y-3">
            {groups.map((g: { name: string; stories: string[] }) => (
              <section key={g.name}>
                <h4 className="mb-1.5 text-[13px] font-semibold">{g.name}</h4>
                <div className="space-y-1">
                  {g.stories.map((sid) => {
                    const c = children.find((x) => x.ticketId === sid);
                    if (!c) return null;
                    return (
                      <button
                        key={sid}
                        type="button"
                        onClick={() => setSel(sid)}
                        className={cn('flex w-full items-center gap-2 rounded-lg bg-panel-2 px-2.5 py-1.5 text-left', sel === sid && 'ring-2 ring-accent')}
                      >
                        <span className="grid size-6 flex-none place-items-center rounded-md bg-fill font-mono text-[11px] font-semibold">{c.implementationOrder}</span>
                        <span className="font-mono text-xs font-semibold">{sid}</span>
                        <span className="min-w-0 flex-1 truncate text-xs text-muted">{c.title}</span>
                        {(c.dependsOn || []).length > 0 && <span className="text-[11px] text-faint">after {(c.dependsOn as string[]).join(', ')}</span>}
                        {!c.scaffolded && <Badge>Unscaffolded</Badge>}
                      </button>
                    );
                  })}
                </div>
              </section>
            ))}
          </div>
          <aside className="glass-inset min-w-0 self-start rounded-[10px] p-3.5 text-[13px]">
            {!child ? (
              <>
                <h4 className="font-semibold">{hierarchy.epicId}</h4>
                <p className="text-muted">{hierarchy.title}</p>
                <p className="mt-2 text-xs text-faint">Pick a story to see its prerequisites, dependents and feasibility notes.</p>
              </>
            ) : (
              <div className="space-y-2">
                <div className="flex flex-wrap gap-1.5">
                  <Badge variant="accent">Step {child.implementationOrder}</Badge>
                  <Badge variant={child.statusColor === 'RED' ? 'red' : child.statusColor === 'GREEN' ? 'green' : 'default'}>{child.statusColor}</Badge>
                  <Badge variant={child.scaffolded ? 'blue' : 'default'}>{child.scaffolded ? 'Scaffolded' : 'Unscaffolded'}</Badge>
                </div>
                <h4 className="font-semibold">{child.ticketId}</h4>
                <p>{child.title}</p>
                <p className="text-xs text-muted">{child.implementationPhase}</p>
                <p className="text-xs text-muted">UML: {child.umlLayerLabel || ''}</p>
                <h5 className="text-[11px] font-semibold uppercase tracking-wide text-faint">Depends on</h5>
                <div className="flex flex-wrap gap-1">{(child.dependsOn || []).length ? (child.dependsOn as string[]).map(chipBtn) : <span className="text-muted">None</span>}</div>
                <h5 className="text-[11px] font-semibold uppercase tracking-wide text-faint">Dependents</h5>
                <div className="flex flex-wrap gap-1">{dependents.length ? dependents.map((d) => chipBtn(d.ticketId)) : <span className="text-muted">None</span>}</div>
                <h5 className="text-[11px] font-semibold uppercase tracking-wide text-faint">Requested behaviour</h5>
                <p className="text-xs">{child.requestedBehavior || 'See the Epic brief matrix when scaffolded.'}</p>
                <h5 className="text-[11px] font-semibold uppercase tracking-wide text-faint">Working fallback</h5>
                <p className="text-xs">{child.workingFallback || '—'}</p>
                <Button
                  size="sm"
                  onClick={() => {
                    onOpenChange(false);
                    if (child.scaffolded) onOpenTicket(child.ticketId);
                    else onScaffold(child);
                  }}
                >
                  {child.scaffolded ? 'Open ticket' : 'Scaffold workspace'}
                </Button>
              </div>
            )}
          </aside>
        </div>
      </DialogContent>
    </Dialog>
  );
}
