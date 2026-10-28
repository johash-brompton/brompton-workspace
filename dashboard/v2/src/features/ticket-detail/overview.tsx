import { useState, type ReactNode } from 'react'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { MarkdownView } from '@/components/markdown/MarkdownView'
import {
  BUCKETS,
  bucketEdgeClass,
  bucketTone,
  preambleText,
  type BriefStructured,
  type BucketKey,
  type RequirementFilter,
} from './model'

function Disclosure({
  summary,
  className,
  summaryClassName,
  defaultOpen = false,
  children,
}: {
  summary: ReactNode
  className?: string
  summaryClassName: string
  defaultOpen?: boolean
  children: ReactNode
}) {
  const [open, setOpen] = useState(defaultOpen)
  return (
    <details className={className} open={open} onToggle={(event) => setOpen(event.currentTarget.open)}>
      <summary className={summaryClassName}>{summary}</summary>
      {open ? children : null}
    </details>
  )
}

function ShortMarkdown({ text }: { text: string }) {
  if (!text.trim()) return <p className="text-[13px] leading-[1.45] text-secondary">None recorded.</p>
  return <MarkdownView text={text} measure={false} compact />
}

function BucketCard({
  bucketKey,
  title,
  hint,
  count,
  body,
  openPoCount,
  onOpenPo,
}: {
  bucketKey: BucketKey
  title: string
  hint: string
  count: number
  body: string
  openPoCount: number
  onOpenPo: () => void
}) {
  return (
    <section
      className={`flex h-full min-w-0 flex-col border-x border-b border-line border-t-2 bg-surface p-3 shadow-none ${bucketEdgeClass(bucketKey)}`}
      aria-label={title}
    >
      <header className="flex items-start justify-between gap-2">
        <h4 className="text-[14px] font-semibold leading-snug text-ink">{title}</h4>
        <Badge variant={bucketTone(bucketKey, count)}>{count}</Badge>
      </header>
      <p className="mt-1 text-[12px] leading-snug text-muted">{hint}</p>
      <Disclosure
        className="mt-2"
        summaryClassName="cursor-pointer text-[12px] font-medium text-muted"
        summary={count > 0 ? 'Show items' : 'Nothing here'}
        defaultOpen={count > 0 && bucketKey !== 'A'}
      >
        <div className="mt-2 max-h-[340px] overflow-y-auto">
          <MarkdownView text={body || 'None'} measure={false} compact />
        </div>
      </Disclosure>
      {bucketKey !== 'A' && openPoCount > 0 ? (
        <div className="mt-auto pt-3">
          <Button type="button" variant="secondary" size="sm" className="shadow-none" onClick={onOpenPo}>
            Open PO questions ({openPoCount})
          </Button>
        </div>
      ) : null}
    </section>
  )
}

