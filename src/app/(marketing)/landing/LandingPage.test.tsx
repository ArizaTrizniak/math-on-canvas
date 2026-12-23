import { afterEach, describe, expect, it, vi } from 'vitest'
import { renderToStaticMarkup } from 'react-dom/server'
import { LANGUAGES, type LanguageCode } from '@/lib/i18n/constants'
import pricingEN from '@/lib/i18n/locales/en/pricing.json'
import pricingRU from '@/lib/i18n/locales/ru/pricing.json'
import pricingES from '@/lib/i18n/locales/es/pricing.json'
import pricingDE from '@/lib/i18n/locales/de/pricing.json'
import { buildLandingJsonLd } from '@/features/landing/jsonld'
import { LandingPage } from './LandingPage'

// Client widgets need the app router or the auth context, which a static render does not mount.
vi.mock('./widgets/LanguageSwitch/LandingLanguageSwitch', () => ({ default: () => null }))
vi.mock('./widgets/LandingAuthSlot/LandingAuthSlot', () => ({ LandingAuthSlot: () => null }))
vi.mock('./widgets/LandingFilmstrip/LandingFilmstrip', () => ({ LandingFilmstrip: () => null }))

const pricing = { en: pricingEN, ru: pricingRU, es: pricingES, de: pricingDE }
const CROSSWORD_WORD = { en: /crossword/i, ru: /кроссворд/i, es: /crucigrama/i, de: /kreuzworträtsel/i }
const LANGUAGE_CODES = LANGUAGES.map(({ code }) => code)

function renderBlock(lang: LanguageCode, blockClass: string): string {
    const html = renderToStaticMarkup(<LandingPage lang={lang} />)
    const start = html.indexOf(`class="${blockClass}"`)
    expect(start, `${blockClass} is missing`).toBeGreaterThan(-1)
    return html.slice(start, html.indexOf('</section>', start))
}

describe('LandingPage crosswords', () => {
    afterEach(() => {
        vi.unstubAllEnvs()
    })

    it.each(LANGUAGE_CODES)('%s: names crosswords in the description, the features, the block and the FAQ', (lang) => {
        const word = CROSSWORD_WORD[lang]
        expect(buildLandingJsonLd(lang, '')['@graph'][0].description).toMatch(word)
        expect(renderBlock(lang, 'landing__hero')).toMatch(word)
        expect(renderBlock(lang, 'landing__crossword')).toMatch(word)
        expect(renderBlock(lang, 'landing__faq')).toMatch(word)
    })

    it.each(LANGUAGE_CODES)('%s: the block leads to the editor and to pricing', (lang) => {
        const block = renderBlock(lang, 'landing__crossword')
        expect(block).toContain('href="/editor"')
        expect(block).toContain(`href="/${lang}/pricing"`)
    })

    it.each(LANGUAGE_CODES)('%s: the FAQ answer links to pricing', (lang) => {
        expect(renderBlock(lang, 'landing__faq')).toContain(`href="/${lang}/pricing"`)
    })

    it.each(LANGUAGE_CODES)('%s: the purchase status is the one from the pricing page', (lang) => {
        const { ctaSoon, ctaInvite, cta } = pricing[lang].tiers.aiPack
        for (const [mode, label] of [['off', ctaSoon], ['invite', ctaInvite], ['all', cta]]) {
            vi.stubEnv('PURCHASES', mode)
            expect(renderBlock(lang, 'landing__crossword'), mode).toContain(label)
        }
    })
})
