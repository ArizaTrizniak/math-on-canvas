import ReactGA from 'react-ga4'
import { getAnalyticsRegion } from '@/common/analytics/analyticsRegion'
import { captureFirstVisit, removeFirstVisit } from '@/common/analytics/firstVisit'

const STORAGE_KEY = 'moc_internal'

export const ALLOWED_ANALYTICS_HOSTNAMES = new Set([
    'www.math-on-canvas.com',
    'math-on-canvas.com'
])

export const isAllowedAnalyticsHostname = (hostname: string): boolean =>
    ALLOWED_ANALYTICS_HOSTNAMES.has(hostname.toLowerCase())

const getMeasurementId = () => process.env.NEXT_PUBLIC_GA_MEASUREMENT_ID
const isProduction = () => process.env.NODE_ENV === 'production'

let initialized = false

/**
 * `localStorage` is a getter on the global object that can throw `SecurityError`
 * in hardened privacy modes (e.g. Safari "Block All Cookies"), so every access
 * is wrapped in its own try/catch and fails closed.
 */
export const isInternal = (): boolean => {
    try {
        if (typeof localStorage === 'undefined') return false
        return localStorage.getItem(STORAGE_KEY) === '1'
    } catch {
        return false
    }
}

export const markInternal = (): void => {
    try {
        if (typeof localStorage === 'undefined') return
        localStorage.setItem(STORAGE_KEY, '1')
    } catch {
        // storage blocked — fail closed, no-op
    }
}

/** `?internal=1` marks this browser permanently across landing and editor on the same origin. */
export const readInternalFromQuery = (): void => {
    try {
        if (typeof window === 'undefined') return
        const params = new URLSearchParams(window.location.search)
        if (params.get('internal') === '1') markInternal()
    } catch {
        // fail closed, no-op
    }
}

const pageLocation = (pathname: string) => window.location.origin + pathname

const canRunHere = (): boolean =>
    isProduction() && Boolean(getMeasurementId()) && isAllowedAnalyticsHostname(window.location.hostname)

/** What waits until the region is known; null after that. */
let waiting: (() => void)[] | null = []

/** Runs the action as soon as GA4 runs, never where it does not. Records for statistics are written only through it. */
export const whenAnalyticsRuns = (action: () => void): void => {
    if (typeof window === 'undefined') return
    if (waiting) waiting.push(action)
    else if (initialized) action()
}

export const syncInternalFromRole = (role: string | undefined): void => {
    if (role !== 'admin') return
    markInternal()
    whenAnalyticsRuns(() => {
        ReactGA.gtag('set', { traffic_type: 'internal' })
        ReactGA.gtag('set', 'user_properties', { internal: true })
    })
}

/** The backend creates ids as `usr_` and 12 random hex characters. Anything else, an email above all, must not reach GA4. */
const ACCOUNT_ID = /^usr_[0-9a-f]{12}$/

let currentUserId: string | null = null

/**
 * Joins the visits of one account from several browsers; the editor does the same. Null after a sign-out.
 * Without a sign-in nothing is sent: `null` would add an empty `uid` to every hit of a guest.
 */
export const setAnalyticsUserId = (userId: string | null): void => {
    const next = userId && ACCOUNT_ID.test(userId) ? userId : null
    if (next === currentUserId) return
    currentUserId = next
    whenAnalyticsRuns(() => ReactGA.gtag('set', { user_id: next }))
}

const startGa4 = () => {
    const internal = isInternal()
    // gtag `config` sends its own page_view unless told not to; the first page_view comes from
    // AnalyticsInit instead. page_location never carries the query, so one-shot markers like
    // ?auth_result / ?auth_error never reach GA4 (BL-0009).
    ReactGA.initialize(getMeasurementId()!, {
        gtagOptions: {
            ...(internal ? { traffic_type: 'internal' } : {}),
            send_page_view: false,
            page_location: pageLocation(window.location.pathname)
        }
    })
    ReactGA.gtag('set', 'user_properties', { internal })
    initialized = true
}

/** European visitors who came before 0.11.0 still have the GA4 cookies. */
const removeGaCookies = () => {
    for (const cookie of document.cookie.split(';')) {
        const name = cookie.split('=')[0].trim()
        if (name.startsWith('_ga')) document.cookie = `${name}=; max-age=0; path=/; domain=.math-on-canvas.com`
    }
}

const start = async (): Promise<boolean> => {
    if (typeof window === 'undefined') return false
    readInternalFromQuery()
    captureFirstVisit(whenAnalyticsRuns)
    if (canRunHere()) {
        const region = await getAnalyticsRegion()
        if (region === 'allowed') startGa4()
        // Not after an error: a US visitor would come back to GA4 as a new user.
        if (region === 'blocked') {
            removeGaCookies()
            removeFirstVisit()
        }
    }
    const hits = waiting ?? []
    waiting = null
    hits.forEach(whenAnalyticsRuns)
    return initialized
}

let started: Promise<boolean> | undefined

/** Starts GA4 where it may run. Resolves with whether it runs; later calls return the same answer. */
export const initAnalytics = (): Promise<boolean> => (started ??= start())

export const trackAnalyticsEvent = (
    eventName: string,
    params?: Record<string, unknown>
) => {
    whenAnalyticsRuns(() => ReactGA.event(eventName, params))
}

/** Sends page_view for a pathname. The query is never sent (see startGa4). */
export const trackPageView = (pathname: string) => {
    whenAnalyticsRuns(() => {
        const location = pageLocation(pathname)
        // Later events in this page inherit page_location from `set`, not from the URL bar.
        ReactGA.gtag('set', { page_location: location })
        ReactGA.gtag('event', 'page_view', { page_path: pathname, page_location: location })
    })
}

/**
 * Resolves once the region is known and gtag has processed everything queued before the call (or after `timeoutMs`).
 * Uses a `get` command, which creates no hit: call it before a full-page navigation so the
 * events sent just before it are not lost.
 */
export const flushAnalytics = (timeoutMs = 1000): Promise<void> => {
    const timeout = new Promise<void>((resolve) => { setTimeout(resolve, timeoutMs) })
    const processed = initAnalytics().then((running) => {
        if (running) return new Promise<void>((resolve) => { ReactGA.gtag('get', getMeasurementId(), 'client_id', resolve) })
    })
    return Promise.race([processed, timeout])
}
