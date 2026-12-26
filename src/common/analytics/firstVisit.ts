/**
 * How the visitor first came to the site; billing stores it with a purchase. The site and the editor share the
 * record: both live on one origin, and either can be the first page. The two copies of this file must stay the same.
 */
export type VisitSource = {
    utmSource?: string
    utmCampaign?: string
    referrerHost?: string
    device?: 'desktop' | 'tablet' | 'mobile'
}

const STORAGE_KEY = 'moc_first_visit'
/** The term is stated in the privacy policy. */
const LIFETIME_MS = 90 * 24 * 60 * 60 * 1000
/** The limit of the billing contract. */
const MAX_UTM_LENGTH = 100

const OWN_HOST = 'math-on-canvas.com'
const SIGN_IN_AND_PAYMENT_HOSTS = ['accounts.google.com', 'checkout.stripe.com']

const isWithinOneVisit = (referrerHost: string): boolean =>
    referrerHost === OWN_HOST || referrerHost.endsWith(`.${OWN_HOST}`) || SIGN_IN_AND_PAYMENT_HOSTS.includes(referrerHost)

const hostOf = (url: string): string | undefined => {
    try {
        return new URL(url).hostname || undefined
    } catch {
        return undefined
    }
}

const utmTag = (params: URLSearchParams, name: string): string | undefined => {
    const value = params.get(name)?.trim()
    return value && value.length <= MAX_UTM_LENGTH ? value : undefined
}

const deviceType = (): VisitSource['device'] => {
    const { userAgent, maxTouchPoints } = navigator
    // Safari on iPad presents itself as a Mac, and no Mac has a touch screen.
    const isIpad = /iPad/.test(userAgent) || (/Macintosh/.test(userAgent) && maxTouchPoints > 1)
    if (isIpad || (/Android/.test(userAgent) && !/Mobile/.test(userAgent))) return 'tablet'
    return /Mobi/.test(userAgent) ? 'mobile' : 'desktop'
}

const withoutEmpty = (source: VisitSource): VisitSource =>
    Object.fromEntries(Object.entries(source).filter(([, value]) => value !== undefined))

/** Null when the page continues a visit. */
const currentVisit = (): VisitSource | null => {
    const referrerHost = hostOf(document.referrer)
    if (referrerHost && isWithinOneVisit(referrerHost)) return null
    const params = new URLSearchParams(location.search)
    return withoutEmpty({
        utmSource: utmTag(params, 'utm_source'),
        utmCampaign: utmTag(params, 'utm_campaign'),
        referrerHost,
        device: deviceType()
    })
}

export const removeFirstVisit = (): void => {
    try {
        localStorage.removeItem(STORAGE_KEY)
    } catch {
        // blocked storage: nothing was saved
    }
}

/** Billing answers 400 to a value of another type, and that would stop the payment. */
const hasOnlyText = (source: object): boolean => Object.values(source).every((value) => typeof value === 'string')

export const readFirstVisit = (): VisitSource | undefined => {
    try {
        const raw = localStorage.getItem(STORAGE_KEY)
        if (!raw) return undefined
        const { savedAt, ...source } = JSON.parse(raw) as VisitSource & { savedAt: number }
        const age = Date.now() - savedAt
        if (age >= 0 && age < LIFETIME_MS && hasOnlyText(source)) return source
    } catch {
        // blocked storage or a broken record
    }
    removeFirstVisit()
    return undefined
}

/** The privacy policy promises this for every page load, also where nothing new is written. */
const removeExpiredVisit = (): void => { readFirstVisit() }

/** Does nothing while an earlier visit is kept. */
const keepFirstVisit = (visit: VisitSource): void => {
    if (readFirstVisit()) return
    try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify({ ...visit, savedAt: Date.now() }))
    } catch {
        // blocked or full storage: the purchase goes without a source
    }
}

/** Must be called at page load: the address is cleaned soon after, long before `whenAllowed` runs the write. */
export const captureFirstVisit = (whenAllowed: (write: () => void) => void): void => {
    removeExpiredVisit()
    const visit = currentVisit()
    if (visit) whenAllowed(() => keepFirstVisit(visit))
}
