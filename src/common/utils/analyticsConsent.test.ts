/** When GA4 runs and which events it gets, with the real consent manager (BL-0084). */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

const ga = vi.hoisted(() => ({ initialize: vi.fn(), event: vi.fn(), gtag: vi.fn() }))
vi.mock('react-ga4', () => ({ default: ga }))

const DAY_MS = 24 * 60 * 60 * 1000
const NOW = new Date('2027-01-15T12:00:00Z')
const DISABLE_FLAG = 'ga-disable-G-TEST123'

class MemoryStorage {
    private data = new Map<string, string>()
    get length() { return this.data.size }
    key(index: number) { return [...this.data.keys()][index] ?? null }
    getItem(key: string) { return this.data.get(key) ?? null }
    setItem(key: string, value: string) { this.data.set(key, value) }
    removeItem(key: string) { this.data.delete(key) }
    clear() { this.data.clear() }
}

let answerRegion: (country: 'US' | 'EU') => Promise<void>
const fetchMock = vi.fn()

const flag = () => (window as unknown as Record<string, unknown>)[DISABLE_FLAG]
const pageViews = () => ga.gtag.mock.calls.filter(([command, name]) => command === 'event' && name === 'page_view').map((call) => call[2].page_path)
const eventNames = () => ga.event.mock.calls.map(([name]) => name)
const storeAnswer = (status: string, days = 0) => localStorage.setItem('moc_cookie_consent', JSON.stringify({
    status, updatedAt: new Date(Date.now() - days * DAY_MS).toISOString(), version: 1,
}))
const storageEvent = () => window.dispatchEvent(Object.assign(new Event('storage'), { key: 'moc_cookie_consent' }))

async function openPage(pathname = '/en') {
    vi.resetModules()
    const location = { hostname: 'www.math-on-canvas.com', origin: 'https://www.math-on-canvas.com', pathname, search: '' }
    vi.stubGlobal('window', Object.assign(new EventTarget(), { location }))
    vi.stubGlobal('document', Object.assign(new EventTarget(), { cookie: '' }))
    const [analytics, track, consent, auth, beacon] = await Promise.all([
        import('./analytics'), import('@/common/analytics/track'), import('@/lib/consent/consentManager'),
        import('@/lib/auth/authAnalytics'), import('@/features/catalog/viewBeacon'),
    ])
    return { ...analytics, ...track, ...auth, ...beacon, consent: consent.consentManager }
}

const viewRequests = () => fetchMock.mock.calls.filter(([url]) => String(url).endsWith('/views')).length

beforeEach(() => {
    vi.clearAllMocks()
    vi.useFakeTimers()
    vi.setSystemTime(NOW)
    vi.stubEnv('NODE_ENV', 'production')
    vi.stubEnv('NEXT_PUBLIC_GA_MEASUREMENT_ID', 'G-TEST123')
    vi.stubEnv('DOCUMENTS_API_URL', 'https://api.example.com')
    vi.stubGlobal('localStorage', new MemoryStorage())
    vi.stubGlobal('sessionStorage', new MemoryStorage())
    vi.stubGlobal('BroadcastChannel', undefined)
    vi.stubGlobal('Intl', { DateTimeFormat: () => ({ resolvedOptions: () => ({ timeZone: 'America/Chicago' }) }) })
    vi.stubGlobal('fetch', fetchMock)
    fetchMock.mockImplementation((url: string) => {
        if (url !== '/api/consent-region') return Promise.resolve({ ok: true })
        return new Promise((resolve) => {
            answerRegion = async (country) => {
                const body = country === 'EU' ? { required: true } : { required: false, timezones: ['Europe/Berlin'] }
                resolve({ ok: true, json: async () => body })
                await vi.advanceTimersByTimeAsync(0)
            }
        })
    })
})

afterEach(() => {
    vi.useRealTimers()
    vi.unstubAllGlobals()
    vi.unstubAllEnvs()
})

