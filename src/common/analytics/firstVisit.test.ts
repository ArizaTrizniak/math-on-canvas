// @vitest-environment happy-dom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { currentVisit, keepFirstVisit, readFirstVisit, removeFirstVisit } from './firstVisit'

const KEY = 'moc_first_visit'
const DAY_MS = 24 * 60 * 60 * 1000
const WINDOWS = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/143.0 Safari/537.36'

const openPage = ({ search = '', referrer = '', userAgent = WINDOWS, maxTouchPoints = 0 } = {}) => {
    vi.stubGlobal('location', { search })
    vi.stubGlobal('document', { referrer })
    vi.stubGlobal('navigator', { userAgent, maxTouchPoints })
}

describe('first visit', () => {
    beforeEach(() => {
        localStorage.clear()
        vi.useFakeTimers({ now: new Date('2027-01-10T00:00:00Z') })
    })

    afterEach(() => {
        vi.useRealTimers()
        vi.restoreAllMocks()
        vi.unstubAllGlobals()
    })

    describe('currentVisit', () => {
        it('takes the campaign, the host of the referrer without its path, and the device', () => {
            openPage({ search: '?utm_source=newsletter&utm_campaign=winter&doc=secret', referrer: 'https://www.pinterest.com/pin/1?q=x' })
            expect(currentVisit()).toEqual({
                utmSource: 'newsletter', utmCampaign: 'winter', referrerHost: 'www.pinterest.com', device: 'desktop'
            })
        })

        it('keeps only the device when the address was typed in', () => {
            openPage()
            expect(currentVisit()).toEqual({ device: 'desktop' })
        })

        it('leaves out empty campaign tags and those longer than the contract allows', () => {
            openPage({ search: `?utm_source=%20&utm_campaign=${'x'.repeat(101)}` })
            expect(currentVisit()).toEqual({ device: 'desktop' })
        })

        it.each([
            'https://www.math-on-canvas.com/en',
            'https://math-on-canvas.com/',
            'https://api.math-on-canvas.com/auth/callback',
            'https://accounts.google.com/',
            'https://checkout.stripe.com/'
        ])('is not a new visit when the page was opened from %s', (referrer) => {
            openPage({ referrer })
            expect(currentVisit()).toBeNull()
        })

        it('takes a foreign host that only ends like ours', () => {
            openPage({ referrer: 'https://evil-math-on-canvas.com/' })
            expect(currentVisit()).toMatchObject({ referrerHost: 'evil-math-on-canvas.com' })
        })

        it('ignores a referrer without a host', () => {
            openPage({ referrer: 'android-app:' })
            expect(currentVisit()).toEqual({ device: 'desktop' })
        })

        it.each([
            ['mobile', 'Mozilla/5.0 (iPhone; CPU iPhone OS 19_0 like Mac OS X) Mobile/15E148 Safari/604.1', 5],
            ['mobile', 'Mozilla/5.0 (Linux; Android 16; Pixel 9) Chrome/143.0 Mobile Safari/537.36', 5],
            ['tablet', 'Mozilla/5.0 (Linux; Android 16; SM-X910) Chrome/143.0 Safari/537.36', 10],
            ['tablet', 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) Version/19.0 Safari/605.1.15', 5],
            ['desktop', 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) Version/19.0 Safari/605.1.15', 0],
            ['desktop', WINDOWS, 10]
        ])('says %s for %s with %d touch points', (device, userAgent, maxTouchPoints) => {
            openPage({ userAgent, maxTouchPoints })
            expect(currentVisit()).toEqual({ device })
        })
    })

    it('keeps the first visit and does not replace it with a later one', () => {
        keepFirstVisit({ utmSource: 'newsletter', device: 'desktop' })
        vi.advanceTimersByTime(89 * DAY_MS)
        keepFirstVisit({ referrerHost: 'www.google.com', device: 'mobile' })
        expect(readFirstVisit()).toEqual({ utmSource: 'newsletter', device: 'desktop' })
    })

    it('forgets the record after 90 days and takes the next visit', () => {
        keepFirstVisit({ utmSource: 'newsletter' })
        vi.advanceTimersByTime(90 * DAY_MS)
        expect(readFirstVisit()).toBeUndefined()
        expect(localStorage.getItem(KEY)).toBeNull()
        keepFirstVisit({ referrerHost: 'www.google.com' })
        expect(readFirstVisit()).toEqual({ referrerHost: 'www.google.com' })
    })

    it.each(['{broken', 'null', '{"utmSource":"x"}', '{"utmSource":"x","savedAt":99999999999999}'])(
        'does not use the record %s', (raw) => {
            localStorage.setItem(KEY, raw)
            expect(readFirstVisit()).toBeUndefined()
            keepFirstVisit({ device: 'desktop' })
            expect(readFirstVisit()).toEqual({ device: 'desktop' })
        }
    )

    it('writes nothing for a page opened from our own site', () => {
        keepFirstVisit(null)
        expect(localStorage.getItem(KEY)).toBeNull()
    })

    it('removes the record', () => {
        keepFirstVisit({ device: 'desktop' })
        removeFirstVisit()
        expect(localStorage.getItem(KEY)).toBeNull()
    })

    it('survives a blocked storage', () => {
        vi.stubGlobal('localStorage', {
            getItem: () => { throw new Error('SecurityError') },
            setItem: () => { throw new Error('SecurityError') },
            removeItem: () => { throw new Error('SecurityError') }
        })
        expect(() => keepFirstVisit({ device: 'desktop' })).not.toThrow()
        expect(() => removeFirstVisit()).not.toThrow()
        expect(readFirstVisit()).toBeUndefined()
    })
})
