import { afterEach, describe, expect, it, vi } from 'vitest'
import { api, ApiError } from './api'
import { resolvedFixture } from './test/testData'

function jsonResponse(payload: unknown, status = 200) {
  return {
    ok: status >= 200 && status < 300,
    status,
    text: async () => JSON.stringify(payload),
  } as Response
}

afterEach(() => {
  vi.unstubAllGlobals()
})

describe('api client', () => {
  it('builds a search request with tag and top_k', async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValue(jsonResponse(resolvedFixture))
    vi.stubGlobal('fetch', fetchMock)

    const result = await api.search({
      query: 'How much homework?',
      tag: 'homework',
      topK: 2,
    })

    expect(result.resolved).toBe(true)
    expect(fetchMock).toHaveBeenCalledTimes(1)
    const [url, init] = fetchMock.mock.calls[0]
    expect(url).toContain('/api/search?')
    expect(url).toContain('q=How+much+homework%3F')
    expect(url).toContain('tag=homework')
    expect(url).toContain('top_k=2')
    expect(init).toMatchObject({
      headers: { Accept: 'application/json' },
    })
  })

  it('maps a structured API error', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue(
        jsonResponse(
          {
            error: {
              type: 'invalid_request',
              message: "Unknown tag 'nope'.",
            },
          },
          400,
        ),
      ),
    )

    await expect(
      api.search({ query: 'homework', tag: 'nope' }),
    ).rejects.toMatchObject<ApiError>({
      name: 'ApiError',
      type: 'invalid_request',
      status: 400,
      message: "Unknown tag 'nope'.",
    })
  })

  it('maps a network failure to a helpful local-service message', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockRejectedValue(new TypeError('fetch failed')),
    )

    await expect(api.health()).rejects.toMatchObject({
      type: 'network_error',
      status: 0,
    })
  })

  it('requests documents and unresolved records with the expected paths', async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(
        jsonResponse({ count: 0, tags: [], documents: [] }),
      )
      .mockResolvedValueOnce(jsonResponse({ count: 0, records: [] }))
    vi.stubGlobal('fetch', fetchMock)

    await api.documents()
    await api.unresolved(10)

    expect(fetchMock.mock.calls[0][0]).toBe('/api/documents')
    expect(fetchMock.mock.calls[1][0]).toBe('/api/unresolved?limit=10')
  })
})
