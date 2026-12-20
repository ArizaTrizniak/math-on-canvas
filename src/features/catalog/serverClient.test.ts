import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { listPublicDocuments, getPublicDocumentMeta, CatalogUnavailableError } from './serverClient'

const fetchMock = vi.fn()

beforeEach(() => {
  process.env.DOCUMENTS_API_URL = 'https://api.example.com'
  vi.stubGlobal('fetch', fetchMock)
  fetchMock.mockReset()
})
afterEach(() => vi.unstubAllGlobals())

function ok(body: unknown) {
  return Promise.resolve({ ok: true, status: 200, json: () => Promise.resolve(body) } as Response)
}

describe('serverClient.listPublicDocuments', () => {
  it('builds the query string from params (subjects and tags joined by comma)', async () => {
    fetchMock.mockReturnValue(ok({ documents: [], nextCursor: null }))
    await listPublicDocuments({ category: 'geometry', subjects: ['algebra', 'geometry'], tags: ['a', 'b'], language: 'en', sort: 'likesCount', limit: 12 })
    const url = fetchMock.mock.calls[0]![0] as string
    expect(url).toContain('/catalog/documents?')
    expect(url).toContain('category=geometry')
    expect(url).toContain('subjects=algebra%2Cgeometry')
    expect(url).toContain('tags=a%2Cb')
    expect(url).toContain('language=en')
    expect(url).toContain('sort=likesCount')
    expect(url).toContain('limit=12')
    expect(fetchMock.mock.calls[0]![1]).toEqual({ next: { revalidate: 300, tags: ['catalog'] } })
  })

  it('sends q without caching the answer: search text is per request', async () => {
    fetchMock.mockReturnValue(ok({ documents: [], nextCursor: null, total: 0 }))
    await listPublicDocuments({ q: 'кроссворд по геометрии', limit: 24 })
    const url = fetchMock.mock.calls[0]![0] as string
    expect(new URL(url).searchParams.get('q')).toBe('кроссворд по геометрии')
    expect(fetchMock.mock.calls[0]![1]).toEqual({ cache: 'no-store' })
  })

  it('returns a degraded empty result on a non-ok response (degrade, never throw)', async () => {
    fetchMock.mockReturnValue(Promise.resolve({ ok: false, status: 500 } as Response))
    const res = await listPublicDocuments({})
    expect(res).toEqual({ documents: [], nextCursor: null, degraded: true })
  })

  it('returns a degraded empty result when fetch rejects (network failure, never throw)', async () => {
    fetchMock.mockRejectedValue(new Error('network'))
    const res = await listPublicDocuments({})
    expect(res).toEqual({ documents: [], nextCursor: null, degraded: true })
  })
})

describe('serverClient.getPublicDocumentMeta', () => {
  it('returns null on 404', async () => {
    fetchMock.mockReturnValue(Promise.resolve({ ok: false, status: 404 } as Response))
    expect(await getPublicDocumentMeta('missing')).toBeNull()
  })
  it('returns null when the document is not public', async () => {
    fetchMock.mockReturnValue(ok({ documentId: 'd1', visibility: 'unlisted' }))
    expect(await getPublicDocumentMeta('d1')).toBeNull()
  })
  it('throws CatalogUnavailableError on 5xx', async () => {
    fetchMock.mockReturnValue(Promise.resolve({ ok: false, status: 500 } as Response))
    await expect(getPublicDocumentMeta('d1')).rejects.toBeInstanceOf(CatalogUnavailableError)
  })
  it('throws CatalogUnavailableError on a network failure', async () => {
    fetchMock.mockReturnValue(Promise.reject(new Error('ECONNREFUSED')))
    await expect(getPublicDocumentMeta('d1')).rejects.toBeInstanceOf(CatalogUnavailableError)
  })
  it('returns the parsed meta on success', async () => {
    fetchMock.mockReturnValue(ok({ documentId: 'd1', title: 'T', visibility: 'public' }))
    const meta = await getPublicDocumentMeta('d1')
    expect(meta?.documentId).toBe('d1')
  })

  it('encodes the documentId and appends /meta in the URL', async () => {
    fetchMock.mockReturnValue(ok({ documentId: 'x', visibility: 'public' }))
    await getPublicDocumentMeta('a/b c')
    const url = fetchMock.mock.calls[0]![0] as string
    expect(url).toContain('/catalog/documents/a%2Fb%20c/meta')
  })
})
