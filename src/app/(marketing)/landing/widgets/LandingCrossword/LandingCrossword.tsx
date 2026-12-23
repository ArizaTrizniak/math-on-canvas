import Image from 'next/image'
import Link from 'next/link'
import type { LanguageCode } from '@/lib/i18n/constants'
import type landingEN from '@/lib/i18n/locales/en/landing.json'
import pricingEN from '@/lib/i18n/locales/en/pricing.json'
import pricingRU from '@/lib/i18n/locales/ru/pricing.json'
import pricingES from '@/lib/i18n/locales/es/pricing.json'
import pricingDE from '@/lib/i18n/locales/de/pricing.json'
import { aiPackAction, getPurchaseMode } from '@/lib/pricing/purchaseMode'
import { crosswordScreenshot } from '@/features/landing/keys'
import { LandingCTALink } from '../LandingCTALink/LandingCTALink'
import './LandingCrossword.css'

const aiPackLabels = {
    en: pricingEN.tiers.aiPack,
    ru: pricingRU.tiers.aiPack,
    es: pricingES.tiers.aiPack,
    de: pricingDE.tiers.aiPack,
} as const

interface LandingCrosswordProps {
    lang: LanguageCode
    t: (typeof landingEN)['crossword']
    pricingLabel: string
}

export function LandingCrossword({ lang, t, pricingLabel }: LandingCrosswordProps) {
    return (
        <section className="landing__crossword">
            <div className="landing__crossword-copy">
                <h2>{t.title}</h2>
                <p>{t.description}</p>
                <ul className="landing__crossword-points">
                    {t.points.map((point) => (
                        <li key={point}>{point}</li>
                    ))}
                </ul>
                <LandingCTALink
                    href="/editor"
                    className="landing__cta landing__crossword-cta"
                    testId="landing-crossword"
                    location="crossword"
                >
                    {t.cta}
                </LandingCTALink>
                <p className="landing__crossword-hint">
                    <EditorCrosswordIcon />
                    {t.hint}
                </p>
                <div className="landing__crossword-ai">
                    <p>{t.ai}</p>
                    <div className="landing__crossword-ai-actions">
                        <AiPackStatus lang={lang} />
                        <Link href={`/${lang}/pricing`}>{pricingLabel}</Link>
                    </div>
                </div>
            </div>
            <Image
                className="landing__crossword-image"
                src={crosswordScreenshot.src}
                alt={t.imageAlt}
                width={crosswordScreenshot.width}
                height={crosswordScreenshot.height}
                sizes="(max-width: 720px) 100vw, (max-width: 1880px) 58vw, 1090px"
            />
        </section>
    )
}

/**
 * The icon of the editor's crossword button. That button has no text, and its tooltip follows
 * the editor's own language setting, so the name in the hint may not match it.
 */
function EditorCrosswordIcon() {
    return (
        <svg
            className="landing__crossword-hint-icon"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinejoin="round"
            aria-hidden="true"
        >
            <path d="M2 9h6v6H2zM8 9h6v6H8zM14 9h6v6h-6zM8 3h6v6H8zM8 15h6v6H8z" />
        </svg>
    )
}

function AiPackStatus({ lang }: { lang: LanguageCode }) {
    const action = aiPackAction(getPurchaseMode())
    const label = aiPackLabels[lang][action.labelKey]

    if (action.kind === 'link') return <Link href={action.href}>{label}</Link>
    return <span className="landing__crossword-status">{label}</span>
}
