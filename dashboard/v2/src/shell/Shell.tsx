import { Fragment } from 'react'
import type { FeatureModule, SectionId } from '@/api/types'
import { useWorkspace } from '@/api/workspace'
import { Button } from '@/components/ui/button'
import { TooltipProvider } from '@/components/ui/tooltip'
import { cn } from '@/lib/utils'
import { loadFeatures, navSections, slotFeatures } from '@/shell/features'

const features = loadFeatures()

function FeatureList({ items }: { items: FeatureModule[] }) {
  return (
    <>
      {items.map((feature) => {
        const Component = feature.Component
        return (
          <Fragment key={feature.id}>
            <Component />
          </Fragment>
        )
      })}
    </>
  )
}

function sectionCount(
  section: SectionId,
  tickets: number,
  wikiFiles: number,
  todoCount: number,
): number {
  if (section === 'tickets') return tickets
  if (section === 'wiki') return wikiFiles
  return todoCount
}

export function Shell() {
  const workspace = useWorkspace()
  const nav = navSections(features)
  const header = slotFeatures(features, 'header')
  const sidebar = slotFeatures(features, 'sidebar')
  const detail = slotFeatures(features, 'detail')
  const corner = slotFeatures(features, 'corner')
  const overlayFeature = workspace.overlay
    ? features.find((feature) => feature.slot === 'overlay' && feature.id === workspace.overlay?.id)
    : undefined
  const main = features.find((feature) => feature.slot === 'main' && feature.id === workspace.section)
  const ticketCount = workspace.overview?.tickets.length ?? 0
  const wikiCount = workspace.overview?.wiki.files.length ?? 0

  return (
    <TooltipProvider>
      <div className="flex h-screen flex-col overflow-hidden bg-app text-ink">
        <header className="flex h-[52px] shrink-0 items-center gap-4 border-b border-line bg-surface px-[18px]">
          <div className="flex shrink-0 items-center gap-2.5">
            <div
              className="grid size-7 place-items-center rounded-[6px] bg-accent text-[14px] font-extrabold text-white"
              aria-hidden="true"
            >
              B
            </div>
            <span className="text-[14.5px] font-bold">Brompton Workspace</span>
            <span
              className="inline-flex items-center gap-1.5 rounded-full bg-ready-soft px-1.5 py-px text-[11px] font-semibold text-ready"
              title="Automatically syncs with local files in .scratch/work/ and .wiki/"
            >
              <span className="size-[6px] rounded-full bg-ready" />
              {workspace.live ? 'Live' : 'Offline'}
            </span>
          </div>
          <nav role="tablist" aria-label="Workspace views" className="flex h-full items-center gap-1">
            {nav.map((item) => {
              const active = workspace.section === item.section
              const count = sectionCount(item.section, ticketCount, wikiCount, workspace.todoCount)
              return (
                <button
                  key={item.section}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  className={cn(
                    'inline-flex h-full items-center gap-2 border-b-2 bg-transparent px-3 text-[13px] font-semibold',
                    active ? 'border-accent text-ink' : 'border-transparent text-secondary hover:text-ink',
                  )}
                  onClick={() => workspace.showSection(item.section)}
                >
                  {item.label}
                  <span className="rounded-full border border-line bg-elevated px-1.5 py-px text-[11px] text-secondary">
                    {count}
                  </span>
                </button>
              )
            })}
          </nav>
          <div className="ml-auto flex h-8 min-w-0 items-center gap-2">
            <FeatureList items={header} />
            <Button
              type="button"
              variant="secondary"
              className="h-8 shrink-0 px-3"
              aria-label={workspace.theme === 'dark' ? 'Switch to light theme' : 'Switch to dark theme'}
              onClick={() => workspace.setTheme(workspace.theme === 'dark' ? 'light' : 'dark')}
            >
              Theme
            </Button>
          </div>
        </header>
        <div className="min-h-0 flex-1">
          {workspace.section === 'tickets' ? (
            <div className="grid h-full grid-cols-[396px_minmax(0,1fr)]">
              <aside className="min-h-0 overflow-hidden border-r border-line bg-surface">
                <FeatureList items={sidebar} />
              </aside>
              <section className="min-h-0 overflow-hidden">
                <FeatureList items={detail} />
              </section>
            </div>
          ) : (
            <div className="h-full min-h-0 overflow-hidden">
              {main ? <FeatureList items={[main]} /> : null}
            </div>
          )}
        </div>
        {corner.length > 0 ? (
          <div className="pointer-events-none fixed right-4 bottom-4 z-30 w-[260px]">
            <div className="pointer-events-auto">
              <FeatureList items={corner} />
            </div>
          </div>
        ) : null}
        {workspace.overlay && overlayFeature ? (
          <div
            className="fixed inset-0 z-40 flex items-center justify-center bg-black/70 p-6"
            onClick={(event) => {
              if (event.target === event.currentTarget) workspace.closeOverlay()
            }}
          >
            <div
              className="flex h-[min(860px,92vh)] w-[min(1100px,96vw)] min-h-0 flex-col border border-line bg-surface"
              onClick={(event) => event.stopPropagation()}
            >
              <FeatureList items={[overlayFeature]} />
            </div>
          </div>
        ) : null}
      </div>
    </TooltipProvider>
  )
}