function RequirementCards({
  rows,
  isBug,
  filter,
  onFilter,
}: {
  rows: NonNullable<BriefStructured['matrixRows']>
  isBug: boolean
  filter: RequirementFilter
  onFilter: (next: RequirementFilter) => void
}) {
  const blocked = rows.filter((row) => row.statusColor === 'RED').length
  const ready = rows.length - blocked
  const visible = rows.filter((row) => filter === 'ALL' || row.statusColor === filter)
  const headings = isBug
    ? ['Observed failure', 'Codebase reality and root cause', 'Proposed fix or fallback']
    : ['Requested (ticket text)', 'Codebase reality (verified)', 'Working fallback (provisional)']
  const chips: { key: RequirementFilter; label: string; count: number }[] = [
    { key: 'ALL', label: 'All', count: rows.length },
    { key: 'RED', label: 'Blocked', count: blocked },
    { key: 'GREEN', label: 'Ready', count: ready },
  ]

  return (
    <section className="mt-5" aria-labelledby="requirements-heading">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <h3 id="requirements-heading" className="text-[14px] font-semibold text-ink">
          {isBug ? 'Root cause and fix matrix' : 'Requirements and feasibility'}
        </h3>
        <div className="flex flex-wrap gap-1" role="group" aria-label="Filter requirements">
          {chips.map((chip) => (
            <button
              key={chip.key}
              type="button"
              aria-pressed={filter === chip.key}
              className={`border-0 bg-transparent px-2 py-1 text-[13px] shadow-none hover:bg-transparent ${
                filter === chip.key ? 'font-semibold text-ink' : 'font-normal text-secondary hover:text-ink'
              }`}
              onClick={() => onFilter(chip.key)}
            >
              {chip.label} <span className="text-muted">{chip.count}</span>
            </button>
          ))}
        </div>
      </div>
      <div className="flex flex-col gap-2.5">
        {visible.length === 0 ? (
          <p className="px-3 py-6 text-[13px] text-secondary">No requirements match this filter.</p>
        ) : (
          visible.map((row, index) => {
            const blockedRow = row.statusColor === 'RED'
            const cells = [row.requestedBehavior, row.codebaseReality, row.workingFallback]
            return (
              <article key={`${row.id}-${index}`} className="@container border border-line bg-surface p-3 shadow-none">
                <header className="mb-3 flex items-center gap-2">
                  <span className="font-mono text-[12.5px] font-semibold text-ink">{row.id}</span>
                  <Badge variant={blockedRow ? 'red' : 'green'}>{blockedRow ? 'Blocked' : 'Ready'}</Badge>
                </header>
                <div className="grid grid-cols-1 gap-3 @min-[36rem]:grid-cols-3">
                  {cells.map((cell, cellIndex) => (
                    <div key={headings[cellIndex]} className="min-w-0">
                      <h4 className="mb-1 text-[12px] font-medium leading-snug text-muted">{headings[cellIndex]}</h4>
                      <ShortMarkdown text={cell || ''} />
                    </div>
                  ))}
                </div>
                <Disclosure
                  className="mt-3 border-t border-line-subtle pt-2"
                  summaryClassName="cursor-pointer text-[12px] font-medium text-muted"
                  summary="Feasibility and blast radius"
                >
                    <div className="grid grid-cols-1 gap-3 pt-2 @min-[36rem]:grid-cols-2">
                      <div className="min-w-0">
                        <h4 className="mb-1 text-[12px] font-medium leading-snug text-muted">Feasibility</h4>
                        <ShortMarkdown text={row.technicalFeasibility || ''} />
                      </div>
                      <div className="min-w-0">
                        <h4 className="mb-1 text-[12px] font-medium leading-snug text-muted">Blast radius and shared callers</h4>
                        <ShortMarkdown text={row.blastRadius || ''} />
                      </div>
                    </div>
                </Disclosure>
              </article>
            )
          })
        )}
      </div>
    </section>
  )
}

function DefendSection({ brief, isBug }: { brief: BriefStructured; isBug: boolean }) {
  const defend = brief.defendability
  const pairs = defend?.qaPairs ?? []
  if (!defend?.pitch30s && !defend?.ponytailPath && pairs.length === 0) return null
  return (
    <section className="mt-5" aria-labelledby="defend-heading">
      <h3 id="defend-heading" className="mb-3 text-[14px] font-semibold text-ink">
        {isBug ? 'How to defend this triage' : 'How to defend this in refinement'}
      </h3>
      <div className="@container">
        <div className="grid grid-cols-1 gap-3 @min-[36rem]:grid-cols-2">
          <div className="min-w-0 border border-line-subtle bg-elevated p-3 shadow-none">
            <h4 className="mb-2 text-[13px] font-semibold text-ink">
              {isBug ? '30-second triage pitch' : '30-second pitch'}
            </h4>
            <MarkdownView text={defend?.pitch30s || 'Not populated yet.'} measure={false} compact />
          </div>
          <div className="min-w-0 border border-line-subtle bg-elevated p-3 shadow-none">
            <h4 className="mb-2 text-[13px] font-semibold text-ink">
              {isBug ? 'Why this fix is surgical' : 'Why this design is the simplest'}
            </h4>
            <MarkdownView text={defend?.ponytailPath || 'Not populated yet.'} measure={false} compact />
          </div>
        </div>
      </div>
      {pairs.length > 0 ? (
        <div className="mt-3">
          <h4 className="mb-2 text-[13px] font-semibold text-secondary">Likely questions and your answers</h4>
          <div className="flex flex-col gap-1.5">
            {pairs.map((pair, index) => (
              <Disclosure
                key={`${pair.question}-${index}`}
                className="border border-line-subtle px-3 py-2"
                summaryClassName="cursor-pointer text-[13px] font-medium text-ink"
                summary={pair.question}
              >
                <div className="pt-2">
                  <MarkdownView text={pair.answer || ''} />
                </div>
              </Disclosure>
            ))}
          </div>
        </div>
      ) : null}
    </section>
  )
}

