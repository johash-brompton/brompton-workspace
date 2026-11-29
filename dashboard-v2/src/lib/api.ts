/**
 * Shared dashboard API client (Lane A). Every lane talks to dashboard/server.mjs through this file.
 *
 * Mutating calls (POST, PUT, PATCH, DELETE) must carry the per-launch token in `X-Brommie-Token`
 * and a JSON content type, exactly as dashboard/public/api-token.js does for the current app.
 * The token comes from <meta name="brommie-token"> (the server injects it into its own index.html;
 * Vite injects it from .scratch/dashboard-token-<port> in dev). `/api/runs/authorise` also needs
 * `X-Brommie-Ship-Secret` from <meta name="brommie-ship-secret">, which only the production server
 * page carries (never on disk), so ship authorisation is not available under `npm run dashboard:v2`.
 */

const meta = (name: string) => document.querySelector<HTMLMetaElement>(`meta[name="${name}"]`)?.content || '';
const MUTATING = new Set(['POST', 'PUT', 'PATCH', 'DELETE']);

export class ApiError extends Error {
  status: number;
  body: unknown;
  constructor(status: number, message: string, body: unknown) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.body = body;
  }
}

export interface RequestOptions extends Omit<RequestInit, 'body' | 'method'> {
  /** Query-string params; undefined and null are skipped. */
  query?: Record<string, string | number | boolean | null | undefined>;
  /** Objects are JSON-encoded. Strings and FormData are sent as-is. */
  body?: unknown;
}

function buildUrl(path: string, query?: RequestOptions['query']) {
  if (!query) return path;
  const params = new URLSearchParams();
  for (const [k, v] of Object.entries(query)) if (v !== undefined && v !== null) params.set(k, String(v));
  const qs = params.toString();
  return qs ? `${path}${path.includes('?') ? '&' : '?'}${qs}` : path;
}

export async function request<T = unknown>(method: string, path: string, opts: RequestOptions = {}): Promise<T> {
  const { query, body, headers: extra, ...rest } = opts;
  const upper = method.toUpperCase();
  const headers = new Headers(extra);
  if (MUTATING.has(upper)) {
    headers.set('X-Brommie-Token', meta('brommie-token'));
    if (path.split('?')[0] === '/api/runs/authorise') headers.set('X-Brommie-Ship-Secret', meta('brommie-ship-secret'));
    if (!headers.has('Content-Type')) headers.set('Content-Type', 'application/json');
  }
  let payload: BodyInit | undefined;
  if (body !== undefined) {
    payload = typeof body === 'string' || body instanceof FormData ? body : JSON.stringify(body);
  } else if (MUTATING.has(upper) && headers.get('Content-Type')?.startsWith('application/json')) {
    payload = '{}';
  }
  const res = await fetch(buildUrl(path, query), { ...rest, method: upper, headers, body: payload });
  const text = await res.text();
  let data: unknown = text;
  try {
    data = text ? JSON.parse(text) : null;
  } catch {
    /* non-JSON response: keep text */
  }
  if (!res.ok) {
    const apiErr = data && typeof data === 'object' ? (data as { error?: unknown }).error : undefined;
    const msg: string = apiErr ? String(apiErr) : res.statusText || `HTTP ${res.status}`;
    throw new ApiError(res.status, msg, data);
  }
  return data as T;
}

export const api = {
  get: <T = unknown>(path: string, opts?: RequestOptions) => request<T>('GET', path, opts),
  post: <T = unknown>(path: string, body?: unknown, opts?: RequestOptions) => request<T>('POST', path, { ...opts, body }),
  put: <T = unknown>(path: string, body?: unknown, opts?: RequestOptions) => request<T>('PUT', path, { ...opts, body }),
  patch: <T = unknown>(path: string, body?: unknown, opts?: RequestOptions) => request<T>('PATCH', path, { ...opts, body }),
  del: <T = unknown>(path: string, opts?: RequestOptions) => request<T>('DELETE', path, opts),
};

/* ------------------------------------------------------------------ routes (server.mjs) */
/** Known routes. Response shapes are loose on purpose: lanes narrow them in their own folder. */
export const routes = {
  events: '/api/events', // SSE
  overview: '/api/overview',
  office: '/api/office',
  agents: '/api/agents',
  models: '/api/models',
  agentEvents: '/api/agent-events', // POST
  fallbackClear: '/api/fallback/clear', // POST
  runsAuthorise: '/api/runs/authorise', // POST (needs ship secret)
  runs: '/api/runs', // POST
  todos: '/api/todos', // + /api/todos/...
  tickets: '/api/tickets', // POST
  manualChecklist: '/api/manual-checklist', // PUT
  file: '/api/file', // GET ?path= , PUT
  search: '/api/search', // GET ?q=
  jiraStatus: '/api/jira/status',
  jiraSync: '/api/jira/sync', // POST
  prs: '/api/prs',
  security: '/api/security',
  galaxy: '/api/galaxy',
  galaxyWorkflow: '/api/galaxy/workflow',
  galaxyWorkflowTickets: '/api/galaxy/workflow/tickets',
  galaxyTickets: '/api/galaxy/tickets',
  chats: '/api/chats', // + /api/chats/... (loopback only)
  chatsStream: '/api/chats/stream', // SSE
} as const;

/* ------------------------------------------------------------------ shared loose types */
export type TicketStatus =
  | 'REFINING' | 'BLOCKED_ON_PO' | 'READY_FOR_TECH_SPEC' | 'READY_TO_IMPLEMENT' | 'IN_REVIEW' | 'DONE' | 'CLOSED';

export interface Overview {
  [key: string]: unknown;
}

/* ------------------------------------------------------------------ SSE */
export interface SseHandle {
  close(): void;
  readonly source: EventSource;
}

export interface SseOptions {
  /** Called for the default (unnamed) message event, with parsed JSON when possible. */
  onMessage?: (data: unknown, ev: MessageEvent) => void;
  /** Named events, e.g. { connected: fn }. */
  events?: Record<string, (data: unknown, ev: MessageEvent) => void>;
  onOpen?: () => void;
  onError?: (ev: Event) => void;
}

function parse(raw: string): unknown {
  try {
    return JSON.parse(raw);
  } catch {
    return raw;
  }
}

/** Opens an EventSource. It reconnects by itself; listen for `connected` events to catch up. Call close() on unmount. */
export function openSse(path: string, opts: SseOptions = {}): SseHandle {
  const source = new EventSource(path);
  if (opts.onOpen) source.onopen = opts.onOpen;
  if (opts.onError) source.onerror = opts.onError;
  if (opts.onMessage) source.onmessage = (ev) => opts.onMessage!(parse(ev.data), ev);
  for (const [name, fn] of Object.entries(opts.events || {})) {
    source.addEventListener(name, (ev) => fn(parse((ev as MessageEvent).data), ev as MessageEvent));
  }
  return { close: () => source.close(), source };
}

export const openEvents = (opts?: SseOptions) => openSse(routes.events, opts);
export const openChatStream = (opts?: SseOptions) => openSse(routes.chatsStream, opts);
