import { isConsentRequiredHere } from './regionCheck'
import {
    CONSENT_POLICY_VERSION,
    CONSENT_STORAGE_KEY,
    DAY_MS,
    acceptedTimeLeft,
    latestConsent,
    mayAskAgain,
    parseConsent,
    readConsent,
    removeConsent,
    saveConsent,
    type StoredConsent,
} from './storage'

/**
 * - `resolving`: it is not known yet whether this visitor has to be asked;
 * - `rechecking`: the same after an old refusal, so GA4 stays off whatever the answer is;
 * - `awaiting`: consent is required and not given;
 * - `unavailable`: analytics cannot run in this build or on this host.
 */
export type ConsentState = 'resolving' | 'rechecking' | 'awaiting' | 'granted' | 'denied' | 'unavailable'
type ConsentListener = (state: ConsentState) => void

/** Carries a refusal that could not be stored to the other open tabs. */
const REFUSAL_CHANNEL = 'moc_cookie_consent'

export function createConsentManager() {
    let state: ConsentState = 'resolving'
    let started = false
    const listeners = new Set<ConsentListener>()

    /** The answer of this page that storage did not take. */
    let unsavedAnswer: StoredConsent | null = null
    /** The last stored answer this page knows of: it stays in force while the storage cannot be read. */
    let storedAnswer: StoredConsent | null = null
    /** What the current region lookup (running or answered) is about; null while a stored answer decides. */
    let lookupReason: string | null = null
    let lookupNumber = 0
    let expiryTimer: ReturnType<typeof setTimeout> | undefined
    let refusals: BroadcastChannel | null = null

    function enter(next: ConsentState): void {
        if (state === next) return
        state = next
        for (const listener of [...listeners]) listener(next)
    }

    function subscribe(listener: ConsentListener): () => void {
        listeners.add(listener)
        return () => { listeners.delete(listener) }
    }

    /** The answer in force. An acceptance that has run out is dropped here and counts as no answer. */
    function currentAnswer(): StoredConsent | null {
        const read = readConsent()
        if (read !== undefined) storedAnswer = read
        const answer = latestConsent(unsavedAnswer, storedAnswer)
        if (answer !== unsavedAnswer) unsavedAnswer = null
        if (answer?.status !== 'accepted' || acceptedTimeLeft(answer) > 0) return answer
        unsavedAnswer = null
        if (read !== undefined) removeConsent() // unread, the record may already be a newer refusal
        return null
    }

    function answerDecides(next: 'granted' | 'denied'): void {
        lookupReason = null
        lookupNumber += 1
        enter(next)
    }

    /** Asks for the region once per reason. An answer that arrives after a newer decision is ignored. */
    function lookUpRegion(reason: string, meanwhile: ConsentState, whenNotRequired: ConsentState): void {
        if (lookupReason === reason) return
        lookupReason = reason
        const number = lookupNumber += 1
        enter(meanwhile)
        void isConsentRequiredHere().then((required) => {
            // Another tab may have stored an answer whose storage event has not arrived yet.
            if (number === lookupNumber) evaluate()
            if (number === lookupNumber) enter(required ? 'awaiting' : whenNotRequired)
        })
    }

    /** gtag.js sends events on its own, so an open page has to notice the end of the consent by itself. */
    function watchExpiry(answer: StoredConsent): void {
        expiryTimer = setTimeout(evaluate, Math.min(acceptedTimeLeft(answer), DAY_MS))
    }

    function evaluate(): void {
        clearTimeout(expiryTimer)
        const answer = currentAnswer()
        if (answer?.status === 'accepted') {
            watchExpiry(answer)
            answerDecides('granted')
        } else if (!answer) {
            lookUpRegion('no answer', 'resolving', 'granted')
        } else if (mayAskAgain(answer)) {
            lookUpRegion(`refused ${answer.updatedAt}`, 'rechecking', 'denied')
        } else {
            answerDecides('denied')
        }
    }

    /** The state after re-reading the stored answer and its term: ask here before touching GA4 or analytics records. */
    function check(): ConsentState {
        if (started && state !== 'unavailable') evaluate()
        return state
    }

    /**
     * Matters only while the storage cannot be read. Events may be late: a newer answer stays,
     * and a removal ends an acceptance but never a refusal.
     */
    function answerAfterEvent(told: StoredConsent | null): StoredConsent | null {
        if (told) return latestConsent(storedAnswer, told)
        return storedAnswer?.status === 'rejected' ? storedAnswer : null
    }

    function listenToOtherTabs(): void {
        window.addEventListener('storage', ({ key, newValue }) => {
            if (key !== CONSENT_STORAGE_KEY && key !== null) return
            storedAnswer = answerAfterEvent(parseConsent(newValue))
            evaluate()
        })
        try {
            refusals = new BroadcastChannel(REFUSAL_CHANNEL)
            refusals.onmessage = ({ data }: MessageEvent<StoredConsent>) => {
                unsavedAnswer = latestConsent(unsavedAnswer, data)
                evaluate()
            }
        } catch {
            // no BroadcastChannel: only this tab knows about a refusal that was not stored
        }
    }

    function answer(status: StoredConsent['status']): { saved: boolean } {
        if (!started || state === 'unavailable') return { saved: false }
        const consent = { status, updatedAt: new Date().toISOString(), version: CONSENT_POLICY_VERSION }
        if (status === 'rejected') answerDecides('denied') // GA4 stops before anything that can fail
        const saved = saveConsent(consent)
        if (saved) storedAnswer = consent
        unsavedAnswer = saved ? null : consent
        if (!saved && status === 'rejected') refusals?.postMessage(consent)
        evaluate()
        return { saved }
    }

    return {
        /** Call once per page. `available`: whether analytics can run in this build and on this host. */
        start({ available }: { available: boolean }): void {
            if (started) return
            started = true
            if (!available) return enter('unavailable')
            // Subscribed before the first read, so an answer given in between is not missed.
            listenToOtherTabs()
            window.addEventListener('pageshow', evaluate)
            document.addEventListener('visibilitychange', evaluate)
            evaluate()
        },
        check,
        getState: (): ConsentState => state,
        accept: () => answer('accepted'),
        reject: () => answer('rejected'),
        subscribe,
        /** Runs `callback` as soon as it is known whether GA4 may run (at once when it already is). */
        whenResolved(callback: () => void): void {
            if (check() !== 'resolving') return callback()
            const unsubscribe = subscribe(() => {
                if (state === 'resolving') return
                unsubscribe()
                callback()
            })
        },
    }
}

export const consentManager = createConsentManager()
