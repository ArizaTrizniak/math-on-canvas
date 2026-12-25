import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { createConsentManager, type ConsentState } from './consentManager'
import { CONSENT_POLICY_VERSION, CONSENT_STORAGE_KEY, DAY_MS } from './storage'

const NOW = new Date('2027-01-15T12:00:00Z')
const ZONES = ['Europe/Berlin', 'Europe/London']

const fetchMock = vi.fn()
const json = (body: unknown, ok = true) => ({ ok, json: async () => body })
const answerUS = () => json({ required: false, timezones: ZONES })
const answerEU = () => json({ required: true })

const daysAgo = (days: number) => new Date(NOW.getTime() - days * DAY_MS).toISOString()
const store = (status: 'accepted' | 'rejected', updatedAt: string, version = CONSENT_POLICY_VERSION) =>
    localStorage.setItem(CONSENT_STORAGE_KEY, JSON.stringify({ status, updatedAt, version }))
const stored = () => JSON.parse(localStorage.getItem(CONSENT_STORAGE_KEY) ?? 'null')
const tellOtherTabs = (key: string | null = CONSENT_STORAGE_KEY) =>
    window.dispatchEvent(Object.assign(new Event('storage'), {
        key, newValue: key === null ? null : localStorage.getItem(key),
    }))
const settle = () => vi.advanceTimersByTimeAsync(0)

const browserZone = (timeZone: string | undefined) =>
    vi.stubGlobal('Intl', { DateTimeFormat: () => ({ resolvedOptions: () => ({ timeZone }) }) })

function openPage() {
    const manager = createConsentManager()
    const states: ConsentState[] = []
    manager.subscribe((state) => states.push(state))
    manager.start({ available: true })
    return { manager, states }
}

/** A fetch whose answer the test gives later. */
function holdRegion() {
    let give: (value: unknown) => void = () => {}
    let fail: (error: Error) => void = () => {}
    fetchMock.mockImplementationOnce(() => new Promise((resolve, reject) => { give = resolve; fail = reject }))
    return { give: (value: unknown) => { give(value); return settle() }, fail: () => { fail(new Error('network')); return settle() } }
}

class MemoryStorage {
    private data = new Map<string, string>()
    get length() { return this.data.size }
    getItem(key: string) { return this.data.get(key) ?? null }
    setItem(key: string, value: string) { this.data.set(key, value) }
    removeItem(key: string) { this.data.delete(key) }
    clear() { this.data.clear() }
}

class FakeChannel {
    static open: FakeChannel[] = []
    onmessage: ((event: { data: unknown }) => void) | null = null
    constructor() { FakeChannel.open.push(this) }
    postMessage(data: unknown) {
        for (const channel of FakeChannel.open) if (channel !== this) channel.onmessage?.({ data })
    }
}

beforeEach(() => {
    vi.useFakeTimers()
    vi.setSystemTime(NOW)
    // A fresh page for every test: nothing listens from the previous one.
    vi.stubGlobal('window', new EventTarget())
    vi.stubGlobal('document', new EventTarget())
    vi.stubGlobal('localStorage', new MemoryStorage())
    FakeChannel.open = []
    vi.stubGlobal('BroadcastChannel', FakeChannel)
    vi.stubGlobal('fetch', fetchMock)
    fetchMock.mockReset().mockImplementation(async () => answerUS())
    browserZone('America/Chicago')
})

afterEach(() => {
    vi.restoreAllMocks()
    vi.unstubAllGlobals()
    vi.useRealTimers()
})

