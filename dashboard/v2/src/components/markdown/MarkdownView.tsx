import { Children, isValidElement, useEffect, useId, useRef, useState, type ComponentProps, type MouseEvent, type ReactNode } from 'react'
import ReactMarkdown, { type Components } from 'react-markdown'
import remarkGfm from 'remark-gfm'
import { Button } from '@/components/ui/button'
import { cn } from '@/lib/utils'

function tagFourBacktickFences(source: string): string {
  return source.replace(/````([^\r\n`]*)\r?\n([\s\S]*?)````/g, (_match, info: string, body: string) => {
    const lang = String(info || '').trim().split(/\s+/)[0] || 'markdown'
    const safe = lang.replace(/[^\w.+#-]/g, '') || 'markdown'
    const trimmed = String(body).replace(/\n$/, '')
    return '````copyblock__' + safe + '\n' + trimmed + '\n````\n'
  })
}

function nodeText(value: ReactNode): string {
  if (typeof value === 'string') return value.replace(/\n$/, '')
  if (typeof value === 'number') return String(value)
  if (Array.isArray(value)) return value.map((item) => nodeText(item)).join('')
  return ''
}

function fenceInfo(className?: string): { mode: 'mermaid' | 'card'; language: string } {
  const match = /language-([^\s]+)/.exec(className ?? '')
  const token = match?.[1]
  if (!token) return { mode: 'card', language: 'code' }
  if (token.startsWith('copyblock__')) {
    return { mode: 'card', language: token.slice('copyblock__'.length) || 'markdown' }
  }
  if (token.toLowerCase() === 'mermaid') return { mode: 'mermaid', language: 'mermaid' }
  return { mode: 'card', language: token }
}

function CodeCard({ language, text }: { language: string; text: string }) {
  const [label, setLabel] = useState('Copy')

  async function copy() {
    try {
      await navigator.clipboard.writeText(text)
      setLabel('Copied')
    } catch {
      setLabel('Copy failed')
    }
    window.setTimeout(() => setLabel('Copy'), 1500)
  }

  return (
    <div className="my-3 overflow-hidden border border-line bg-elevated shadow-none">
      <div className="flex h-8 items-center justify-between gap-2 border-b border-line-subtle px-3">
        <span className="text-[12px] text-muted">{language}</span>
        <Button type="button" variant="secondary" size="sm" className="shadow-none" onClick={() => void copy()}>
          {label}
        </Button>
      </div>
      <pre className="m-0 overflow-x-auto bg-code p-3 font-mono text-[12.5px] leading-[1.45] text-ink shadow-none">
        <code className="bg-transparent font-mono text-[12.5px]">{text}</code>
      </pre>
    </div>
  )
}

function diagramTheme(): 'dark' | 'neutral' {
  return document.documentElement.dataset.theme === 'light' ? 'neutral' : 'dark'
}

function ticketIdFromNode(node: Element): string | null {
  const host = node.closest('.node') ?? node
  const fromId = (host.id || '').match(/BS_\d+/)
  if (fromId) return fromId[0].replace('_', '-')
  return (host.textContent ?? '').match(/BS-\d+/)?.[0] ?? null
}

export function MermaidBlock({
  source,
  onNodeClick,
  plain = false,
}: {
  source: string
  onNodeClick?: (ticketId: string) => void
  plain?: boolean
}) {
  const [svg, setSvg] = useState<string | null>(null)
  const [failed, setFailed] = useState(false)
  const [theme, setTheme] = useState<'dark' | 'neutral'>(diagramTheme)
  const sequence = useRef(0)
  const reactId = useId().replace(/:/g, '')

  useEffect(() => {
    const root = document.documentElement
    const sync = () => setTheme(diagramTheme())
    const observer = new MutationObserver(sync)
    observer.observe(root, { attributes: true, attributeFilter: ['data-theme'] })
    return () => observer.disconnect()
  }, [])

  useEffect(() => {
    let cancelled = false
    setFailed(false)
    setSvg(null)
    const id = `mmd${reactId}${sequence.current++}`
    void import('mermaid')
      .then((mod) => {
        const mermaid = mod.default
        mermaid.initialize({ startOnLoad: false, securityLevel: 'strict', theme })
        return mermaid.render(id, source)
      })
      .then((result) => {
        if (cancelled) return
        if (!result.svg) {
          setFailed(true)
          return
        }
        setSvg(result.svg)
      })
      .catch(() => {
        if (!cancelled) setFailed(true)
      })
    return () => {
      cancelled = true
    }
  }, [source, theme, reactId])

  function onClick(event: MouseEvent<HTMLDivElement>) {
    if (!onNodeClick) return
    const target = event.target
    if (!(target instanceof Element)) return
    const ticketId = ticketIdFromNode(target)
    if (ticketId) onNodeClick(ticketId)
  }

  if (failed) return <CodeCard language="mermaid" text={source} />
  return (
    <div
      className={
        plain
          ? 'min-h-12 overflow-x-auto [&_svg]:h-auto [&_svg]:max-w-none'
          : 'my-3 min-h-12 overflow-x-auto border border-line bg-code p-3 shadow-none [&_svg]:h-auto [&_svg]:max-w-full'
      }
      onClick={onNodeClick ? onClick : undefined}
    >
      {svg ? (
        <div dangerouslySetInnerHTML={{ __html: svg }} />
      ) : (
        <p className="text-[12px] leading-normal text-muted">Rendering diagram…</p>
      )}
    </div>
  )
}

function FencedBlock({ className, text }: { className?: string; text: string }) {
  const info = fenceInfo(className)
  if (info.mode === 'mermaid') return <MermaidBlock source={text} />
  return <CodeCard language={info.language} text={text} />
}

function MarkdownPre({ children }: ComponentProps<'pre'>) {
  const child = Children.toArray(children)[0]
  if (isValidElement<{ className?: string; children?: ReactNode }>(child)) {
    return <FencedBlock className={child.props.className} text={nodeText(child.props.children)} />
  }
  return (
    <pre className="my-3 overflow-x-auto border border-line bg-code p-3 font-mono text-[12.5px] leading-[1.45] text-ink shadow-none">
      <code className="bg-transparent font-mono text-[12.5px]">{children}</code>
    </pre>
  )
}

function MarkdownLink({ href, children }: ComponentProps<'a'>) {
  const external = typeof href === 'string' && /^https?:\/\//.test(href)
  return (
    <a
      href={href}
      className="text-accent underline underline-offset-2"
      {...(external ? { target: '_blank', rel: 'noopener noreferrer' } : {})}
    >
      {children}
    </a>
  )
}

const components: Components = {
  a: MarkdownLink,
  pre: MarkdownPre,
  code({ className, children }) {
    if (className) return <code className={className}>{children}</code>
    return <code className="bg-code px-1 font-mono text-[0.92em] text-ink">{children}</code>
  },
  h1({ children }) {
    return <h1 className="mb-2 mt-4 text-[16px] font-semibold leading-snug">{children}</h1>
  },
  h2({ children }) {
    return <h2 className="mb-2 mt-4 text-[15px] font-semibold leading-snug">{children}</h2>
  },
  h3({ children }) {
    return <h3 className="mb-1.5 mt-3 text-[14px] font-semibold leading-snug">{children}</h3>
  },
  h4({ children }) {
    return <h4 className="mb-1.5 mt-3 text-[13px] font-semibold leading-snug">{children}</h4>
  },
  h5({ children }) {
    return <h5 className="mb-1 mt-3 text-[13px] font-semibold">{children}</h5>
  },
  h6({ children }) {
    return <h6 className="mb-1 mt-3 text-[13px] font-semibold">{children}</h6>
  },
  p({ children }) {
    return <p className="my-2">{children}</p>
  },
  ul({ children }) {
    return <ul className="my-2 list-disc pl-5">{children}</ul>
  },
  ol({ children }) {
    return <ol className="my-2 list-decimal pl-5">{children}</ol>
  },
  blockquote({ children }) {
    return <blockquote className="my-2 border-l border-line pl-3 text-secondary">{children}</blockquote>
  },
  hr() {
    return <hr className="my-4 border-0 border-t border-line" />
  },
  table({ children }) {
    return (
      <div className="my-3 overflow-x-auto">
        <table className="w-full border-collapse text-[13px]">{children}</table>
      </div>
    )
  },
  th({ children }) {
    return <th className="border border-line bg-elevated px-2 py-1 text-left font-semibold">{children}</th>
  },
  td({ children }) {
    return <td className="border border-line px-2 py-1 align-top">{children}</td>
  },
}

export function MarkdownView({
  text,
  measure = true,
  compact = false,
}: {
  text: string
  measure?: boolean
  compact?: boolean
}) {
  const source = text ?? ''
  return (
    <article
      className={cn(
        'break-words text-ink shadow-none [&>*:first-child]:mt-0 [&>*:last-child]:mb-0',
        measure ? 'max-w-[72ch]' : 'max-w-none',
        compact
          ? 'text-[13px] leading-[1.45] [&_h1]:mt-2 [&_h1]:mb-1 [&_h1]:text-[14px] [&_h2]:mt-2 [&_h2]:mb-1 [&_h2]:text-[13px] [&_h3]:mt-2 [&_h3]:text-[13px] [&_h4]:mt-2 [&_h4]:text-[13px] [&_p]:my-1 [&_ul]:my-1 [&_ol]:my-1'
          : 'text-[14px] leading-[1.55]',
      )}
    >
      {source.trim() ? (
        <ReactMarkdown remarkPlugins={[remarkGfm]} components={components}>
          {tagFourBacktickFences(source)}
        </ReactMarkdown>
      ) : (
        <p className="py-4 text-[14px] text-secondary">No content available.</p>
      )}
    </article>
  )
}
