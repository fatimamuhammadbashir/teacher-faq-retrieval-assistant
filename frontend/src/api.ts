import type {
  ApiErrorShape,
  DocumentDetail,
  DocumentsResponse,
  HealthResponse,
  Meta,
  SearchResponse,
  UnresolvedResponse,
} from './types'

const API_BASE = (import.meta.env.VITE_API_BASE as string | undefined) ?? ''

export class ApiError extends Error {
  type: string
  status: number

  constructor(payload: ApiErrorShape['error'], status = 0) {
    super(payload.message)
    this.name = 'ApiError'
    this.type = payload.type
    this.status = status
  }
}

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  let response: Response
  try {
    response = await fetch(`${API_BASE}${path}`, {
      ...init,
      headers: {
        Accept: 'application/json',
        'X-Original-Path': path,
        ...(init?.headers ?? {}),
      },
    })
  } catch {
    throw new ApiError(
      {
        type: 'network_error',
        message:
          'Could not reach the local policy service. Start it with "python app.py serve-ui" or run the API with "python app.py serve".',
      },
      0,
    )
  }

  const text = await response.text()
  let payload: unknown = null
  if (text) {
    try {
      payload = JSON.parse(text)
    } catch {
      payload = null
    }
  }

  if (!response.ok) {
    const errorPayload = (payload as ApiErrorShape | null)?.error
    throw new ApiError(
      errorPayload ?? {
        type: 'request_failed',
        message: `The local service returned status ${response.status}.`,
      },
      response.status,
    )
  }

  return payload as T
}

export interface SearchParams {
  query: string
  tag?: string | null
  topK?: number
  signal?: AbortSignal
}

export const api = {
  health: (signal?: AbortSignal) =>
    request<HealthResponse>('/api/health', { signal }),

  meta: (signal?: AbortSignal) => request<Meta>('/api/meta', { signal }),

  search: ({ query, tag, topK, signal }: SearchParams) => {
    const params = new URLSearchParams({ q: query })
    if (tag) params.set('tag', tag)
    if (topK) params.set('top_k', String(topK))
    return request<SearchResponse>(`/api/search?${params.toString()}`, { signal })
  },

  documents: (signal?: AbortSignal) =>
    request<DocumentsResponse>('/api/documents', { signal }),

  document: (docId: string, signal?: AbortSignal) =>
    request<DocumentDetail>(`/api/document/${encodeURIComponent(docId)}`, {
      signal,
    }),

  unresolved: (limit: number, signal?: AbortSignal) =>
    request<UnresolvedResponse>(`/api/unresolved?limit=${limit}`, { signal }),
}
