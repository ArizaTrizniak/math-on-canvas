import { afterEach, describe, expect, it, vi } from 'vitest'
import { renderToStaticMarkup } from 'react-dom/server'
import { PricingPage } from './PricingPage'

// Client widgets need the app router, which a static render does not mount; they play no part in the AI pack footer.
vi.mock('@/app/(marketing)/landing/widgets/LanguageSwitch/LandingLanguageSwitch', () => ({ default: () => null }))
vi.mock('./SignUpButton', () => ({ SignUpButton: () => null }))

function renderAiPackCard(): string {
    const html = renderToStaticMarkup(<PricingPage lang="en" />)
    const start = html.indexOf('pricing-card--paid')
    expect(start, 'AI pack card is missing').toBeGreaterThan(-1)
    return html.slice(start, html.indexOf('</article>', start))
}

describe('PricingPage AI pack footer', () => {
    afterEach(() => {
        vi.unstubAllEnvs()
    })

    it.each([
        ['off', 'Purchase opens soon'],
        ['invite', 'Purchase by invitation'],
    ])('shows a notice and no link when PURCHASES=%s', (mode, notice) => {
        vi.stubEnv('PURCHASES', mode)
        const card = renderAiPackCard()
        expect(card).toContain(notice)
        expect(card).not.toContain('<a')
    })

    it('links to the editor when PURCHASES=all', () => {
        vi.stubEnv('PURCHASES', 'all')
        expect(renderAiPackCard()).toMatch(/<a [^>]*href="\/editor"[^>]*>Buy in the editor<\/a>/)
    })
})
