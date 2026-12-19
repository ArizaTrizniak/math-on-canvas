import type { Metadata } from 'next'
import { BASE_URL, LEGAL_UPDATED_DATE, OG_IMAGE, SUPPORT_EMAIL, type LegalSlug } from '@/lib/site'
import type { LanguageCode } from '@/lib/i18n/constants'
import legalEN from '@/lib/i18n/locales/en/legal.json'
import legalRU from '@/lib/i18n/locales/ru/legal.json'
import legalES from '@/lib/i18n/locales/es/legal.json'
import legalDE from '@/lib/i18n/locales/de/legal.json'

export interface LegalSection {
    heading: string
    paragraphs: string[]
    bullets?: string[]
}

export interface LegalPageContent {
    meta: {
        title: string
        description: string
    }
    title: string
    lead: string
    sections: LegalSection[]
}

export interface LegalBundle {
    nav: {
        legalMenu: string
        home: string
        pricing: string
        refund: string
        terms: string
        privacy: string
    }
    lastUpdated: string
    contactHeading: string
    contactBody: string
    contactPhone: string
    pages: Record<LegalSlug, LegalPageContent>
}

const LEGAL_BY_LANG: Record<LanguageCode, LegalBundle> = {
    en: legalEN as LegalBundle,
    ru: legalRU as LegalBundle,
    es: legalES as LegalBundle,
    de: legalDE as LegalBundle,
}

export function getLegalContent(lang: LanguageCode): LegalBundle {
    return Object.hasOwn(LEGAL_BY_LANG, lang) ? LEGAL_BY_LANG[lang] : LEGAL_BY_LANG.en
}

export function getLegalPage(lang: LanguageCode, slug: LegalSlug): LegalPageContent {
    return getLegalContent(lang).pages[slug]
}

export function formatLegalDate(lang: LanguageCode, isoDate: string = LEGAL_UPDATED_DATE): string {
    const [year, month, day] = isoDate.split('-').map(Number)
    const utcDate = new Date(Date.UTC(year, (month ?? 1) - 1, day ?? 1))
    return new Intl.DateTimeFormat(lang, { dateStyle: 'long', timeZone: 'UTC' }).format(utcDate)
}

export function interpolateLegalText(text: string, lang: LanguageCode): string {
    return text
        .replaceAll('{{email}}', SUPPORT_EMAIL)
        .replaceAll('{{date}}', formatLegalDate(lang))
}

export function buildLegalMetadata(lang: string, slug: LegalSlug): Metadata {
    const safeLang = (Object.hasOwn(LEGAL_BY_LANG, lang) ? lang : 'en') as LanguageCode
    const { meta } = getLegalPage(safeLang, slug)
    const canonical = `${BASE_URL}/${safeLang}/${slug}`

    return {
        title: meta.title,
        description: meta.description,
        alternates: {
            canonical,
            languages: {
                en: `${BASE_URL}/en/${slug}`,
                ru: `${BASE_URL}/ru/${slug}`,
                es: `${BASE_URL}/es/${slug}`,
                de: `${BASE_URL}/de/${slug}`,
                'x-default': `${BASE_URL}/en/${slug}`,
            },
        },
        openGraph: {
            title: meta.title,
            description: meta.description,
            url: canonical,
            siteName: 'Math on Canvas',
            type: 'website',
            images: [OG_IMAGE],
        },
        twitter: {
            card: 'summary_large_image',
            title: meta.title,
            description: meta.description,
            images: [OG_IMAGE.url],
        },
    }
}
