/**
 * Clipboard helpers (ported from dashboard/public/app.js copyToClipboard and jira-clipboard.js).
 * markdownToJiraHtml keeps headings, dividers, nested lists, bold, code and links when pasted into Jira's rich field.
 */

const esc = (v: unknown) =>
  String(v).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

function inline(value: string): string {
  const codes: string[] = [];
  const tokenised = String(value).replace(/`([^`]+)`/g, (_m, code) => {
    codes.push(`<code>${esc(code)}</code>`);
    return `@@CODE${codes.length - 1}@@`;
  });
  let html = esc(tokenised);
  html = html.replace(/\[([^\]]+)\]\((https?:\/\/[^\s)]+)\)/g, (_m, label, href) => `<a href="${href}">${label}</a>`);
  html = html.replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>');
  html = html.replace(/\*([^*\n]+)\*/g, '<em>$1</em>');
  return html.replace(/@@CODE(\d+)@@/g, (_m, i) => codes[Number(i)] || '');
}

interface ListItem {
  depth: number;
  text: string;
}
function renderList(items: ListItem[]): string {
  const from = (index: number, depth: number): { html: string; index: number } => {
    let html = '<ul>';
    while (index < items.length && items[index].depth >= depth) {
      const cur = items[index];
      index += 1;
      let inner = inline(cur.text);
      if (index < items.length && items[index].depth > cur.depth) {
        const nested = from(index, cur.depth + 1);
        inner += nested.html;
        index = nested.index;
      }
      html += `<li>${inner}</li>`;
    }
    return { html: `${html}</ul>`, index };
  };
  return from(0, items[0].depth).html;
}

export function markdownToJiraHtml(markdown = ''): string {
  const lines = String(markdown).replace(/\r\n/g, '\n').split('\n');
  const parts: string[] = [];
  let i = 0;
  while (i < lines.length) {
    const line = lines[i];
    const t = line.trim();
    if (!t) {
      i += 1;
      continue;
    }
    if (t.startsWith('```')) {
      const body: string[] = [];
      i += 1;
      while (i < lines.length && !lines[i].trim().startsWith('```')) body.push(lines[i++]);
      if (i < lines.length) i += 1;
      parts.push(`<pre><code>${esc(body.join('\n'))}</code></pre>`);
      continue;
    }
    if (/^---+$/.test(t)) {
      parts.push('<hr>');
      i += 1;
      continue;
    }
    const h = t.match(/^(#{1,3})\s+(.+)$/);
    if (h) {
      parts.push(`<h${h[1].length}>${inline(h[2])}</h${h[1].length}>`);
      i += 1;
      continue;
    }
    if (/^[ \t]*[-*]\s+/.test(line)) {
      const items: ListItem[] = [];
      while (i < lines.length && /^[ \t]*[-*]\s+/.test(lines[i])) {
        const m = lines[i].match(/^([ \t]*)[-*]\s+(.*)$/)!;
        items.push({ depth: Math.floor(m[1].replace(/\t/g, '  ').length / 2), text: m[2] });
        i += 1;
      }
      parts.push(renderList(items));
      continue;
    }
    const para: string[] = [];
    while (i < lines.length) {
      const cur = lines[i];
      const ct = cur.trim();
      if (!ct || ct.startsWith('```') || /^---+$/.test(ct) || /^#{1,3}\s+/.test(ct) || /^[ \t]*[-*]\s+/.test(cur)) break;
      para.push(ct);
      i += 1;
    }
    parts.push(`<p>${inline(para.join(' '))}</p>`);
  }
  return `<div>${parts.join('')}</div>`;
}

function legacyCopy(text: string) {
  const ta = document.createElement('textarea');
  ta.value = text;
  document.body.appendChild(ta);
  ta.select();
  document.execCommand('copy');
  ta.remove();
}

/** Plain-text copy with the execCommand fallback. Returns false when there was nothing to copy. */
export async function copyText(text: string | undefined | null): Promise<boolean> {
  if (!text) return false;
  try {
    await navigator.clipboard.writeText(text);
  } catch {
    legacyCopy(text);
  }
  return true;
}

/** Rich (HTML + plain) copy for the Jira Technical Analysis field. Returns 'rich' | 'plain' | null (nothing to copy). */
export async function copyJiraAnalysis(markdown: string | undefined | null): Promise<'rich' | 'plain' | null> {
  if (!markdown) return null;
  const plain = String(markdown).replace(/\r\n/g, '\n').trim();
  const html = markdownToJiraHtml(plain);
  const w = window as unknown as { ClipboardItem?: new (d: Record<string, Blob>) => ClipboardItem };
  if (navigator.clipboard?.write && w.ClipboardItem) {
    try {
      await navigator.clipboard.write([
        new w.ClipboardItem({ 'text/html': new Blob([html], { type: 'text/html' }), 'text/plain': new Blob([plain], { type: 'text/plain' }) }),
      ]);
      return 'rich';
    } catch {
      /* fall through to plain text */
    }
  }
  await copyText(plain);
  return 'plain';
}