describe('US visitor', () => {
    it('gets GA4 after the region answer, with the events sent before it, once and in order', async () => {
        const page = await openPage()
        page.initAnalytics()
        page.trackPageView('/en')
        page.track({ name: 'cta_click', location: 'hero' })
        page.trackPageView('/en/pricing')
        expect(ga.initialize).not.toHaveBeenCalled()

        await answerRegion('US')

        expect(ga.initialize).toHaveBeenCalledTimes(1)
        expect(pageViews()).toEqual(['/en', '/en/pricing'])
        expect(ga.event).toHaveBeenCalledWith('cta_click', { location: 'hero' })
        expect(ga.gtag.mock.calls.findIndex(([, name]) => name === 'user_properties')).toBe(0)
        page.trackPageView('/en/catalog')
        expect(pageViews()).toEqual(['/en', '/en/pricing', '/en/catalog'])
    })

    it('keeps at most 20 events, and always the current page', async () => {
        const page = await openPage()
        page.initAnalytics()
        page.trackPageView('/en')
        for (let i = 0; i < 30; i += 1) page.track({ name: 'sign_out' })
        page.trackPageView('/en/pricing')

        await answerRegion('US')

        expect(eventNames()).toHaveLength(19)
        expect(pageViews()).toEqual(['/en/pricing'])
    })

    it('an admin seen before the answer is internal from the first event', async () => {
        const page = await openPage()
        page.initAnalytics()
        page.syncInternalFromRole('admin')
        expect(localStorage.getItem('moc_internal')).toBe('1')
        expect(ga.gtag).not.toHaveBeenCalled()

        await answerRegion('US')

        expect(ga.initialize.mock.calls[0][1].gtagOptions.traffic_type).toBe('internal')
    })

    it('back from Google before the answer: login and sign_up both carry the trigger', async () => {
        sessionStorage.setItem('moc_last_auth_trigger', 'pricing')
        const page = await openPage()
        page.initAnalytics()
        page.settleAuthInit({ result: 'signup', error: null }, { role: 'free_user' } as never)

        await answerRegion('US')

        expect(ga.event.mock.calls).toEqual([
            ['sign_up', { method: 'google', trigger: 'pricing' }],
            ['login', { method: 'google', trigger: 'pricing' }],
        ])
        expect(sessionStorage.getItem('moc_last_auth_trigger')).toBeNull()
    })

    it('a reload of a catalog document with a late answer does not count a second view', async () => {
        sessionStorage.setItem('catalog:viewed:doc-1', '1')
        const page = await openPage()
        page.initAnalytics()
        page.recordView('doc-1')
        page.recordView('doc-2')
        expect(viewRequests()).toBe(0)

        await answerRegion('US')

        expect(viewRequests()).toBe(1)
        expect(fetchMock.mock.calls.at(-1)?.[0]).toContain('doc-2')
    })

    it('flushAnalytics waits for the answer and then for gtag', async () => {
        const page = await openPage()
        page.initAnalytics()
        page.track({ name: 'sign_out' })
        let flushed = false
        void page.flushAnalytics().then(() => { flushed = true })

        await answerRegion('US')
        const get = ga.gtag.mock.calls.find(([command]) => command === 'get')
        expect(eventNames()).toEqual(['sign_out'])
        expect(flushed).toBe(false)
        get?.[3]('1.2')
        await vi.advanceTimersByTimeAsync(0)
        expect(flushed).toBe(true)
    })

    it('flushAnalytics gives up after its timeout when the answer is late', async () => {
        const page = await openPage()
        page.initAnalytics()
        let flushed = false
        void page.flushAnalytics(1000).then(() => { flushed = true })
        await vi.advanceTimersByTimeAsync(999)
        expect(flushed).toBe(false)
        await vi.advanceTimersByTimeAsync(1)
        expect(flushed).toBe(true)
    })
})

describe('visitor who has to be asked', () => {
    it('no GA4 and no analytics records before the answer; "accept" sends only the current page', async () => {
        const page = await openPage()
        page.recordAuthTrigger('pricing')
        page.initAnalytics()
        page.trackPageView('/de')
        page.track({ name: 'cta_click', location: 'hero' })
        await answerRegion('EU')
        page.recordAuthTrigger('pricing')
        page.recordView('doc-1')
        page.trackPageView('/de/pricing')
        page.trackPageView('/de/catalog')
        page.track({ name: 'sign_out' })

        expect(ga.initialize).not.toHaveBeenCalled()
        expect(ga.gtag).not.toHaveBeenCalled()
        expect(sessionStorage.length).toBe(0)
        expect(viewRequests()).toBe(1)

        page.consent.accept()

        expect(ga.initialize).toHaveBeenCalledTimes(1)
        expect(pageViews()).toEqual(['/de/catalog'])
        expect(eventNames()).toEqual([])
    })

    it.each(['before', 'after'])('refused 181 days ago, page_view %s the region answer, then "accept": the page is sent', async (order) => {
        storeAnswer('rejected', 181)
        const page = await openPage()
        page.initAnalytics()
        if (order === 'before') page.trackPageView('/de')
        await answerRegion('EU')
        if (order === 'after') page.trackPageView('/de')
        expect(ga.initialize).not.toHaveBeenCalled()

        page.consent.accept()

        expect(pageViews()).toEqual(['/de'])
    })

    it('removes what earlier visits and old tabs left, and nothing else', async () => {
        const session = ['moc_analytics_x', 'catalog:viewed:1', 'moc_last_auth_trigger', 'catalog:list-url', 'moc_pending_auth_action']
        for (const key of session) sessionStorage.setItem(key, '1')
        for (const key of ['moc_first_visit', 'math-poster-editor-v1', 'lang']) localStorage.setItem(key, '1')
        storeAnswer('rejected')
        const page = await openPage()
        page.initAnalytics()

        expect(session.filter((key) => sessionStorage.getItem(key))).toEqual(['catalog:list-url', 'moc_pending_auth_action'])
        expect(localStorage.getItem('moc_first_visit')).toBeNull()
        expect(localStorage.getItem('math-poster-editor-v1')).toBe('1')
        expect(localStorage.getItem('lang')).toBe('1')
        expect(localStorage.getItem('moc_cookie_consent')).not.toBeNull()
    })
})