describe('without a stored answer', () => {
    it('US visitor: granted after the region answer, and nothing is stored', async () => {
        const { manager, states } = openPage()
        expect(manager.getState()).toBe('resolving')
        await settle()
        expect(states).toEqual(['granted'])
        expect(localStorage.length).toBe(0)
        expect(fetchMock).toHaveBeenCalledWith('/api/consent-region', expect.objectContaining({ cache: 'no-store' }))
    })

    it('EU visitor: awaiting', async () => {
        fetchMock.mockImplementation(async () => answerEU())
        const { manager } = openPage()
        await settle()
        expect(manager.getState()).toBe('awaiting')
    })

    it.each([
        ['an error status', async () => json({ required: false, timezones: ZONES }, false)],
        ['a network error', async () => { throw new Error('network') }],
        ['invalid JSON', async () => ({ ok: true, json: async () => { throw new SyntaxError() } })],
        ['null', async () => json(null)],
        ['no zones', async () => json({ required: false })],
        ['empty zones', async () => json({ required: false, timezones: [] })],
        ['odd zones', async () => json({ required: false, timezones: [1] })],
        ['a string flag', async () => json({ required: 'false', timezones: ZONES })],
    ])('%s: awaiting', async (_name, answer) => {
        fetchMock.mockImplementation(answer)
        const { manager } = openPage()
        await settle()
        expect(manager.getState()).toBe('awaiting')
    })

    it('no answer in 4 seconds: awaiting, and a late "US" changes nothing', async () => {
        const region = holdRegion()
        const { manager } = openPage()
        await vi.advanceTimersByTimeAsync(3999)
        expect(manager.getState()).toBe('resolving')
        await vi.advanceTimersByTimeAsync(1)
        expect(manager.getState()).toBe('awaiting')
        await region.give(answerUS())
        expect(manager.getState()).toBe('awaiting')
    })

    it.each(['Europe/Berlin', '', undefined])('US address and the browser zone %j: awaiting', async (timeZone) => {
        browserZone(timeZone)
        const { manager } = openPage()
        await settle()
        expect(manager.getState()).toBe('awaiting')
    })
})

describe('stored answers', () => {
    it.each([
        ['accepted', 364, 'granted'],
        ['rejected', 179, 'denied'],
    ] as const)('%s %i days ago: %s at once, no region lookup', (status, days, expected) => {
        store(status, daysAgo(days))
        const { manager } = openPage()
        expect(manager.getState()).toBe(expected)
        expect(fetchMock).not.toHaveBeenCalled()
    })

    it.each([
        ['accepted 365 days ago', daysAgo(365), CONSENT_POLICY_VERSION],
        ['accepted for an older text', daysAgo(1), CONSENT_POLICY_VERSION - 1],
        ['accepted in the future', daysAgo(-30), CONSENT_POLICY_VERSION],
    ])('%s: like no answer', async (_name, updatedAt, version) => {
        store('accepted', updatedAt, version)
        fetchMock.mockImplementation(async () => answerEU())
        const { manager, states } = openPage()
        expect(manager.getState()).toBe('resolving')
        await settle()
        expect(states).toEqual(['awaiting'])
    })

    it('an acceptance of a newer text is kept: the other app may be deployed first', () => {
        store('accepted', daysAgo(1), CONSENT_POLICY_VERSION + 1)
        expect(openPage().manager.getState()).toBe('granted')
    })

    it('a refusal survives a new version of the text', () => {
        store('rejected', daysAgo(1), CONSENT_POLICY_VERSION - 1)
        expect(openPage().manager.getState()).toBe('denied')
    })

    it('refused in Germany, visits from the US after 181 days: GA4 stays off', async () => {
        store('rejected', daysAgo(181))
        const { manager, states } = openPage()
        expect(manager.getState()).toBe('rechecking')
        await settle()
        expect(states).toEqual(['rechecking', 'denied'])
        expect(stored().status).toBe('rejected')
        window.dispatchEvent(new Event('pageshow'))
        await settle()
        expect(fetchMock).toHaveBeenCalledTimes(1)
    })

    it('refused 181 days ago in the EEA: asked again', async () => {
        store('rejected', daysAgo(181))
        fetchMock.mockImplementation(async () => answerEU())
        const { states } = openPage()
        await settle()
        expect(states).toEqual(['rechecking', 'awaiting'])
    })

    it.each(['{', 'null', '1', '{"status":"accepted"}', '{"status":"maybe"}'])('damaged record %s: like no answer', (raw) => {
        localStorage.setItem(CONSENT_STORAGE_KEY, raw)
        expect(openPage().manager.getState()).toBe('resolving')
    })

    it('a refusal without a date is still a refusal', () => {
        localStorage.setItem(CONSENT_STORAGE_KEY, '{"status":"rejected"}')
        expect(openPage().manager.getState()).toBe('denied')
    })
})

