import { describe, expect, it } from 'vitest'
import { GET } from '@/app/api/analytics-region/route'
import { NO_ANALYTICS_COUNTRIES, NO_ANALYTICS_TIMEZONES } from './regions'

/** The lines of the IANA zone.tab for the 44 codes: country, zones. */
const ZONE_TAB: Record<string, string[]> = {
    AT: ['Europe/Vienna'], AX: ['Europe/Mariehamn'], BE: ['Europe/Brussels'], BG: ['Europe/Sofia'],
    CH: ['Europe/Zurich'], CY: ['Asia/Nicosia', 'Asia/Famagusta'], CZ: ['Europe/Prague'],
    DE: ['Europe/Berlin', 'Europe/Busingen'], DK: ['Europe/Copenhagen'], EE: ['Europe/Tallinn'],
    ES: ['Europe/Madrid', 'Africa/Ceuta', 'Atlantic/Canary'], FI: ['Europe/Helsinki'], FR: ['Europe/Paris'],
    GB: ['Europe/London'], GF: ['America/Cayenne'], GG: ['Europe/Guernsey'], GI: ['Europe/Gibraltar'],
    GP: ['America/Guadeloupe'], GR: ['Europe/Athens'], HR: ['Europe/Zagreb'], HU: ['Europe/Budapest'],
    IE: ['Europe/Dublin'], IM: ['Europe/Isle_of_Man'], IS: ['Atlantic/Reykjavik'], IT: ['Europe/Rome'],
    JE: ['Europe/Jersey'], LI: ['Europe/Vaduz'], LT: ['Europe/Vilnius'], LU: ['Europe/Luxembourg'],
    LV: ['Europe/Riga'], MF: ['America/Marigot'], MQ: ['America/Martinique'], MT: ['Europe/Malta'],
    NL: ['Europe/Amsterdam'], NO: ['Europe/Oslo'], PL: ['Europe/Warsaw'],
    PT: ['Europe/Lisbon', 'Atlantic/Madeira', 'Atlantic/Azores'], RE: ['Indian/Reunion'],
    RO: ['Europe/Bucharest'], SE: ['Europe/Stockholm'], SI: ['Europe/Ljubljana'], SJ: ['Arctic/Longyearbyen'],
    SK: ['Europe/Bratislava'], YT: ['Indian/Mayotte'],
}

const ask = (country?: string) => GET(new Request('https://www.math-on-canvas.com/api/analytics-region', {
    headers: country === undefined ? {} : { 'x-vercel-ip-country': country },
}))

describe('regions', () => {
    it('lists exactly the 44 countries and territories', () => {
        expect([...NO_ANALYTICS_COUNTRIES].sort()).toEqual(Object.keys(ZONE_TAB).sort())
        expect(NO_ANALYTICS_COUNTRIES.size).toBe(44)
    })

    it('has every IANA zone of these countries', () => {
        expect(Object.values(ZONE_TAB).flat().filter((zone) => !NO_ANALYTICS_TIMEZONES.includes(zone))).toEqual([])
    })

    it('has only zones the runtime knows, without duplicates', () => {
        for (const timeZone of NO_ANALYTICS_TIMEZONES) {
            expect(() => new Intl.DateTimeFormat('en', { timeZone }), timeZone).not.toThrow()
        }
        expect(new Set(NO_ANALYTICS_TIMEZONES).size).toBe(NO_ANALYTICS_TIMEZONES.length)
    })
})

describe('GET /api/analytics-region', () => {
    it.each([...Object.keys(ZONE_TAB), 'de', ' DE '])('blocks GA4 in %j', async (country) => {
        expect(await ask(country).json()).toEqual({ allowed: false })
    })

    it.each([undefined, '', 'XX', 'ZZ', 'T1', 'USA'])('gives no answer for the unknown country %j', async (country) => {
        expect(await ask(country).json()).toEqual({ allowed: null })
    })

    it.each(['US', 'us', 'CA', 'RU', 'TR', 'RS'])('gives %j the zones to compare in the browser', async (country) => {
        expect(await ask(country).json()).toEqual({ allowed: true, blockedTimezones: NO_ANALYTICS_TIMEZONES })
    })

    it.each(['US', 'DE', undefined])('is never cached (%j)', (country) => {
        const { headers } = ask(country)
        expect(headers.get('Cache-Control')).toBe('no-store')
        expect(headers.get('Vary')).toBe('x-vercel-ip-country')
    })
})
