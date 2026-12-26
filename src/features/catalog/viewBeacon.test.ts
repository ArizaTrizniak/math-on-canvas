import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

const whenAnalyticsRuns = vi.fn()
vi.mock('@/common/utils/analytics', () => ({ whenAnalyticsRuns: (action: () => void) => whenAnalyticsRuns(action) }))
const analytics = (runs: boolean) => whenAnalyticsRuns.mockImplementation((action: () => void) => { if (runs) action() })

const fetchMock = vi.fn()
const openPage = async () => {
  vi.resetModules()
  return (await import('./viewBeacon')).recordView
}

beforeEach(() => {
  const store = new Map<string, string>()
  vi.stubGlobal('sessionStorage', {
    getItem: (k: string) => store.get(k) ?? null,
    setItem: (k: string, v: string) => void store.set(k, v),
  })
  vi.stubEnv('DOCUMENTS_API_URL', 'https://api.example.com')
  vi.stubGlobal('fetch', fetchMock.mockReset().mockResolvedValue({ ok: true }))
})
afterEach(() => {
  vi.unstubAllGlobals()
  vi.unstubAllEnvs()
})

describe('recordView', () => {
  it.each([[true, 1], [false, 2]])('GA4 runs: %s. A repeat counts once on the page; views after a reload: %i', async (runs, views) => {
    analytics(runs)
    const recordView = await openPage()
    recordView('doc-1')
    recordView('doc-1')
    expect(fetchMock).toHaveBeenCalledTimes(1)

    ;(await openPage())('doc-1')
    expect(fetchMock).toHaveBeenCalledTimes(views)
    expect(sessionStorage.getItem('catalog:viewed:doc-1')).toBe(runs ? '1' : null)
  })

  it('counts documents independently', async () => {
    analytics(true)
    const recordView = await openPage()
    recordView('doc-1')
    recordView('doc-2')
    expect(fetchMock.mock.calls.map(([url]) => url)).toEqual([
      expect.stringContaining('/catalog/documents/doc-1/views'),
      expect.stringContaining('/catalog/documents/doc-2/views'),
    ])
  })
})