describe('answers', () => {
    it.each([['accept', 'accepted', 'granted'], ['reject', 'rejected', 'denied']] as const)(
        '%s stores the shared record', async (action, status, expected) => {
            fetchMock.mockImplementation(async () => answerEU())
            const { manager } = openPage()
            await settle()
            expect(manager[action]()).toEqual({ saved: true })
            expect(manager.getState()).toBe(expected)
            expect(stored()).toEqual({ status, updatedAt: NOW.toISOString(), version: CONSENT_POLICY_VERSION })
        })

    it.each(['answer', 'error', 'timeout'])('a late region %s does not undo a choice made here or in another tab', async (late) => {
        for (const where of ['here', 'other tab']) {
            for (const [action, status, expected] of [['accept', 'accepted', 'granted'], ['reject', 'rejected', 'denied']] as const) {
                localStorage.clear()
                const region = holdRegion()
                const { manager } = openPage()
                if (where === 'here') {
                    manager[action]()
                } else {
                    store(status, new Date().toISOString())
                    tellOtherTabs()
                }
                if (late === 'answer') await region.give(status === 'accepted' ? answerEU() : answerUS())
                if (late === 'error') await region.fail()
                if (late === 'timeout') await vi.advanceTimersByTimeAsync(5000)
                expect(manager.getState(), `${where}, ${action}`).toBe(expected)
            }
        }
    })

    it('a refusal already stored by another tab wins over the region answer that comes before its storage event', async () => {
        const region = holdRegion()
        const { states } = openPage()
        store('rejected', new Date().toISOString())
        await region.give(answerUS())
        expect(states).toEqual(['denied'])
    })

    it('a US visitor refuses: no region lookup follows, GA4 stays off', async () => {
        const { manager } = openPage()
        await settle()
        manager.reject()
        tellOtherTabs()
        await settle()
        expect(manager.getState()).toBe('denied')
        expect(fetchMock).toHaveBeenCalledTimes(1)
    })

    it('the state is denied before the storage is touched', () => {
        store('accepted', daysAgo(1))
        const { manager } = openPage()
        const setItem = vi.spyOn(MemoryStorage.prototype, 'setItem').mockImplementation(() => {
            expect(manager.getState()).toBe('denied')
        })
        manager.reject()
        expect(setItem).toHaveBeenCalled()
    })
})

describe('other tabs', () => {
    it('follows acceptance, refusal and removal of the record', async () => {
        const { manager, states } = openPage()
        await settle()
        store('rejected', new Date().toISOString())
        tellOtherTabs()
        store('accepted', new Date().toISOString())
        tellOtherTabs()
        localStorage.clear()
        tellOtherTabs(null)
        await settle()
        expect(states).toEqual(['granted', 'denied', 'granted', 'resolving', 'granted'])
        expect(manager.getState()).toBe('granted')
    })

    it('ignores other keys', async () => {
        const { states } = openPage()
        await settle()
        store('rejected', new Date().toISOString())
        tellOtherTabs('lang')
        expect(states).toEqual(['granted'])
    })
})

