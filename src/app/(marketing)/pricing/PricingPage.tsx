import { Fragment } from 'react'
import Image from 'next/image'
import Link from 'next/link'
import LanguageSwitch from '@/app/(marketing)/landing/widgets/LanguageSwitch/LandingLanguageSwitch'
import { TIERS } from '@/lib/pricing/tiers'
import { getPurchaseMode } from '@/lib/pricing/purchaseMode'
import { LEGAL_SLUGS } from '@/lib/site'
import { getLegalContent } from '@/lib/legal/content'
import { PricingCard } from './PricingCard'
import type { LanguageCode } from '@/lib/i18n/constants'
import pricingEN from '@/lib/i18n/locales/en/pricing.json'
import pricingRU from '@/lib/i18n/locales/ru/pricing.json'
import pricingES from '@/lib/i18n/locales/es/pricing.json'
import pricingDE from '@/lib/i18n/locales/de/pricing.json'
import './PricingPage.css'

const logo = '/images/logo.svg'

const translations = {
    en: pricingEN,
    ru: pricingRU,
    es: pricingES,
    de: pricingDE,
} as const

interface PricingPageProps {
    lang: LanguageCode
}

export function PricingPage({ lang }: PricingPageProps) {
    const t = translations[lang]
    const legal = getLegalContent(lang)
    const purchaseMode = getPurchaseMode()

    return (
        <div className="pricing">
            <div className="pricing__texture" aria-hidden="true">
                <span className="pricing__grid" />
            </div>

            <header className="pricing__header">
                <Link href={`/${lang}`} className="pricing__brand">
                    <Image
                        className="pricing__brand-logo"
                        src={logo}
                        alt="Math on Canvas"
                        width={44}
                        height={44}
                        unoptimized
                    />
                    <span className="pricing__brand-title">Math on Canvas</span>
                </Link>

                <LanguageSwitch currentLang={lang} pathSuffix="/pricing" />
            </header>

            <main className="pricing__main">
                <div className="pricing__hero">
                    <h1 className="pricing__headline">{t.headline}</h1>
                    <p className="pricing__subline">{t.subline}</p>
                </div>

                <div className="pricing__cards">
                    {TIERS.map((tier) => (
                        <PricingCard key={tier.id} tier={tier} t={t} lang={lang} purchaseMode={purchaseMode} />
                    ))}
                </div>

                <p className="pricing__billing-note">
                    {t.billingNote}{' '}
                    <Link href={`/${lang}/refund`} className="pricing__billing-link">
                        {t.refundLink}
                    </Link>
                    .
                </p>
            </main>

            <footer className="pricing__footer">
                <span className="pricing__footer-tagline">{t.footer}</span>
                <nav className="pricing__footer-nav" aria-label={legal.nav.legalMenu}>
                    {LEGAL_SLUGS.map((slug, index) => (
                        <Fragment key={slug}>
                            {index > 0 && <span aria-hidden="true">·</span>}
                            <Link href={`/${lang}/${slug}`} className="pricing__footer-link">
                                {legal.nav[slug]}
                            </Link>
                        </Fragment>
                    ))}
                </nav>
            </footer>
        </div>
    )
}
