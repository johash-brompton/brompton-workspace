/** Pure helpers for wiki pages (ported from dashboard/public/app.js, knowledge-base view). */

export const WIKILINK_RE = /\[\[([^\]|#]+)(?:#[^\]|]*)?(?:\|([^\]]+))?\]\]/g;

export const CATEGORY_LABELS: Record<string, string> = {
  index: 'Index',
  log: 'Activity Log',
  architecture: 'Architecture',
  invariants: 'Invariants',
  domain: 'Domain Guide',
  decisions: 'Decision (ADR)',
  systems: 'System',
  tickets: 'Ticket note',
  raw: 'Reference',
  root: 'Guide',
};

export const CATEGORY_FILTERS: Array<[string, string]> = [
  ['ALL', 'All sections'],
  ['index', 'Index & activity log'],
  ['architecture', 'Architecture'],
  ['invariants', 'System invariants'],
  ['domain', 'Domain guides'],
  ['decisions', 'Decisions (ADRs)'],
  ['systems', 'Systems'],
  ['tickets', 'Ticket notes'],
  ['raw', 'Reference docs'],
];

export type WikiProps = Record<string, string | string[]>;

function propValue(v: string) {
  const t = String(v).trim().replace(/^(["'])(.*)\1$/, '$2');
  return t.replace(WIKILINK_RE, (_m, target: string, label?: string) => (label || target).trim());
}

export function splitFrontmatter(md = ''): { props: WikiProps | null; body: string } {
  const m = /^---\r?\n([\s\S]*?)\r?\n---(?:\r?\n|$)/.exec(md);
  if (!m) return { props: null, body: md };
  const props: WikiProps = {};
  let listKey: string | null = null;
  for (const line of m[1].split(/\r?\n/)) {
    const item = /^\s+-\s*(.*)$/.exec(line);
    if (item && listKey) {
      (props[listKey] as string[]).push(propValue(item[1]));
      continue;
    }
    const kv = /^([A-Za-z][\w-]*):\s*(.*)$/.exec(line);
    if (!kv) continue;
    listKey = kv[2] ? null : kv[1];
    const flow = /^\[(?!\[)(.*)\]$/.exec(kv[2].trim());
    if (!kv[2]) props[kv[1]] = [];
    else if (flow) props[kv[1]] = flow[1].split(',').map(propValue).filter(Boolean);
    else props[kv[1]] = propValue(kv[2]);
  }
  return { props, body: md.slice(m[0].length) };
}

/** Hides Obsidian %% comment lines and shows each [[wikilink]] as its name. */
export function bodyForReader(body = '') {
  return body
    .split(/\r?\n/)
    .filter((l) => !/^%%.*%%\s*$/.test(l))
    .join('\n')
    .replace(WIKILINK_RE, (_m, target: string, label?: string) => (label || target).trim());
}

export const PROP_ROWS: Array<[string, string]> = [
  ['Status', 'status'],
  ['Stage', 'stage'],
  ['Verified on', 'verifiedOn'],
  ['Verified commit', 'verifiedCommit'],
  ['Tickets', 'tickets'],
  ['Systems', 'systems'],
  ['Decisions', 'decisions'],
  ['Uses contracts from', 'providers'],
  ['Contracts used by', 'consumers'],
];

export function slug(text: string) {
  return text
    .toLowerCase()
    .replace(/[^\w\s-]/g, '')
    .trim()
    .replace(/\s+/g, '-');
}

/** Resolves a markdown link target against the page it sits in; returns a `.wiki/...` style path. */
export function resolveWikiLink(href: string, fromPath: string) {
  const clean = href.split('#')[0];
  if (!clean) return null;
  if (/^\.wiki\//.test(clean)) return clean;
  const baseParts = fromPath.split('/').slice(0, -1);
  const out = clean.startsWith('/') ? [] : [...baseParts];
  for (const part of clean.replace(/^\//, '').split('/')) {
    if (part === '..') out.pop();
    else if (part && part !== '.') out.push(part);
  }
  const joined = out.join('/');
  return joined.startsWith('.wiki/') ? joined : `.wiki/${clean.replace(/^(\.\.\/)+/, '')}`;
}
