import type { PurchaseMode } from './purchaseMode'

interface Offer {
    '@type': 'Offer'
    name: string
    price: string
    priceCurrency: 'USD'
    description: string
}

const FREE_OFFERS: Offer[] = [
    {
        '@type': 'Offer',
        name: 'Guest',
        price: '0',
        priceCurrency: 'USD',
        description: 'Full editor access, LaTeX formulas, 3D/2D shapes, export to PDF/PNG/SVG. No account required.',
    },
    {
        '@type': 'Offer',
        name: 'Free',
        price: '0',
        priceCurrency: 'USD',
        description: 'Everything in Guest, plus save source files locally for re-editing.',
    },
]

const AI_PACK_OFFER: Offer = {
    '@type': 'Offer',
    name: 'AI pack',
    price: '5',
    priceCurrency: 'USD',
    description: '50 AI actions in the crossword tool. One-time payment, no auto-renewal, never expires.',
}

/** Schema.org offers for the pricing page: the AI pack is listed only while anyone can buy it. */
export function pricingOffers(mode: PurchaseMode): Offer[] {
    return mode === 'all' ? [...FREE_OFFERS, AI_PACK_OFFER] : FREE_OFFERS
}
