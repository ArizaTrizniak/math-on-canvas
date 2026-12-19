import { afterEach, describe, expect, it, vi } from 'vitest'
import { renderToStaticMarkup } from 'react-dom/server'
import { PricingPage } from './PricingPage'

// Client widgets need the app router, which a static render does not mount; they play no part in the AI pack footer.
vi.mock('@/app/(marketing)/landing/widgets/LanguageSwitch/LandingLanguageSwitch', () => ({ default: () => null }))
vi.mock('./SignUpButton', () => ({ SignUpButton: () => null }))

describe('PricingPage AI pack footer', () => {
    afterEach(() => {
        vi.unstubAllEnvs()
    })

    it.each([
        ['off', 'Purchase opens soon'],
        ['invite', 'Purchase by invitation'],
    ])('shows a notice without a purchase link when PURCHASES=%s', (mode, notice) => {
        vi.stubEnv('PURCHASES', mode)
        const html = renderToStaticMarkup(<PricingPage lang="en" />)
        expect(html).toContain(notice)
        expect(html).not.toContain('Buy in the editor')
    })

    it('links to the editor when PURCHASES=all', () => {
        vi.stubEnv('PURCHASES', 'all')
        const html = renderToStaticMarkup(<PricingPage lang="en" />)
        expect(html).toContain('Buy in the editor')
        expect(html).not.toContain('Purchase opens soon')
    })
})
