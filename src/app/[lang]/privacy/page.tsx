import { notFound } from 'next/navigation'
import type { Metadata } from 'next'
import { LANGUAGES, type LanguageCode } from '@/lib/i18n/constants'
import { buildLegalMetadata } from '@/lib/legal/content'
import { LegalPage } from '@/app/(marketing)/legal/LegalPage'

export async function generateMetadata({
    params,
}: {
    params: Promise<{ lang: string }>
}): Promise<Metadata> {
    const { lang } = await params
    return buildLegalMetadata(lang, 'privacy')
}

export default async function PrivacyRoutePage({
    params,
}: {
    params: Promise<{ lang: string }>
}) {
    const { lang } = await params
    if (!LANGUAGES.some((l) => l.code === lang)) notFound()
    return <LegalPage lang={lang as LanguageCode} slug="privacy" />
}