describe('the storage does not take the answer', () => {
    const fillStorage = () => vi.spyOn(MemoryStorage.prototype, 'setItem').mockImplementation(() => {
        throw new DOMException('full', 'QuotaExceededError')
    })

    it('a refusal reaches the other tab of a US visitor who had no record', async () => {
        const [here, there] = [openPage(), openPage()]
        await settle()
        fillStorage()
        expect(here.manager.reject()).toEqual({ saved: false })
        await settle()
        window.dispatchEvent(new Event('pageshow'))
        await settle()
        expect([here.manager.getState(), there.manager.getState()]).toEqual(['denied', 'denied'])
    })

    it('a refusal ends an old acceptance in both tabs', async () => {
        store('accepted', daysAgo(10))
        const [here, there] = [openPage(), openPage()]
        fillStorage()
        here.manager.reject()
        tellOtherTabs()
        await settle()
        expect(stored()).toBeNull()
        expect([here.manager.getState(), there.manager.getState()]).toEqual(['denied', 'denied'])
    })

    it('a refusal holds even when the old acceptance cannot be removed', async () => {
        store('accepted', daysAgo(10))
        const { manager } = openPage()
        fillStorage()
        vi.spyOn(MemoryStorage.prototype, 'removeItem').mockImplementation(() => { throw new Error('blocked') })
        manager.reject()
        expect(manager.check()).toBe('denied')
    })

    it('a later stored acceptance replaces the refusal kept in memory', async () => {
        const { manager } = openPage()
        await settle()
        const full = fillStorage()
        manager.reject()
        full.mockRestore()
        vi.setSystemTime(NOW.getTime() + 1000)
        store('accepted', new Date().toISOString())
        tellOtherTabs()
        expect(manager.getState()).toBe('granted')
    })

    it('a known refusal holds while the storage cannot be read, and ends when the record is really gone', async () => {
        store('rejected', daysAgo(1))
        const { manager } = openPage()
        const blocked = vi.spyOn(MemoryStorage.prototype, 'getItem').mockImplementation(() => { throw new Error('blocked') })
        document.dispatchEvent(new Event('visibilitychange'))
        await settle()
        expect(manager.getState()).toBe('denied')
        expect(fetchMock).not.toHaveBeenCalled()

        blocked.mockRestore()
        localStorage.clear()
        document.dispatchEvent(new Event('visibilitychange'))
        await settle()
        expect(manager.getState()).toBe('granted')
    })

    it.each(['here', 'other tab'])('a refusal (%s) replaces a known acceptance although the storage cannot be read, and is not deleted', async (where) => {
        store('accepted', daysAgo(364))
        const { manager } = openPage()
        const refusal = JSON.stringify({ status: 'rejected', updatedAt: new Date().toISOString(), version: CONSENT_POLICY_VERSION })
        const blocked = vi.spyOn(MemoryStorage.prototype, 'getItem').mockImplementation(() => { throw new Error('blocked') })
        if (where === 'here') {
            manager.reject()
        } else {
            localStorage.setItem(CONSENT_STORAGE_KEY, refusal)
            window.dispatchEvent(Object.assign(new Event('storage'), { key: CONSENT_STORAGE_KEY, newValue: refusal }))
        }
        await vi.advanceTimersByTimeAsync(2 * DAY_MS)
        expect(manager.check()).toBe('denied')
        blocked.mockRestore()
        expect(stored().status).toBe('rejected')
    })

    it.each(['acceptance', 'removal'])('a late event about an older %s does not undo a refusal while the storage cannot be read', async (what) => {
        const older = JSON.stringify({ status: 'accepted', updatedAt: daysAgo(1), version: CONSENT_POLICY_VERSION })
        const { manager } = openPage()
        await settle()
        vi.spyOn(MemoryStorage.prototype, 'getItem').mockImplementation(() => { throw new Error('blocked') })
        expect(manager.reject()).toEqual({ saved: true })
        window.dispatchEvent(Object.assign(new Event('storage'), {
            key: CONSENT_STORAGE_KEY, newValue: what === 'removal' ? null : older,
        }))
        await settle()
        expect(manager.getState()).toBe('denied')
    })

    it.each([CONSENT_STORAGE_KEY, null])('a removed acceptance (key %j) ends although the storage cannot be read', async (key) => {
        store('accepted', daysAgo(1))
        fetchMock.mockImplementation(async () => answerEU())
        const { states } = openPage()
        vi.spyOn(MemoryStorage.prototype, 'getItem').mockImplementation(() => { throw new Error('blocked') })
        window.dispatchEvent(Object.assign(new Event('storage'), { key, newValue: null }))
        await settle()
        expect(states).toEqual(['granted', 'resolving', 'awaiting'])
    })

    it('an acceptance that runs out while the storage cannot be read does not delete a newer refusal', async () => {
        store('accepted', daysAgo(364))
        const { manager } = openPage()
        const blocked = vi.spyOn(MemoryStorage.prototype, 'getItem').mockImplementation(() => { throw new Error('blocked') })
        store('rejected', new Date().toISOString())
        await vi.advanceTimersByTimeAsync(DAY_MS)
        blocked.mockRestore()
        expect(manager.check()).toBe('denied')
    })

    it.each([2, 60])('a refusal holds in both tabs when the clock was set back %i minutes after the acceptance', async (minutes) => {
        store('accepted', NOW.toISOString())
        const [here, there] = [openPage(), openPage()]
        fillStorage()
        vi.spyOn(MemoryStorage.prototype, 'removeItem').mockImplementation(() => { throw new Error('blocked') })
        vi.setSystemTime(NOW.getTime() - minutes * 60_000)
        expect(here.manager.reject()).toEqual({ saved: false })
        await settle()
        expect([here.manager.check(), there.manager.check()]).toEqual(['denied', 'denied'])
        vi.setSystemTime(NOW)
        expect([here.manager.check(), there.manager.check()]).toEqual(['denied', 'denied'])
    })

    it('blocked storage: the choice lives in this page', async () => {
        vi.stubGlobal('localStorage', undefined)
        fetchMock.mockImplementation(async () => answerEU())
        const { manager } = openPage()
        await settle()
        expect(manager.accept()).toEqual({ saved: false })
        expect(manager.check()).toBe('granted')
    })
})

