import ReactGA from 'react-ga4'
import { clearAnalyticsStorage } from '@/lib/consent/clearAnalyticsStorage'
import { consentManager, type ConsentState } from '@/lib/consent/consentManager'

const STORAGE_KEY = 'moc_internal'

export const ALLOWED_ANALYTICS_HOSTNAMES = new Set([
    'www.math-on-canvas.com',
    'math-on-canvas.com'
])

export const isAllowedAnalyticsHostname = (hostname: string): boolean =>
    ALLOWED_ANALYTICS_HOSTNAMES.has(hostname.toLowerCase())

const getMeasurementId = () => process.env.NEXT_PUBLIC_GA_MEASUREMENT_ID
const isProduction = () => process.env.NODE_ENV === 'production'
/** The rollback switch: a build that ignores refusals must never come back (BL-0084). Any value turns GA4 off. */
const isSwitchedOff = () => Boolean(process.env.NEXT_PUBLIC_ANALYTICS_DISABLED)

const canRunHere = (): boolean =>
    isProduction() && !isSwitchedOff() && Boolean(getMeasurementId()) && isAllowedAnalyticsHostname(window.location.hostname)

interface PendingHit {
    isPageView: boolean
    send: () => void
}

const PENDING_LIMIT = 20

let listening = false
let configured = false
/** Set together with the stored flag, so the mark works on this page even when storage is blocked. */
let markedInternal = false
let pending: PendingHit[] = []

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
    markedInternal = true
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

export const syncInternalFromRole = (role: string | undefined): void => {
    if (role !== 'admin') return
    markInternal()
    if (consentManager.getState() === 'granted') {
        ReactGA.gtag('set', { traffic_type: 'internal' })
        ReactGA.gtag('set', 'user_properties', { internal: true })
    }
}

/** Google's own switch: while it is on, the loaded gtag.js sends nothing and sets no cookies. */
const setGaDisabled = (disabled: boolean) => {
    Object.assign(window, { [`ga-disable-${getMeasurementId()}`]: disabled })
}

const startGa4 = () => {
    const measurementId = getMeasurementId()!
    const internal = markedInternal || isInternal()
    // gtag `config` sends its own page_view unless told not to; the first page_view comes from
    // AnalyticsInit instead. page_location never carries the query, so one-shot markers like
    // ?auth_result / ?auth_error never reach GA4 (BL-0009).
    const gtagOptions = {
        ...(internal ? { traffic_type: 'internal' } : {}),
        send_page_view: false,
        page_location: pageLocation(window.location.pathname)
    }
    setGaDisabled(false)
    // A second ReactGA.initialize sends no `config`, and after a withdrawal the cookies are gone.
    if (configured) ReactGA.gtag('config', measurementId, gtagOptions)
    else ReactGA.initialize(measurementId, { gtagOptions })
    configured = true
    ReactGA.gtag('set', 'user_properties', { internal })
}

const sendPending = () => {
    const hits = pending
    pending = []
    for (const hit of hits) hit.send()
}

const onConsentChange = (state: ConsentState) => {
    if (state === 'granted') {
        startGa4()
        sendPending()
        return
    }
    if (state === 'unavailable') {
        pending = []
        return
    }
    setGaDisabled(true)
    if (state === 'resolving') return
    // The page the visitor is on is worth sending if they accept; the rest is not kept.
    pending = state === 'denied' ? [] : pending.filter((hit) => hit.isPageView).slice(-1)
    clearAnalyticsStorage()
}

export const initAnalytics = () => {
    if (typeof window === 'undefined' || listening) return
    listening = true
    readInternalFromQuery()
    consentManager.subscribe(onConsentChange)
    consentManager.start({ available: canRunHere() })
}

const keepPending = (hit: PendingHit) => {
    if (pending.length >= PENDING_LIMIT) {
        if (!hit.isPageView) return
        pending.shift()
    }
    pending.push(hit)
}

const sendOrKeep = (hit: PendingHit) => {
    if (typeof window === 'undefined') return
    const state = consentManager.check()
    if (state === 'granted') hit.send()
    else if (state === 'resolving') keepPending(hit)
    else if (hit.isPageView && (state === 'awaiting' || state === 'rechecking')) pending = [hit]
}

type EventParams = Record<string, unknown> | undefined

/** `params` may be a function: it is called only when the event is really sent, so it may read analytics storage. */
export const trackAnalyticsEvent = (
    eventName: string,
    params?: EventParams | (() => EventParams)
) => {
    sendOrKeep({
        isPageView: false,
        send: () => ReactGA.event(eventName, typeof params === 'function' ? params() : params)
    })
}

/** Sends page_view for a pathname. The query is never sent (see startGa4). */
export const trackPageView = (pathname: string) => {
    sendOrKeep({
        isPageView: true,
        send: () => {
            const location = pageLocation(pathname)
            // Later events in this page inherit page_location from `set`, not from the URL bar.
            ReactGA.gtag('set', { page_location: location })
            ReactGA.gtag('event', 'page_view', { page_path: pathname, page_location: location })
        }
    })
}

const drainGtag = (timeoutMs: number): Promise<void> => {
    const measurementId = getMeasurementId()
    if (consentManager.getState() !== 'granted' || !measurementId) return Promise.resolve()
    return new Promise((resolve) => {
        const timer = setTimeout(resolve, timeoutMs)
        ReactGA.gtag('get', measurementId, 'client_id', () => {
            clearTimeout(timer)
            resolve()
        })
    })
}

/**
 * Resolves once gtag has processed everything queued before the call (or after `timeoutMs`).
 * Uses a `get` command, which creates no hit: call it before a full-page navigation so the
 * events sent just before it are not lost. While the region is unknown, waits for it first,
 * within the same `timeoutMs`.
 */
export const flushAnalytics = (timeoutMs = 1000): Promise<void> => {
    if (consentManager.getState() !== 'resolving') return drainGtag(timeoutMs)
    const deadline = Date.now() + timeoutMs
    return new Promise((resolve) => {
        const timer = setTimeout(resolve, timeoutMs)
        consentManager.whenResolved(() => {
            clearTimeout(timer)
            resolve(drainGtag(Math.max(0, deadline - Date.now())))
        })
    })
}
