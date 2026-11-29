import { useState } from 'react';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import { Dialog, DialogContent, DialogDescription, DialogTitle } from '@/components/ui/dialog';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Inset } from '@/components/shell';
import { MECHANISM_LABEL, RUNS_IN, SCOPE_TEXT, areasOf, jiraMarkdown, type FixModel } from './model';
import { CmdLine, CopyButton, EffortChip, LinkButton, Note, TierPill } from './parts';

interface Props {
  model: FixModel | null;
  onClose: () => void;
  onOpenDetail: (kind: 'unit' | 'batch', key: string) => void;
  onOpenTicket: (id: string) => void;
}

function Section({ title, tag, children }: { title: React.ReactNode; tag?: React.ReactNode; children: React.ReactNode }) {
  return (
    <section className="flex flex-col gap-2">
      <h3 className="flex items-center gap-2 text-[11px] font-semibold uppercase tracking-wide text-muted">
        {title}
        {tag}
      </h3>
      {children}
    </section>
  );
}

const SourceTag = ({ by }: { by: 'agent' | 'baseline' }) =>
  by === 'agent' ? (
    <Badge variant="violet" title="Written by the agent for this scan">agent</Badge>
  ) : (
    <Badge variant="outline" title="Generated from scan facts by scripts/sec-units.mjs">from scan facts</Badge>
  );

const Md = ({ text }: { text: string }) => (
  <div className="prose-sm max-w-none text-[13px] leading-relaxed [&_code]:rounded [&_code]:bg-fill [&_code]:px-1 [&_code]:font-mono [&_h1]:text-sm [&_h2]:text-[13px] [&_h2]:font-semibold [&_li]:ml-4 [&_li]:list-disc [&_p]:my-1.5 [&_pre]:overflow-auto [&_pre]:rounded-md [&_pre]:bg-fill [&_pre]:p-2">
    <ReactMarkdown remarkPlugins={[remarkGfm]}>{text}</ReactMarkdown>
  </div>
);

