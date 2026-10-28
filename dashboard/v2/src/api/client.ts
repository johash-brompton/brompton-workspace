import type {
  ArtifactKey,
  Overview,
  SearchHit,
  TicketType,
  TodoTask,
} from '@/api/types'

type FileBody = { relPath: string; content: string; immutable: boolean }

function token(): string {
  return document.querySelector('meta[name="brommie-token"]')?.getAttribute('content') ?? ''
}

async function request<T>(url: string, init?: RequestInit): Promise<T> {
  const method = (init?.method ?? 'GET').toUpperCase()
  const headers = new Headers(init?.headers)
  if (method !== 'GET' && method !== 'HEAD') {
    headers.set('X-Brommie-Token', token())
  }
  if (init?.body != null && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json')
  }
  const response = await fetch(url, { ...init, headers })
  const text = await response.text()
  if (!response.ok) {
    throw new Error(text || `${response.status} ${response.statusText}`)
  }
  if (!text) return undefined as T
  return JSON.parse(text) as T
}

function ticketPath(ticketId: string): string {
  return `/api/tickets/${encodeURIComponent(ticketId)}`
}

export const api = {
  getOverview(): Promise<Overview> {
    return request('/api/overview')
  },

  patchManifest(ticketId: string, patch: Record<string, unknown>): Promise<unknown> {
    return request(`${ticketPath(ticketId)}/manifest`, {
      method: 'PATCH',
      body: JSON.stringify(patch),
    })
  },

  putArtifact(ticketId: string, key: ArtifactKey, content: string): Promise<unknown> {
    return request(`${ticketPath(ticketId)}/artifact/${key}`, {
      method: 'PUT',
      body: JSON.stringify({ content }),
    })
  },

  getFile(relPath: string): Promise<FileBody> {
    return request(`/api/file?path=${encodeURIComponent(relPath)}`)
  },

  putFile(relPath: string, content: string): Promise<unknown> {
    return request('/api/file', {
      method: 'PUT',
      body: JSON.stringify({ relPath, content }),
    })
  },

  search(q: string): Promise<{ query: string; results: SearchHit[] }> {
    return request(`/api/search?q=${encodeURIComponent(q)}`)
  },

  jiraStatus(): Promise<unknown> {
    return request('/api/jira/status')
  },

  jiraCheck(body: { ticketId?: string; force?: boolean }): Promise<unknown> {
    return request('/api/jira/check', {
      method: 'POST',
      body: JSON.stringify(body),
    })
  },

  acknowledgeJira(ticketId: string): Promise<unknown> {
    return request(`${ticketPath(ticketId)}/jira-sync/acknowledge`, {
      method: 'POST',
    })
  },

  createTicket(body: {
    ticketId: string
    title: string
    ticketType: TicketType
    parentEpicId?: string
    targetRepositories?: string[]
    recommendedModel?: string
    totalRequirements?: number
  }): Promise<unknown> {
    return request('/api/tickets', {
      method: 'POST',
      body: JSON.stringify(body),
    })
  },

  listTodos(): Promise<{ tasks: TodoTask[] }> {
    return request('/api/todos')
  },

  createTodo(body: Record<string, unknown>): Promise<unknown> {
    return request('/api/todos', {
      method: 'POST',
      body: JSON.stringify(body),
    })
  },

  patchTodo(id: string, patch: Record<string, unknown>): Promise<unknown> {
    return request(`/api/todos/${encodeURIComponent(id)}`, {
      method: 'PATCH',
      body: JSON.stringify(patch),
    })
  },

  deleteTodo(id: string): Promise<unknown> {
    return request(`/api/todos/${encodeURIComponent(id)}`, {
      method: 'DELETE',
    })
  },
}
