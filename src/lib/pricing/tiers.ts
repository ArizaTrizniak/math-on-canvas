export type TierId = 'guest' | 'free' | 'crosswords' | 'pro'

export interface Tier {
    id: TierId
    highlighted: boolean
    comingSoon: boolean
    featureKeys: string[]
}

export const TIERS: Tier[] = [
    {
        id: 'guest',
        highlighted: false,
        comingSoon: false,
        featureKeys: ['editor', 'latex', 'shapes3d', 'shapes2d', 'text', 'tools', 'export', 'languages', 'crosswordPreview'],
    },
    {
        id: 'free',
        highlighted: true,
        comingSoon: false,
        featureKeys: ['editor', 'latex', 'shapes3d', 'shapes2d', 'text', 'tools', 'export', 'languages', 'sourceSave', 'crosswordPreview'],
    },
    {
        id: 'crosswords',
        highlighted: false,
        comingSoon: true,
        featureKeys: ['crosswordPreview', 'crosswordPassUnlimited', 'crosswordNoAutoRenew', 'crosswordAlwaysPrint', 'crosswordBuyInEditor'],
    },
    {
        id: 'pro',
        highlighted: false,
        comingSoon: true,
        featureKeys: ['editor', 'latex', 'shapes3d', 'shapes2d', 'text', 'tools', 'export', 'languages', 'sourceSave', 'ai', 'cloud', 'share'],
    },
]