function Body({ m, onOpenDetail, onOpenTicket }: { m: FixModel } & Omit<Props, 'model' | 'onClose'>) {
  const runs = RUNS_IN[m.runsIn || ''] || [m.runsIn || 'Not known yet', ''];
  const areas = areasOf(m.files);
  const nextKeys = m.kind === 'batch' ? m.members.map((u) => u.key).join(', ') : m.key;
  const scanCmd = `/security-scan ${m.repo} --index-only`;
  return (
    <div className="grid min-h-0 flex-1 grid-cols-1 gap-5 overflow-auto lg:grid-cols-[minmax(0,1fr)_280px]">
      <div className="flex min-w-0 flex-col gap-5">
        <Section title="Suggested fix" tag={<SourceTag by={m.fixBy} />}>
          {m.pkg && (
            <p className="text-[13px]">
              <code className="rounded bg-fill px-1 font-mono">{m.pkg.name}</code> {m.pkg.current || '?'} →{' '}
              <strong>{m.pkg.target || 'no fixed version'}</strong>{' '}
              {m.mechanism && <Badge variant="outline">{MECHANISM_LABEL[m.mechanism] || m.mechanism}</Badge>}
            </p>
          )}
          <Md text={m.fix || 'No suggested fix yet.'} />
        </Section>

        {m.members.length > 0 && (
          <Section title="Fixes in this batch">
            <div className="flex flex-col gap-1.5">
              {m.members.map((u) => {
                const f = u.assessment?.facts || {};
                return (
                  <Inset key={u.key} className="flex items-center gap-3 px-3 py-2">
                    <TierPill tier={u.tier} />
                    <div className="min-w-0 flex-1">
                      <LinkButton className="text-[13px] font-medium" onClick={() => onOpenDetail('unit', u.key)}>{f.package || u.title}</LinkButton>
                      <div className="truncate text-xs text-muted">
                        {f.current || ''}{f.target ? ` → ${f.target}` : ''} · {MECHANISM_LABEL[f.mechanism || ''] || f.mechanism || ''}
                      </div>
                    </div>
                    <span className="hidden text-xs text-muted sm:inline">{RUNS_IN[f.runsIn || '']?.[0] || f.runsIn || ''}</span>
                    <EffortChip sp={u.assessment?.baseline?.effort?.sp} />
                  </Inset>
                );
              })}
            </div>
          </Section>
        )}

        {m.batch && (
          <Section title={`Ships with ${m.siblings.length} other fix${m.siblings.length === 1 ? '' : 'es'}`}>
            <Inset className="flex flex-col gap-2 p-3">
              <p className="text-[13px]">{m.batch.title}. Doing them together is {m.batch.effort?.sp ?? '?'} SP in one change.</p>
              <ul className="flex flex-col gap-1">
                {m.siblings.map((u) => (
                  <li key={u.key}><LinkButton onClick={() => onOpenDetail('unit', u.key)}>{u.title}</LinkButton></li>
                ))}
              </ul>
              <div><Button variant="secondary" size="sm" onClick={() => onOpenDetail('batch', m.batch!.key)}>Open the batch</Button></div>
            </Inset>
          </Section>
        )}

        <Section title="Blast radius">
          <p className="text-[13px]"><strong>{runs[0]}.</strong> {runs[1]}</p>
          {m.note && <Note warn>{m.note}</Note>}
          {m.via && <p className="text-[13px]">Every fix in this batch reaches the project through <code className="rounded bg-fill px-1 font-mono">{m.via}</code>.</p>}
          {m.owners.length > 0 ? (
            <div className="flex flex-col gap-1.5">
              <div className="text-xs font-medium text-muted">How it gets into the repo</div>
              {m.owners.map((o, i) => (
                <div key={i} className="flex flex-wrap items-center gap-1 text-xs">
                  <Badge variant="outline">{RUNS_IN[o.runsIn || '']?.[0] || o.runsIn || ''}</Badge>
                  {o.chain.map((n, j) => (
                    <span key={j} className="flex items-center gap-1">
                      {j > 0 && <span className="text-faint">→</span>}
                      {j === o.chain.length - 1 ? <strong>{n}</strong> : <span>{n}</span>}
                    </span>
                  ))}
                </div>
              ))}
            </div>
          ) : (
            m.pkg && <Note>The lockfile chain was not found, so the owning package is unknown.</Note>
          )}
        </Section>

        <Section title={<>Affected areas <Badge>{m.files.length}</Badge></>}>
          <Note>{SCOPE_TEXT[m.scope || ''] || ''}</Note>
          {areas.length === 0 ? (
            <Note>No app source file to list.</Note>
          ) : (
            <div className="flex flex-col gap-1">
              {areas.map((a) => (
                <details key={a.area} className="rounded-md bg-panel-2 px-3 py-1.5">
                  <summary className="cursor-pointer text-xs"><code className="font-mono">{a.area}</code> <Badge>{a.files.length}</Badge></summary>
                  <ul className="mt-1 flex flex-col gap-0.5 pl-3">
                    {a.files.map((f) => (
                      <li key={f} className="font-mono text-xs">
                        {m.repoPath ? (
                          <a className="text-accent-text hover:underline" href={`vscode://file/${encodeURI(`${m.repoPath}/${f}`)}`} title="Open in editor">{f}</a>
                        ) : f}
                      </li>
                    ))}
                  </ul>
                </details>
              ))}
            </div>
          )}
          {m.filesTruncated && <Note>Showing the first 40 files.</Note>}
        </Section>

        {m.jira && (
          <Section title="Jira ticket draft" tag={<SourceTag by={m.jiraBy} />}>
            <div className="flex items-center gap-2 text-[13px]">
              <span className="text-xs text-muted">Summary</span>
              <span className="min-w-0 flex-1">{m.jira.summary}</span>
              <CopyButton text={m.jira.summary} label="Copy summary" />
            </div>
            <Inset className="p-3">
              <Md text={`${m.jira.description || ''}${m.jira.labels?.length ? `\n\n**Labels:** ${m.jira.labels.join(', ')}` : ''}`} />
            </Inset>
            <Note>Jira stays read-only from this workspace. Copy the draft and create the ticket yourself.</Note>
          </Section>
        )}
      </div>

      <aside className="flex flex-col gap-5">
        <Section title="Rough effort" tag={m.effort ? <SourceTag by={m.effortBy} /> : null}>
          <div className="text-2xl font-semibold">{m.effort ? `${m.effort.sp} SP` : '–'}</div>
          <Note>{m.effort?.reason || 'Not estimated yet: run node scripts/sec-units.mjs for this repo.'}</Note>
          {m.baselineEffort && <Note>Scan-facts baseline: {m.baselineEffort.sp} SP.</Note>}
        </Section>
        <Section title="What it closes">
          <p className="text-[13px]">
            {m.findings} finding{m.findings === 1 ? '' : 's'}
            {m.exploited && <> · <Badge variant="red">exploited (CISA KEV)</Badge></>}
          </p>
          {m.advisories.length > 0 && (
            <ul className="flex flex-col gap-0.5 text-xs">
              {m.advisories.slice(0, 12).map((id) => (
                <li key={id}>
                  <a className="text-accent-text hover:underline" href={`https://osv.dev/vulnerability/${encodeURIComponent(id)}`} target="_blank" rel="noopener noreferrer">{id}</a>
                </li>
              ))}
            </ul>
          )}
        </Section>
        <Section title="Next step">
          {m.ticket ? (
            <>
              <Note>Already tracked as a local SEC ticket.</Note>
              <div><Button variant="secondary" size="sm" onClick={() => onOpenTicket(m.ticket!.ticketId)}>Open {m.ticket.ticketId}</Button></div>
            </>
          ) : (
            <>
              <Note>
                To work on it in this workspace, run the command and pick <code className="font-mono">{nextKeys}</code>. It opens a local SEC ticket for <code className="font-mono">/triage-bug --advisory</code>.
              </Note>
              <CmdLine cmd={scanCmd} />
            </>
          )}
        </Section>
      </aside>
    </div>
  );
}

