import { describe, expect, it } from 'vitest'
import { LANGUAGES, type LanguageCode } from '@/lib/i18n/constants'
import { BASE_URL, LEGAL_SLUGS, OG_IMAGE, SUPPORT_EMAIL } from '@/lib/site'
import { TIERS } from '@/lib/pricing/tiers'
import { buildLegalMetadata, getLegalContent, getLegalPage, interpolateLegalText } from './content'
import landingEN from '@/lib/i18n/locales/en/landing.json'
import landingRU from '@/lib/i18n/locales/ru/landing.json'
import landingES from '@/lib/i18n/locales/es/landing.json'
import landingDE from '@/lib/i18n/locales/de/landing.json'
import pricingEN from '@/lib/i18n/locales/en/pricing.json'
import pricingRU from '@/lib/i18n/locales/ru/pricing.json'
import pricingES from '@/lib/i18n/locales/es/pricing.json'
import pricingDE from '@/lib/i18n/locales/de/pricing.json'

const PRICING_BY_LANG: Record<LanguageCode, typeof pricingEN> = {
    en: pricingEN,
    ru: pricingRU,
    es: pricingES,
    de: pricingDE,
}

const FAQ_BY_LANG = {
    en: landingEN.faq.items,
    ru: landingRU.faq.items,
    es: landingES.faq.items,
    de: landingDE.faq.items,
}

const SELLING_RULES_BY_LANG: Record<LanguageCode, { allowed: RegExp; templateLimit: string }> = {
    en: { allowed: /you (may|can also) sell (the|your) materials/i, templateLimit: 'A new title, color or size alone is not enough.' },
    ru: { allowed: /материалы.* можно (и )?продавать/i, templateLimit: 'Одного нового названия, цвета или размера недостаточно.' },
    es: { allowed: /puedes vender (los|tus) materiales/i, templateLimit: 'No basta con cambiar solo el título, el color o el tamaño.' },
    de: { allowed: /Sie dürfen (die|Ihre) Materialien.* verkaufen/i, templateLimit: 'Nur ein neuer Titel, eine neue Farbe oder eine neue Größe reicht nicht aus.' },
}

describe('legal content & metadata', () => {
    it.each(LANGUAGES.map(({ code }) => code))('the Terms and the FAQ allow selling own materials and limit catalog templates: %s', (code) => {
        const terms = getLegalPage(code, 'terms').sections.flatMap((section) => section.paragraphs).join(' ')
        const { allowed, templateLimit } = SELLING_RULES_BY_LANG[code]
        for (const text of [terms, FAQ_BY_LANG[code].license.a]) {
            expect(text).toMatch(allowed)
            expect(text).toContain(templateLimit)
        }
    })

    it('provides complete localized content for all 4 languages and all 3 legal slugs', () => {
        for (const { code } of LANGUAGES) {
            const bundle = getLegalContent(code)
            expect(bundle.nav.refund.length).toBeGreaterThan(0)
            expect(bundle.nav.terms.length).toBeGreaterThan(0)
            expect(bundle.nav.privacy.length).toBeGreaterThan(0)
            expect(interpolateLegalText(bundle.contactBody, code)).toContain(SUPPORT_EMAIL)
            expect(bundle.contactPhone).toContain('{{phone}}')
            expect(interpolateLegalText(bundle.lastUpdated, code)).not.toContain('{{')

            for (const slug of LEGAL_SLUGS) {
                const page = getLegalPage(code, slug)
                expect(page.meta.title.length).toBeGreaterThan(0)
                expect(page.meta.description.length).toBeGreaterThan(0)
                expect(page.title.length).toBeGreaterThan(0)
                expect(page.sections.length).toBeGreaterThanOrEqual(4)

                for (const section of page.sections) {
                    expect(section.heading.length).toBeGreaterThan(0)
                    expect(section.paragraphs.length).toBeGreaterThan(0)
                    for (const p of section.paragraphs) {
                        const resolved = interpolateLegalText(p, code)
                        expect(resolved).not.toContain('{{')
                    }
                }
            }
        }
    })

    it('builds canonical, hreflang cluster, and own Twitter card metadata for each legal route', () => {
        const meta = buildLegalMetadata('ru', 'refund')
        const page = getLegalPage('ru', 'refund')
        expect(meta.alternates?.canonical).toBe(`${BASE_URL}/ru/refund`)
        expect(meta.alternates?.languages).toEqual({
            en: `${BASE_URL}/en/refund`,
            ru: `${BASE_URL}/ru/refund`,
            es: `${BASE_URL}/es/refund`,
            de: `${BASE_URL}/de/refund`,
            'x-default': `${BASE_URL}/en/refund`,
        })
        expect(meta.twitter).toEqual({
            card: 'summary_large_image',
            title: page.meta.title,
            description: page.meta.description,
            images: [OG_IMAGE.url],
        })
    })

    it('falls back safely to English for prototype property names such as constructor', () => {
        const meta = buildLegalMetadata('constructor', 'refund')
        const enPage = getLegalPage('en', 'refund')
        expect(meta.title).toBe(enPage.meta.title)
        expect(meta.alternates?.canonical).toBe(`${BASE_URL}/en/refund`)
        expect(getLegalContent('constructor' as LanguageCode).nav.refund).toBe('Refund Policy')
    })
})

describe('pricing tiers & locales', () => {
    it.each(['guest', 'free'])('the %s card says that own materials may be sold', (id) => {
        expect(TIERS.find((tier) => tier.id === id)?.featureKeys).toContain('sell')
    })

    it('defines every tier and feature key across all 4 locales', () => {
        for (const { code } of LANGUAGES) {
            const t = PRICING_BY_LANG[code]
            expect(t.billingNote.length).toBeGreaterThan(0)
            expect(t.tiers.aiPack.ctaSoon.length).toBeGreaterThan(0)
            expect(t.tiers.aiPack.ctaInvite.length).toBeGreaterThan(0)
            expect(t.refundLink.length).toBeGreaterThan(0)

            for (const tier of TIERS) {
                const tierCopy = t.tiers[tier.id]
                expect(tierCopy.name.length).toBeGreaterThan(0)
                expect(tierCopy.price.length).toBeGreaterThan(0)
                expect(tierCopy.cta.length).toBeGreaterThan(0)

                for (const featureKey of tier.featureKeys) {
                    const text = t.features[featureKey as keyof typeof t.features]
                    expect(text, `missing pricing.features.${featureKey} in ${code}`).toBeTruthy()
                }
            }
        }
    })
})
