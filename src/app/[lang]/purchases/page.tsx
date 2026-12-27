import { notFound } from 'next/navigation'
import type { Metadata } from 'next'
import { PurchasesPage } from '@/app/(marketing)/purchases/PurchasesPage'
import { PURCHASES_TEXTS } from '@/app/(marketing)/purchases/purchasesTexts'
import { LANGUAGES, normalizeLanguage, type LanguageCode } from '@/lib/i18n/constants'
import { BASE_URL } from '@/lib/site'

interface PurchasesRouteProps {
    params: Promise<{ lang: string }>
}

export async function generateMetadata({ params }: PurchasesRouteProps): Promise<Metadata> {
    const lang = normalizeLanguage((await params).lang)
    return {
        title: PURCHASES_TEXTS[lang].meta.title,
        robots: { index: false },
        // Without this the page inherits the canonical URL of the home page.
        alternates: { canonical: `${BASE_URL}/${lang}/purchases` },
    }
}

export default async function PurchasesRoutePage({ params }: PurchasesRouteProps) {
    const { lang } = await params
    if (!LANGUAGES.some((l) => l.code === lang)) notFound()
    return <PurchasesPage lang={lang as LanguageCode} />
}