export function FixDialog({ model, onClose, onOpenDetail, onOpenTicket }: Props) {
  const [copied, setCopied] = useState('');
  const copyJira = async () => {
    if (!model?.jira) return;
    try {
      await navigator.clipboard.writeText(jiraMarkdown(model.jira));
      setCopied('Copied');
    } catch {
      setCopied('Copy failed');
    }
    setTimeout(() => setCopied(''), 1600);
  };
  const m = model;
  const where = m ? (m.lockfile ? ` · ${m.lockfile}` : m.path ? ` · ${m.path}` : '') : '';
  return (
    <Dialog open={Boolean(m)} onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="flex h-[88vh] max-w-5xl flex-col gap-4 p-5">
        {m && (
          <>
            <div className="flex flex-col gap-1 pr-8">
              <div className="flex flex-wrap items-center gap-2">
                <TierPill tier={m.tier} />
                {m.kind === 'batch' && <Badge variant="accent">Batch of {m.members.length}</Badge>}
                <DialogTitle className="min-w-0 flex-1 text-base">{m.title}</DialogTitle>
                {m.jira && <Button size="sm" onClick={copyJira}>{copied || 'Copy Jira ticket'}</Button>}
              </div>
              <DialogDescription>{m.repo} · run {m.run || ''}{where}</DialogDescription>
            </div>
            <Body m={m} onOpenDetail={onOpenDetail} onOpenTicket={onOpenTicket} />
          </>
        )}
      </DialogContent>
    </Dialog>
  );
}
