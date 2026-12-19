import { describe, expect, it } from 'vitest'
import { aiPackAction, parsePurchaseMode } from './purchaseMode'

describe('parsePurchaseMode', () => {
    it.each(['off', 'invite', 'all'] as const)('accepts %s', (value) => {
        expect(parsePurchaseMode(value)).toBe(value)
    })

    it.each([undefined, '', 'ALL', 'on', 'true'])('treats %s as off', (value) => {
        expect(parsePurchaseMode(value)).toBe('off')
    })
})

describe('aiPackAction', () => {
    it('shows a disabled "opens soon" notice when purchases are off', () => {
        expect(aiPackAction('off')).toEqual({ kind: 'notice', labelKey: 'ctaSoon' })
    })

    it('shows a disabled "by invitation" notice when purchases are invite-only', () => {
        expect(aiPackAction('invite')).toEqual({ kind: 'notice', labelKey: 'ctaInvite' })
    })

    it('links to the editor when purchases are open to everyone', () => {
        expect(aiPackAction('all')).toEqual({ kind: 'link', href: '/editor', labelKey: 'cta' })
    })
})
