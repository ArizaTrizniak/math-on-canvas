import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { clearAnalyticsStorage } from './clearAnalyticsStorage'

/** Browser rules that matter here: a cookie is removed only by the same name and domain. */
class CookieJar {
    constructor(public cookies: { name: string; domain: string }[]) {}
    get cookie() { return this.cookies.map(({ name }) => `${name}=1`).join('; ') }
    set cookie(line: string) {
        const [pair, ...attributes] = line.split('; ')
        const domain = attributes.find((attribute) => attribute.startsWith('domain='))?.slice('domain='.length) ?? ''
        expect(attributes).toContain('max-age=0')
        expect(attributes).toContain('path=/')
        this.cookies = this.cookies.filter((cookie) => cookie.name !== pair.split('=')[0] || cookie.domain !== domain)
    }
}

const session = new Map<string, string>()

beforeEach(() => {
    session.clear()
    session.set('moc_analytics_x', '1')
    vi.stubGlobal('window', { location: { hostname: 'www.math-on-canvas.com' } })
    vi.stubGlobal('localStorage', { removeItem: vi.fn() })
    vi.stubGlobal('sessionStorage', {
        get length() { return session.size },
        key: (index: number) => [...session.keys()][index],
        removeItem: (key: string) => session.delete(key),
    })
})

afterEach(() => vi.unstubAllGlobals())

describe('clearAnalyticsStorage', () => {
    it('removes the GA4 cookies from every domain they may be on and keeps the others', () => {
        const jar = new CookieJar([
            { name: '_ga', domain: '.math-on-canvas.com' },
            { name: '_ga_867HQ2RZ7C', domain: '.math-on-canvas.com' },
            { name: '_ga', domain: '.www.math-on-canvas.com' },
            { name: '_ga', domain: '' },
            { name: '_gallery', domain: '' },
            { name: 'lang', domain: '' },
        ])
        vi.stubGlobal('document', jar)

        clearAnalyticsStorage()

        expect(jar.cookies.map(({ name }) => name)).toEqual(['_gallery', 'lang'])
    })

    it('still clears the storages when document.cookie throws', () => {
        vi.stubGlobal('document', { get cookie() { throw new Error('SecurityError') } })

        expect(clearAnalyticsStorage).not.toThrow()

        expect(session.size).toBe(0)
        expect(localStorage.removeItem).toHaveBeenCalledWith('moc_first_visit')
    })
})