describe('withdrawal', () => {
    it('stops GA4 at once and drops later events', async () => {
        storeAnswer('accepted', 1)
        const page = await openPage()
        page.initAnalytics()
        expect(flag()).toBe(false)
        vi.clearAllMocks()

        page.consent.reject()
        page.trackPageView('/en/pricing')
        page.track({ name: 'sign_out' })
        page.syncInternalFromRole('admin')
        await page.flushAnalytics()

        expect(flag()).toBe(true)
        expect(ga.gtag).not.toHaveBeenCalled()
        expect(ga.event).not.toHaveBeenCalled()
    })

    it('an event sees a withdrawal from another tab even before the storage event', async () => {
        storeAnswer('accepted', 1)
        const page = await openPage()
        page.initAnalytics()
        storeAnswer('rejected')
        page.track({ name: 'sign_out' })
        expect(ga.event).not.toHaveBeenCalled()
        expect(flag()).toBe(true)
    })

    it('nothing else uses GA4 or analytics records between a refusal in another tab and its storage event', async () => {
        const actions = {
            trigger: (page: Awaited<ReturnType<typeof openPage>>) => page.recordAuthTrigger('pricing'),
            view: (page: Awaited<ReturnType<typeof openPage>>) => page.recordView('doc-1'),
            admin: (page: Awaited<ReturnType<typeof openPage>>) => page.syncInternalFromRole('admin'),
            flush: (page: Awaited<ReturnType<typeof openPage>>) => page.flushAnalytics(),
        }
        for (const [name, act] of Object.entries(actions)) {
            storeAnswer('accepted', 1)
            const page = await openPage()
            page.initAnalytics()
            ga.gtag.mockClear()
            storeAnswer('rejected')
            await act(page)
            expect(ga.gtag, name).not.toHaveBeenCalled()
            expect(sessionStorage.length, name).toBe(0)
        }
    })

    it('a catalog view waits when the consent has just run out', async () => {
        storeAnswer('accepted', 364)
        sessionStorage.setItem('catalog:viewed:doc-1', '1')
        const page = await openPage()
        page.initAnalytics()
        vi.setSystemTime(NOW.getTime() + DAY_MS)
        page.recordView('doc-1')
        await answerRegion('US')
        expect(viewRequests()).toBe(0)
    })

    it.each(['here', 'other tab'])('accepting again (%s) lifts the flag before a new config with the current page', async (where) => {
        storeAnswer('accepted', 1)
        const page = await openPage()
        page.initAnalytics()
        page.consent.reject()
        window.location.pathname = '/en/pricing'
        ga.gtag.mockReset().mockImplementation((command) => { if (command === 'config') expect(flag()).toBe(false) })

        if (where === 'here') {
            page.consent.accept()
        } else {
            storeAnswer('accepted')
            storageEvent()
        }

        expect(ga.initialize).toHaveBeenCalledTimes(1)
        expect(ga.gtag.mock.calls).toEqual([
            ['config', 'G-TEST123', { send_page_view: false, page_location: 'https://www.math-on-canvas.com/en/pricing' }],
            ['set', 'user_properties', { internal: false }],
        ])
        page.track({ name: 'sign_out' })
        expect(eventNames()).toEqual(['sign_out'])
    })

    it('the consent runs out on an open US page: GA4 stops, then continues after the region answer', async () => {
        storeAnswer('accepted', 364)
        const page = await openPage()
        page.initAnalytics()
        await vi.advanceTimersByTimeAsync(DAY_MS)
        expect(flag()).toBe(true)
        page.track({ name: 'sign_out' })
        expect(ga.event).not.toHaveBeenCalled()

        await answerRegion('US')

        expect(flag()).toBe(false)
        expect(eventNames()).toEqual(['sign_out'])
        page.track({ name: 'sign_out' })
        expect(fetchMock).toHaveBeenCalledTimes(1)
    })
})
