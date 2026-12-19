/**
 * Who may buy the AI pack. Read from the server environment only, so a URL
 * parameter cannot change it. It switches the text on the pricing card; the
 * billing service is what actually refuses a purchase while it is off.
 */
export type PurchaseMode = 'off' | 'invite' | 'all'

const PURCHASE_MODES: readonly PurchaseMode[] = ['off', 'invite', 'all']

export function parsePurchaseMode(value: string | undefined): PurchaseMode {
    return PURCHASE_MODES.find((mode) => mode === value) ?? 'off'
}

export function getPurchaseMode(): PurchaseMode {
    return parsePurchaseMode(process.env.PURCHASES)
}

export type AiPackAction =
    | { kind: 'notice'; labelKey: 'ctaSoon' | 'ctaInvite' }
    | { kind: 'link'; href: string; labelKey: 'cta' }

export function aiPackAction(mode: PurchaseMode): AiPackAction {
    switch (mode) {
        case 'off':
            return { kind: 'notice', labelKey: 'ctaSoon' }
        case 'invite':
            return { kind: 'notice', labelKey: 'ctaInvite' }
        case 'all':
            return { kind: 'link', href: '/editor', labelKey: 'cta' }
    }
}
