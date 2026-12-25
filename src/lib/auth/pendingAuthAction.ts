import { AUTH_MODAL_TRIGGERS, type AuthModalTrigger } from '@/common/analytics/events'
import { consentManager } from '@/lib/consent/consentManager'

/**
 * The trigger of the last sign-in prompt survives the Google redirect in sessionStorage.
 * Same keys as the editor (same origin): the site only writes the trigger and drops a
 * pending editor action left behind, so it cannot fire after a sign-in on the site.
 * The trigger is only a parameter of the `login` / `sign_up` events, so it is stored only
 * while GA4 may run (BL-0084).
 */
const ACTION_KEY = 'moc_pending_auth_action'
const TRIGGER_KEY = 'moc_last_auth_trigger'

const VALID_TRIGGERS: readonly string[] = AUTH_MODAL_TRIGGERS

function readStorage(key: string): string | null {
    try {
        if (typeof sessionStorage === 'undefined') return null
        return sessionStorage.getItem(key)
    } catch {
        return null
    }
}

function writeStorage(key: string, value: string): void {
    try {
        if (typeof sessionStorage === 'undefined') return
        sessionStorage.setItem(key, value)
    } catch {
        // Storage blocked (e.g. Safari "Block All Cookies") — fail closed, no-op
    }
}

function removeStorage(key: string): void {
    try {
        if (typeof sessionStorage === 'undefined') return
        sessionStorage.removeItem(key)
    } catch {
        // fail closed, no-op
    }
}

/** The prompt was opened before it was known whether GA4 may run. */
let heldTrigger: AuthModalTrigger | null = null

consentManager.subscribe((state) => {
    if (state === 'granted' && heldTrigger) writeStorage(TRIGGER_KEY, heldTrigger)
    heldTrigger = null
})

export function writePendingAuthSession(trigger: AuthModalTrigger): void {
    const state = consentManager.getState()
    heldTrigger = state === 'resolving' ? trigger : null
    if (state === 'granted') writeStorage(TRIGGER_KEY, trigger)
    removeStorage(ACTION_KEY)
}

export function dropLastAuthTrigger(): void {
    heldTrigger = null
    removeStorage(TRIGGER_KEY)
}

/**
 * Returns the last trigger if the site knows it (editor triggers give null) and removes it.
 * Call it only while GA4 may run.
 */
export function consumeLastAuthTrigger(): AuthModalTrigger | null {
    const raw = heldTrigger ?? readStorage(TRIGGER_KEY)
    dropLastAuthTrigger()
    return raw && VALID_TRIGGERS.includes(raw) ? raw as AuthModalTrigger : null
}

export function clearPendingAuthSession(): void {
    removeStorage(ACTION_KEY)
    dropLastAuthTrigger()
}