describe('the end of an acceptance on an open page', () => {
    it('stops GA4 on time without events, then asks for the region exactly once', async () => {
        store('accepted', new Date(NOW.getTime() - 365 * DAY_MS + 5 * 60_000).toISOString())
        const region = holdRegion()
        const { manager, states } = openPage()
        await vi.advanceTimersByTimeAsync(5 * 60_000 - 1)
        expect(states).toEqual(['granted'])
        await vi.advanceTimersByTimeAsync(1)
        expect(states).toEqual(['granted', 'resolving'])
        await region.give(answerUS())
        expect(states).toEqual(['granted', 'resolving', 'granted'])

        manager.check()
        await vi.advanceTimersByTimeAsync(2 * DAY_MS)
        manager.check()
        expect(fetchMock).toHaveBeenCalledTimes(1)
        expect(manager.getState()).toBe('granted')
    })

    it('does so once although the old record stays', async () => {
        store('accepted', daysAgo(366))
        const { manager } = openPage()
        await settle()
        await vi.advanceTimersByTimeAsync(2 * DAY_MS)
        expect(manager.check()).toBe('granted')
        expect(fetchMock).toHaveBeenCalledTimes(1)
    })

    it('a refusal that another tab stores while this one handles the old acceptance is kept', async () => {
        store('accepted', daysAgo(366))
        const old = localStorage.getItem(CONSENT_STORAGE_KEY)
        vi.spyOn(MemoryStorage.prototype, 'getItem').mockImplementationOnce(() => {
            store('rejected', new Date().toISOString())
            return old
        })
        const { manager } = openPage()
        await settle()
        expect(manager.getState()).toBe('denied')
        expect(stored().status).toBe('rejected')
    })

    it('an acceptance renewed in another tab moves the end', async () => {
        store('accepted', daysAgo(364))
        const { states } = openPage()
        store('accepted', new Date().toISOString())
        tellOtherTabs()
        await vi.advanceTimersByTimeAsync(3 * DAY_MS)
        expect(states).toEqual(['granted'])
    })

    it.each(['pageshow', 'visibilitychange'])('notices a withdrawal on %s', (event) => {
        store('accepted', daysAgo(1))
        const { manager } = openPage()
        store('rejected', new Date().toISOString())
        const target = event === 'pageshow' ? window : document
        target.dispatchEvent(new Event(event))
        expect(manager.getState()).toBe('denied')
    })
})

describe('where analytics cannot run', () => {
    it('does not ask for the region and ignores answers', async () => {
        const manager = createConsentManager()
        manager.start({ available: false })
        manager.accept()
        await settle()
        expect(manager.check()).toBe('unavailable')
        expect(fetchMock).not.toHaveBeenCalled()
        expect(localStorage.length).toBe(0)
    })
})

describe('whenResolved', () => {
    it('waits for the region answer, then runs once', async () => {
        const { manager } = openPage()
        const callback = vi.fn()
        manager.whenResolved(callback)
        expect(callback).not.toHaveBeenCalled()
        await settle()
        manager.reject()
        expect(callback).toHaveBeenCalledTimes(1)
    })

    it('runs at once when the state is known', () => {
        store('rejected', daysAgo(1))
        const callback = vi.fn()
        openPage().manager.whenResolved(callback)
        expect(callback).toHaveBeenCalledTimes(1)
    })
})
