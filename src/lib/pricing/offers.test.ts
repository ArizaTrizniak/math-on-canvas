import { describe, expect, it } from 'vitest'
import { pricingOffers } from './offers'

describe('pricingOffers', () => {
    it.each(['off', 'invite'] as const)('lists only the free tiers when PURCHASES=%s', (mode) => {
        expect(pricingOffers(mode).map((offer) => offer.name)).toEqual(['Guest', 'Free'])
    })

    it('adds the AI pack at $5 when purchases are open to everyone', () => {
        const pack = pricingOffers('all').find((offer) => offer.name === 'AI pack')
        expect(pack).toMatchObject({ price: '5', priceCurrency: 'USD' })
    })
})