function RawBrief({ text }: { text: string }) {
  return (
    <Disclosure
      className="mt-4 border border-line-subtle bg-elevated"
      summaryClassName="cursor-pointer px-3.5 py-2 text-[12px] font-medium text-muted"
      summary="View raw brief.md"
    >
      <div className="px-3.5 pb-3">
        <MarkdownView text={text} />
      </div>
    </Disclosure>
  )
}

export function OverviewBody({
  brief,
  rawBrief,
  isBug,
  openPoCount,
  filter,
  onFilter,
  onOpenPo,
}: {
  brief: BriefStructured
  rawBrief: string
  isBug: boolean
  openPoCount: number
  filter: RequirementFilter
  onFilter: (next: RequirementFilter) => void
  onOpenPo: () => void
}) {
  const copy = isBug ? BUCKETS.bug : BUCKETS.story
  const triage = brief.triage
  const counts = triage?.counts
  const buckets: { key: BucketKey; body: string }[] = [
    { key: 'A', body: triage?.bucketA || '' },
    { key: 'B', body: triage?.bucketB || '' },
    { key: 'C', body: triage?.bucketC || '' },
  ]
  const preamble = preambleText(brief.preamble)
  const rows = brief.matrixRows ?? []

  return (
    <div>
      {preamble ? (
        <Disclosure
          className="mb-4 border border-line-subtle bg-elevated"
          summaryClassName="cursor-pointer px-3.5 py-2 text-[12px] font-medium text-muted"
          summary="Brief status and sources"
        >
          <div className="px-3.5 pb-3">
            <MarkdownView text={preamble} />
          </div>
        </Disclosure>
      ) : null}

      <section aria-labelledby="triage-heading">
        <h3 id="triage-heading" className="mb-3 text-[14px] font-semibold text-ink">
          {isBug ? 'Bug triage buckets' : 'Question triage'}
        </h3>
        <div className="@container">
          <div className="grid grid-cols-1 items-stretch gap-3 @min-[36rem]:grid-cols-3">
          {buckets.map((bucket) => (
            <BucketCard
              key={bucket.key}
              bucketKey={bucket.key}
              title={copy[bucket.key].title}
              hint={copy[bucket.key].hint}
              count={counts?.[bucket.key] ?? 0}
              body={bucket.body}
              openPoCount={openPoCount}
              onOpenPo={onOpenPo}
            />
          ))}
          </div>
        </div>
      </section>

      {rows.length > 0 ? (
        <RequirementCards rows={rows} isBug={isBug} filter={filter} onFilter={onFilter} />
      ) : null}
      <DefendSection brief={brief} isBug={isBug} />

      {brief.walkthrough ? (
        <section className="mt-5">
          <Disclosure
            className="border border-line-subtle"
            summaryClassName="cursor-pointer px-3 py-2 text-[14px] font-semibold text-ink"
            summary={isBug ? 'Bug walkthrough and probable root cause' : 'Plain-English walkthrough'}
            defaultOpen
          >
            <div className="px-3 pb-3">
              <MarkdownView text={brief.walkthrough} />
            </div>
          </Disclosure>
        </section>
      ) : null}

      {brief.trailing ? (
        <section className="mt-3">
          <Disclosure
            className="border border-line-subtle"
            summaryClassName="cursor-pointer px-3 py-2 text-[14px] font-semibold text-ink"
            summary="Additional sections"
          >
            <div className="px-3 pb-3">
              <MarkdownView text={brief.trailing} />
            </div>
          </Disclosure>
        </section>
      ) : null}

      <RawBrief text={rawBrief} />
    </div>
  )
}
