/**
 * Stands in for consentManager in tests of the code that only asks for the state:
 * vi.mock('@/lib/consent/consentManager', () => import('@/lib/consent/consentManager.test-utils'))
 */
import type { ConsentState } from './consentManager'

let state: ConsentState = 'granted'
const listeners = new Set<(state: ConsentState) => void>()

export function setConsent(next: ConsentState): void {
    state = next
    for (const listener of [...listeners]) listener(next)
}

export const consentManager = {
    getState: () => state,
    check: () => state,
    subscribe(listener: (state: ConsentState) => void) {
        listeners.add(listener)
        return () => { listeners.delete(listener) }
    },
}
