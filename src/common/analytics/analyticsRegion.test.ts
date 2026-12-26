import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { getAnalyticsRegion } from './analyticsRegion'

const fetchMock = vi.fn()
const json = (body: unknown, ok = true) => ({ ok, json: async () => body })
const US = { allowed: true, blockedTimezones: ['Europe/Berlin'] }

const browserZone = (timeZone: string | undefined) =>
    vi.stubGlobal('Intl', { DateTimeFormat: () => ({ resolvedOptions: () => ({ timeZone }) }) })

beforeEach(() => {
    vi.stubGlobal('fetch', fetchMock.mockReset().mockResolvedValue(json(US)))
    browserZone('America/Chicago')
})
afterEach(() => {
    vi.unstubAllGlobals()
})

describe('getAnalyticsRegion', () => {
    it('US address and a US time zone: allowed', async () => {
        await expect(getAnalyticsRegion()).resolves.toBe('allowed')
        expect(fetchMock).toHaveBeenCalledWith('/api/analytics-region', expect.objectContaining({ cache: 'no-store' }))
    })

    it('a European address: blocked', async () => {
        fetchMock.mockResolvedValue(json({ allowed: false }))
        await expect(getAnalyticsRegion()).resolves.toBe('blocked')
    })

    it('US address and a European time zone: blocked', async () => {
        browserZone('Europe/Berlin')
        await expect(getAnalyticsRegion()).resolves.toBe('blocked')
    })

    it.each(['', undefined])('US address and the browser zone %j: unknown', async (zone) => {
        browserZone(zone)
        await expect(getAnalyticsRegion()).resolves.toBe('unknown')
    })

    it.each([
        ['an error status', async () => json(US, false)],
        ['a network error', async () => { throw new Error('network') }],
        ['invalid JSON', async () => ({ ok: true, json: async () => { throw new SyntaxError() } })],
        ['an unknown country', async () => json({ allowed: null })],
        ['null', async () => json(null)],
        ['no zones', async () => json({ allowed: true })],
        ['empty zones', async () => json({ allowed: true, blockedTimezones: [] })],
        ['a string flag', async () => json({ ...US, allowed: 'true' })],
    ])('%s: unknown', async (_name, answer) => {
        fetchMock.mockImplementation(answer)
        await expect(getAnalyticsRegion()).resolves.toBe('unknown')
    })

    it('no answer in 4 seconds: unknown', async () => {
        const timeout = vi.spyOn(AbortSignal, 'timeout').mockImplementation(() => AbortSignal.abort())
        fetchMock.mockImplementation(async (_url, { signal }: { signal: AbortSignal }) => { signal.throwIfAborted() })
        await expect(getAnalyticsRegion()).resolves.toBe('unknown')
        expect(timeout).toHaveBeenCalledWith(4000)
        timeout.mockRestore()
    })
})
