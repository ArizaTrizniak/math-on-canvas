/**
 * The visitor's answer about analytics, shared by the site and the editor (same origin, BL-0084).
 * The format is a contract between the two repositories: change it in both.
 */
export const CONSENT_STORAGE_KEY = 'moc_cookie_consent'
/** Version of the consent text. Raise it when the text changes enough to ask again. */
export const CONSENT_POLICY_VERSION = 1

export const DAY_MS = 24 * 60 * 60 * 1000
const ACCEPTED_FOR_MS = 365 * DAY_MS
const REJECTED_FOR_MS = 180 * DAY_MS
/** An acceptance from the future would outlive its term, so only a small clock correction is allowed. */
const CLOCK_TOLERANCE_MS = 5 * 60 * 1000

export interface StoredConsent {
    status: 'accepted' | 'rejected'
    /** ISO-8601 UTC timestamp */
    updatedAt: string
    version: number
}

const answeredAt = (consent: StoredConsent): number => Date.parse(consent.updatedAt)

export function parseConsent(raw: string | null): StoredConsent | null {
    if (!raw) return null
    try {
        const { status, updatedAt, version } = (JSON.parse(raw) ?? {}) as Partial<StoredConsent>
        // A refusal is kept even when the rest of the record is damaged.
        if (status === 'rejected') {
            const date = typeof updatedAt === 'string' && !Number.isNaN(Date.parse(updatedAt)) ? updatedAt : new Date().toISOString()
            return { status, updatedAt: date, version: typeof version === 'number' ? version : CONSENT_POLICY_VERSION }
        }
        if (status !== 'accepted' || typeof updatedAt !== 'string' || typeof version !== 'number') return null
        return Number.isNaN(Date.parse(updatedAt)) ? null : { status, updatedAt, version }
    } catch {
        return null
    }
}

/** `null` means there is no answer; `undefined` means the storage could not be read. */
export function readConsent(): StoredConsent | null | undefined {
    try {
        return parseConsent(localStorage.getItem(CONSENT_STORAGE_KEY))
    } catch {
        return undefined
    }
}

function removeConsent(): void {
    try {
        localStorage.removeItem(CONSENT_STORAGE_KEY)
    } catch {
        // storage blocked: the caller keeps the answer in memory
    }
}

function writeConsent(consent: StoredConsent): boolean {
    try {
        localStorage.setItem(CONSENT_STORAGE_KEY, JSON.stringify(consent))
        return true
    } catch {
        return false
    }
}

/**
 * Returns false when the answer could not be stored. The editor keeps the whole document in
 * localStorage, so the quota can be full: the old answer is removed to make room, and so that
 * an old acceptance does not outlive a refusal.
 */
export function saveConsent(consent: StoredConsent): boolean {
    if (writeConsent(consent)) return true
    removeConsent()
    return writeConsent(consent)
}

/** How long an acceptance still holds; zero or less means it does not. */
export function acceptedTimeLeft(consent: StoredConsent, now = Date.now()): number {
    const age = now - answeredAt(consent)
    if (consent.version < CONSENT_POLICY_VERSION || age < -CLOCK_TOLERANCE_MS) return 0
    return ACCEPTED_FOR_MS - age
}

/** An old refusal still keeps GA4 off; it only allows asking again. */
export function mayAskAgain(rejection: StoredConsent, now = Date.now()): boolean {
    return now - answeredAt(rejection) >= REJECTED_FOR_MS
}

/**
 * A refusal is never dated before the acceptance it ends: the clock may have been set back in between.
 * Where the refusal cannot be stored, the acceptance stays in the storage and the dates are compared.
 */
export function newConsent(status: StoredConsent['status'], replaced: StoredConsent | null): StoredConsent {
    const notBefore = status === 'rejected' && replaced?.status === 'accepted' ? answeredAt(replaced) : 0
    return { status, updatedAt: new Date(Math.max(Date.now(), notBefore)).toISOString(), version: CONSENT_POLICY_VERSION }
}

const inForce = (consent: StoredConsent | null): StoredConsent | null =>
    consent?.status === 'accepted' && acceptedTimeLeft(consent) <= 0 ? null : consent

/** The later of two answers in force; a refusal wins a tie. */
export function latestConsent(first: StoredConsent | null, second: StoredConsent | null): StoredConsent | null {
    const [a, b] = [inForce(first), inForce(second)]
    if (!a || !b) return a ?? b
    if (answeredAt(a) === answeredAt(b)) return a.status === 'rejected' ? a : b
    return answeredAt(a) > answeredAt(b) ? a : b
}
