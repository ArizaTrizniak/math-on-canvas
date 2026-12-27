export type TierId = 'guest' | 'free' | 'aiPack'

export interface Tier {
    id: TierId
    highlighted: boolean
    featureKeys: string[]
}

const GUEST_FEATURES = ['editor', 'latex', 'shapes3d', 'shapes2d', 'text', 'tools', 'export', 'catalog', 'languages', 'sell']

export const TIERS: Tier[] = [
    {
        id: 'guest',
        highlighted: false,
        featureKeys: GUEST_FEATURES,
    },
    {
        id: 'free',
        highlighted: true,
        featureKeys: [...GUEST_FEATURES, 'sourceSave'],
    },
    {
        id: 'aiPack',
        highlighted: false,
        featureKeys: ['aiActions', 'aiActionCost', 'aiNoExpiry', 'aiRefund'],
    },
]
