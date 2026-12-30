// @vitest-environment happy-dom
import { afterEach, describe, expect, it, vi } from 'vitest'
import { renderToStaticMarkup } from 'react-dom/server'
import { LANGUAGES, type LanguageCode } from '@/lib/i18n/constants'
import pricingEN from '@/lib/i18n/locales/en/pricing.json'
import pricingRU from '@/lib/i18n/locales/ru/pricing.json'
import pricingES from '@/lib/i18n/locales/es/pricing.json'
import pricingDE from '@/lib/i18n/locales/de/pricing.json'
import { generateMetadata } from '@/app/[lang]/layout'
import { LandingPage } from './LandingPage'
import type { LandingCTALink } from './widgets/LandingCTALink/LandingCTALink'

// Client widgets need the app router or the auth context, which a static render does not mount.
vi.mock('./widgets/LanguageSwitch/LandingLanguageSwitch', () => ({ default: () => null }))
vi.mock('./widgets/LandingAuthSlot/LandingAuthSlot', () => ({ LandingAuthSlot: () => null }))
vi.mock('./widgets/LandingFilmstrip/LandingFilmstrip', () => ({ LandingFilmstrip: () => null }))
// The click handler is not in static markup, so the links that send cta_click get an attribute.
vi.mock('./widgets/LandingCTALink/LandingCTALink', () => ({
    LandingCTALink: ({ href, testId, children }: Parameters<typeof LandingCTALink>[0]) => (
        <a href={href} data-testid={testId} data-sends-cta-click="">{children}</a>
    ),
}))

const pricing = { en: pricingEN, ru: pricingRU, es: pricingES, de: pricingDE }
const CROSSWORD_WORD = { en: /crossword/i, ru: /кроссворд/i, es: /crucigrama/i, de: /kreuzworträtsel/i }
const CTA_LABEL = { en: 'Make a crossword', ru: 'Составить кроссворд', es: 'Crear un crucigrama', de: 'Kreuzworträtsel erstellen' }
const LANGUAGE_CODES = LANGUAGES.map(({ code }) => code)

function render(lang: LanguageCode): Element {
    const root = document.createElement('div')
    root.innerHTML = renderToStaticMarkup(<LandingPage lang={lang} />)
    return root
}

function select(root: Element, selector: string): Element {
    const element = root.querySelector(selector)
    if (!element) throw new Error(`${selector} is missing`)
    return element
}

function matching(root: Element, selector: string, pattern: RegExp): Element[] {
    return [...root.querySelectorAll(selector)].filter((element) => pattern.test(element.textContent ?? ''))
}

describe('LandingPage crosswords', () => {
    afterEach(() => {
        vi.unstubAllEnvs()
    })

    it.each(LANGUAGE_CODES)('%s: the page title and description name crosswords', async (lang) => {
        const metadata = await generateMetadata({ params: Promise.resolve({ lang }) })
        expect(metadata.title).toMatch(CROSSWORD_WORD[lang])
        expect(metadata.description).toMatch(CROSSWORD_WORD[lang])
    })

    it.each(LANGUAGE_CODES)('%s: the narrative and one feature name crosswords', (lang) => {
        const page = render(lang)
        expect(select(page, '.landing__narrative').textContent).toMatch(CROSSWORD_WORD[lang])
        expect(matching(page, '.landing__features li', CROSSWORD_WORD[lang])).toHaveLength(1)
    })

    it.each(LANGUAGE_CODES)('%s: the block button opens the editor', (lang) => {
        const button = select(render(lang), '[data-testid="landing-crossword"]')
        expect(button.textContent).toBe(CTA_LABEL[lang])
        expect(button.getAttribute('href')).toBe('/editor')
    })

    it.each(LANGUAGE_CODES)('%s: the examples link opens the catalog crosswords', (lang) => {
        const link = select(render(lang), '[data-testid="landing-crossword-examples"]')
        expect(link.getAttribute('href')).toBe(`/${lang}/catalog/category/crosswords-puzzles`)
    })

    it.each(LANGUAGE_CODES)('%s: only links to the editor send cta_click', (lang) => {
        const links = [...render(lang).querySelectorAll('[data-sends-cta-click]')]
        for (const link of links) expect(link.getAttribute('href')).toMatch(/^\/editor(\?doc=|$)/)
        expect(links.length).toBeGreaterThan(0)
    })

    it.each(LANGUAGE_CODES)('%s: the crossword FAQ answer, and only it, links to pricing', (lang) => {
        const page = render(lang)
        const [answer] = matching(page, '.landing__faq-item', CROSSWORD_WORD[lang])
        expect([...page.querySelectorAll('.landing__faq-item a')]).toEqual([...answer.querySelectorAll('a')])
        expect(select(answer, 'a').getAttribute('href')).toBe(`/${lang}/pricing`)
    })

    it.each(LANGUAGE_CODES)('%s: a closed purchase is a notice next to the pricing link', (lang) => {
        const { ctaSoon, ctaInvite } = pricing[lang].tiers.aiPack
        for (const [mode, label] of [['off', ctaSoon], ['invite', ctaInvite]]) {
            vi.stubEnv('PURCHASES', mode)
            const actions = select(render(lang), '.landing__crossword-ai-actions')
            expect(select(actions, 'span').textContent).toBe(label)
            expect([...actions.querySelectorAll('a')].map((a) => a.getAttribute('href'))).toEqual([`/${lang}/pricing`])
        }
    })

    it.each(LANGUAGE_CODES)('%s: an open purchase is a link to the editor', (lang) => {
        vi.stubEnv('PURCHASES', 'all')
        const [buy] = select(render(lang), '.landing__crossword-ai-actions').querySelectorAll('a')
        expect(buy.textContent).toBe(pricing[lang].tiers.aiPack.cta)
        expect(buy.getAttribute('href')).toBe('/editor')
    })
})

describe('LandingPage poster from sheets', () => {
    // The names of the menu item in the editor (toolbar.json, pageFormat.sheetsItem).
    const MENU_ITEM = { en: 'Poster from sheets…', ru: 'Постер из листов…', es: 'Póster de hojas…', de: 'Poster aus Blättern…' }

    it.each(LANGUAGE_CODES)('%s: the steps and the FAQ answer name the menu item of the editor', (lang) => {
        const page = render(lang)
        expect(page.querySelectorAll('.landing__poster-steps li')).toHaveLength(4)
        expect(select(page, '.landing__poster-steps').textContent).toContain(MENU_ITEM[lang])
        expect(matching(page, '.landing__faq-item', new RegExp(MENU_ITEM[lang]))).toHaveLength(1)
    })

    it.each(LANGUAGE_CODES)('%s: the buttons open the editor and the poster of the video', (lang) => {
        const page = render(lang)
        expect(select(page, '[data-testid="landing-poster"]').getAttribute('href')).toBe('/editor')
        expect(select(page, '[data-testid="landing-poster-example"]').getAttribute('href')).toBe('/editor?doc=4e607050-012b-427d-8224-258c93811a16')
    })

    it('does not load the video before a click', () => {
        const page = render('en')
        expect(page.querySelector('video')).toBeNull()
        expect(select(page, '.landing__poster-play').getAttribute('aria-label')).toBeTruthy()
    })
})
