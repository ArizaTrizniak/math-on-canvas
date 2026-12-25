import { describe, it, expect, beforeEach, vi, afterEach } from 'vitest'

let viewBeacon: typeof import('./viewBeacon')
let consent: typeof import('@/lib/consent/consentManager')

/** A page load: module state starts over, sessionStorage stays. */
async function openPage(state: string) {
  vi.resetModules()
  consent = await import('@/lib/consent/consentManager')
  vi.spyOn(consent.consentManager, 'getState').mockReturnValue(state as never)
  viewBeacon = await import('./viewBeacon')
}

beforeEach(async () => {
  const store = new Map<string, string>()
  vi.stubGlobal('sessionStorage', {
    getItem: (k: string) => store.get(k) ?? null,
    setItem: (k: string, v: string) => void store.set(k, v),
    removeItem: (k: string) => void store.delete(k),
    get length() { return store.size },
  })
  await openPage('granted')
})
afterEach(() => vi.unstubAllGlobals())

describe('shouldRecordView', () => {
  it('returns true the first time and false afterwards for the same document', () => {
    expect(viewBeacon.shouldRecordView('doc-1')).toBe(true)
    expect(viewBeacon.shouldRecordView('doc-1')).toBe(false)
  })
  it('tracks documents independently', () => {
    expect(viewBeacon.shouldRecordView('doc-1')).toBe(true)
    expect(viewBeacon.shouldRecordView('doc-2')).toBe(true)
  })
  it('with consent recognises the document after a reload', async () => {
    viewBeacon.shouldRecordView('doc-1')
    await openPage('granted')
    expect(viewBeacon.shouldRecordView('doc-1')).toBe(false)
  })
  it.each(['awaiting', 'denied', 'rechecking', 'unavailable'])('%s: once per page, sessionStorage is not touched', async (state) => {
    await openPage(state)
    expect(viewBeacon.shouldRecordView('doc-1')).toBe(true)
    expect(viewBeacon.shouldRecordView('doc-1')).toBe(false)
    expect(sessionStorage.length).toBe(0)
  })
})
