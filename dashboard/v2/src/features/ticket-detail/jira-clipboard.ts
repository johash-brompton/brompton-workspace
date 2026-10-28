function escapeHtml(value: string): string {
  return String(value)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
}

function inline(value: string): string {
  const codes: string[] = []
  const tokenised = String(value).replace(/`([^`]+)`/g, (_match, code: string) => {
    const token = `@@CODE${codes.length}@@`
    codes.push(`<code>${escapeHtml(code)}</code>`)
    return token
  })
  let html = escapeHtml(tokenised)
  html = html.replace(/\[([^\]]+)\]\((https?:\/\/[^\s)]+)\)/g, (_match, label: string, href: string) => {
    return `<a href="${href}">${label}</a>`
  })
  html = html.replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>')
  html = html.replace(/\*([^*\n]+)\*/g, '<em>$1</em>')
  return html.replace(/@@CODE(\d+)@@/g, (_match, index: string) => codes[Number(index)] || '')
}

function renderList(items: { depth: number; text: string }[]): string {
  function renderFrom(index: number, depth: number): { html: string; index: number } {
    let html = '<ul>'
    while (index < items.length && items[index].depth >= depth) {
      const current = items[index]
      index += 1
      let inner = inline(current.text)
      if (index < items.length && items[index].depth > current.depth) {
        const nested = renderFrom(index, current.depth + 1)
        inner += nested.html
        index = nested.index
      }
      html += `<li>${inner}</li>`
    }
    html += '</ul>'
    return { html, index }
  }
  return renderFrom(0, items[0].depth).html
}

export function markdownToJiraHtml(markdown = ''): string {
  const lines = String(markdown).replace(/\r\n/g, '\n').split('\n')
  const parts: string[] = []
  let index = 0

  while (index < lines.length) {
    const line = lines[index]
    const trimmed = line.trim()
    if (!trimmed) {
      index += 1
      continue
    }

    if (trimmed.startsWith('```')) {
      const body: string[] = []
      index += 1
      while (index < lines.length && !lines[index].trim().startsWith('```')) {
        body.push(lines[index])
        index += 1
      }
      if (index < lines.length) index += 1
      parts.push(`<pre><code>${escapeHtml(body.join('\n'))}</code></pre>`)
      continue
    }

    if (/^---+$/.test(trimmed)) {
      parts.push('<hr>')
      index += 1
      continue
    }

    const heading = trimmed.match(/^(#{1,3})\s+(.+)$/)
    if (heading) {
      parts.push(`<h${heading[1].length}>${inline(heading[2])}</h${heading[1].length}>`)
      index += 1
      continue
    }

    if (/^[ \t]*[-*]\s+/.test(line)) {
      const items: { depth: number; text: string }[] = []
      while (index < lines.length && /^[ \t]*[-*]\s+/.test(lines[index])) {
        const match = lines[index].match(/^([ \t]*)[-*]\s+(.*)$/)
        const indent = (match?.[1] ?? '').replace(/\t/g, '  ').length
        items.push({ depth: Math.floor(indent / 2), text: match?.[2] ?? '' })
        index += 1
      }
      parts.push(renderList(items))
      continue
    }

    const paragraph: string[] = []
    while (index < lines.length) {
      const current = lines[index]
      const currentTrimmed = current.trim()
      if (
        !currentTrimmed ||
        currentTrimmed.startsWith('```') ||
        /^---+$/.test(currentTrimmed) ||
        /^#{1,3}\s+/.test(currentTrimmed) ||
        /^[ \t]*[-*]\s+/.test(current)
      ) {
        break
      }
      paragraph.push(currentTrimmed)
      index += 1
    }
    parts.push(`<p>${inline(paragraph.join(' '))}</p>`)
  }

  return `<div>${parts.join('')}</div>`
}

export function jiraClipboardPayload(markdown = ''): { html: string; plain: string } {
  const plain = String(markdown).replace(/\r\n/g, '\n').trim()
  return { html: markdownToJiraHtml(plain), plain }
}

type ClipboardDeps = {
  clipboard?: Pick<Clipboard, 'write' | 'writeText'>
  ClipboardItem?: typeof ClipboardItem
}

export async function copyJiraTechnicalAnalysis(markdown: string, deps: ClipboardDeps = {}): Promise<'rich' | 'plain'> {
  const { html, plain } = jiraClipboardPayload(markdown)
  const clipboard = deps.clipboard
  const ClipboardItemImpl = deps.ClipboardItem
  if (clipboard?.write && ClipboardItemImpl) {
    try {
      await clipboard.write([
        new ClipboardItemImpl({
          'text/html': new Blob([html], { type: 'text/html' }),
          'text/plain': new Blob([plain], { type: 'text/plain' }),
        }),
      ])
      return 'rich'
    } catch {
      // The browser refused the rich payload. Try plain text next.
    }
  }
  if (clipboard?.writeText) {
    await clipboard.writeText(plain)
    return 'plain'
  }
  throw new Error('clipboard unavailable')
}
