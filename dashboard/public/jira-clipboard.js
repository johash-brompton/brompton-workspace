// Converts the Jira Technical Analysis markdown fence into clipboard payloads.
// The HTML is a small safe subset so Jira's rich-text field keeps headings,
// dividers, nested lists, bold, code, and links. Plain text stays the fallback.

function escapeHtml(value) {
  return String(value)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function inline(value) {
  const codes = [];
  const tokenised = String(value).replace(/`([^`]+)`/g, (_match, code) => {
    const token = `@@CODE${codes.length}@@`;
    codes.push(`<code>${escapeHtml(code)}</code>`);
    return token;
  });
  let html = escapeHtml(tokenised);
  html = html.replace(/\[([^\]]+)\]\((https?:\/\/[^\s)]+)\)/g, (_match, label, href) => {
    return `<a href="${href}">${label}</a>`;
  });
  html = html.replace(/\*\*([^*]+)\*\*/g, "<strong>$1</strong>");
  html = html.replace(/\*([^*\n]+)\*/g, "<em>$1</em>");
  return html.replace(/@@CODE(\d+)@@/g, (_match, index) => codes[Number(index)] || "");
}

function renderList(items) {
  function renderFrom(index, depth) {
    let html = "<ul>";
    while (index < items.length && items[index].depth >= depth) {
      const current = items[index];
      index += 1;
      let inner = inline(current.text);
      if (index < items.length && items[index].depth > current.depth) {
        const nested = renderFrom(index, current.depth + 1);
        inner += nested.html;
        index = nested.index;
      }
      html += `<li>${inner}</li>`;
    }
    html += "</ul>";
    return { html, index };
  }
  return renderFrom(0, items[0].depth).html;
}

export function markdownToJiraHtml(markdown = "") {
  const lines = String(markdown).replace(/\r\n/g, "\n").split("\n");
  const parts = [];
  let index = 0;

  while (index < lines.length) {
    const line = lines[index];
    const trimmed = line.trim();
    if (!trimmed) {
      index += 1;
      continue;
    }

    if (trimmed.startsWith("```")) {
      const body = [];
      index += 1;
      while (index < lines.length && !lines[index].trim().startsWith("```")) {
        body.push(lines[index]);
        index += 1;
      }
      if (index < lines.length) index += 1;
      parts.push(`<pre><code>${escapeHtml(body.join("\n"))}</code></pre>`);
      continue;
    }

    if (/^---+$/.test(trimmed)) {
      parts.push("<hr>");
      index += 1;
      continue;
    }

    const heading = trimmed.match(/^(#{1,3})\s+(.+)$/);
    if (heading) {
      parts.push(`<h${heading[1].length}>${inline(heading[2])}</h${heading[1].length}>`);
      index += 1;
      continue;
    }

    if (/^[ \t]*[-*]\s+/.test(line)) {
      const items = [];
      while (index < lines.length && /^[ \t]*[-*]\s+/.test(lines[index])) {
        const match = lines[index].match(/^([ \t]*)[-*]\s+(.*)$/);
        const indent = match[1].replace(/\t/g, "  ").length;
        items.push({ depth: Math.floor(indent / 2), text: match[2] });
        index += 1;
      }
      parts.push(renderList(items));
      continue;
    }

    const paragraph = [];
    while (index < lines.length) {
      const current = lines[index];
      const currentTrimmed = current.trim();
      if (
        !currentTrimmed ||
        currentTrimmed.startsWith("```") ||
        /^---+$/.test(currentTrimmed) ||
        /^#{1,3}\s+/.test(currentTrimmed) ||
        /^[ \t]*[-*]\s+/.test(current)
      ) {
        break;
      }
      paragraph.push(currentTrimmed);
      index += 1;
    }
    parts.push(`<p>${inline(paragraph.join(" "))}</p>`);
  }

  return `<div>${parts.join("")}</div>`;
}

export function jiraClipboardPayload(markdown = "") {
  const plain = String(markdown).replace(/\r\n/g, "\n").trim();
  return { html: markdownToJiraHtml(plain), plain };
}

export async function copyJiraTechnicalAnalysis(markdown, deps = {}) {
  const { html, plain } = jiraClipboardPayload(markdown);
  const clipboard = deps.clipboard;
  const ClipboardItemImpl = deps.ClipboardItem;
  if (clipboard?.write && ClipboardItemImpl) {
    try {
      await clipboard.write([
        new ClipboardItemImpl({
          "text/html": new Blob([html], { type: "text/html" }),
          "text/plain": new Blob([plain], { type: "text/plain" }),
        }),
      ]);
      return "rich";
    } catch {
      // The browser refused the rich payload. Try plain text next.
    }
  }
  if (clipboard?.writeText) {
    try {
      await clipboard.writeText(plain);
      return "plain";
    } catch {
      // Fall through to the caller-supplied plain-text writer.
    }
  }
  if (deps.writePlain) {
    await deps.writePlain(plain);
    return "plain";
  }
  throw new Error("clipboard unavailable");
}
