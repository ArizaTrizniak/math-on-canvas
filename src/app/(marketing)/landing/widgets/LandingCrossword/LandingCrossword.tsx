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
    const aiPack = aiPackLabels[lang]

    return (
        <section className="landing__crossword">
            <div className="landing__crossword-main">
                <div className="landing__crossword-copy">
                    <div className="landing__crossword-badges">
                        <span className="landing__crossword-badge">{t.badge}</span>
                        <span className="landing__crossword-badge landing__crossword-badge--ai">{t.aiBadge}</span>
                    </div>
                    <p className="landing__crossword-kicker">{t.kicker}</p>
                    <h2>
                        {t.title}
                        <span className="landing__crossword-accent">{t.titleAccent}</span>
                    </h2>
                    <p className="landing__crossword-subtitle">{t.subtitle}</p>
                    <p className="landing__crossword-description">{t.description}</p>
                    <ul className="landing__crossword-points">
                        {t.points.map((point) => (
                            <li key={point}>{point}</li>
                        ))}
                    </ul>
                    <div className="landing__crossword-actions">
                        <LandingCTALink
                            href="/editor"
                            className="landing__cta landing__crossword-cta"
                            testId="landing-crossword"
                            location="crossword"
                        >
                            {t.cta}
                        </LandingCTALink>
                        <LandingCTALink
                            href={`/${lang}/catalog/category/crosswords-puzzles`}
                            className="landing__crossword-examples"
                            testId="landing-crossword-examples"
                            location="crossword-examples"
                        >
                            {t.examples}
                        </LandingCTALink>
                    </div>
                </div>

                <div className="landing__crossword-visual">
                    <div className="landing__crossword-shot">
                        <Image
                            className="landing__crossword-image"
                            src={crosswordScreenshot.src}
                            alt={t.imageAlt}
                            width={crosswordScreenshot.width}
                            height={crosswordScreenshot.height}
                            sizes="(max-width: 720px) 100vw, (max-width: 1880px) 50vw, 940px"
                        />
                        {/* Points at the editor's crossword button in the screenshot: keep the
                            coordinates in LandingCrossword.css in step with crossword.webp. */}
                        <span className="landing__crossword-ring" aria-hidden="true" />
                        <span className="landing__crossword-callout">
                            <svg
                                className="landing__crossword-arrow"
                                viewBox="0 0 40 28"
                                fill="none"
                                stroke="currentColor"
                                strokeWidth="4"
                                strokeLinecap="round"
                                strokeLinejoin="round"
                                aria-hidden="true"
                            >
                                <path d="M38 14H5M14 4L4 14l10 10" />
                            </svg>
                            <span className="landing__crossword-callout-label">{t.tool}</span>
                        </span>
                        <span className="landing__crossword-sticker">{t.free}</span>
                    </div>
                    <ul className="landing__crossword-perks">
                        {t.perks.map((perk) => (
                            <li key={perk}>
                                <CheckIcon />
                                {perk}
                            </li>
                        ))}
                    </ul>
                </div>
            </div>

            <div className="landing__crossword-ai">
                <div className="landing__crossword-ai-intro">
                    <span className="landing__crossword-ai-icon" aria-hidden="true">
                        <SparkleIcon />
                    </span>
                    <div>
                        <p className="landing__crossword-ai-label">{t.ai.label}</p>
                        <p className="landing__crossword-ai-title">{t.ai.title}</p>
                    </div>
                </div>
                <div className="landing__crossword-ai-demo" aria-hidden="true">
                    <div className="landing__crossword-ai-topic">
                        {t.ai.topic} <b>{t.ai.topicExample}</b>
                        <span className="landing__crossword-ai-caret">▍</span>
                    </div>
                    <div className="landing__crossword-ai-words">
                        {t.ai.words.map((word) => (
                            <span key={word}>{word}</span>
                        ))}
                        <span>{t.ai.more}</span>
                    </div>
                </div>
                <div className="landing__crossword-ai-price">
                    <b>{aiPack.price}</b>
                    <span>{t.ai.actions}</span>
                    <span>{aiPack.priceNote}</span>
                    <div className="landing__crossword-ai-actions">
                        <AiPackStatus lang={lang} />
                        <Link className="landing__crossword-pricing" href={`/${lang}/pricing`}>
                            {pricingLabel}
                        </Link>
                    </div>
                </div>
            </div>
        </section>
    )
}

function CheckIcon() {
    return (
        <span className="landing__crossword-check" aria-hidden="true">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3.2" strokeLinecap="round" strokeLinejoin="round">
                <path d="M5 12l5 5 9-10" />
            </svg>
        </span>
    )
}

function SparkleIcon() {
    return (
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinejoin="round">
            <path d="M12 3l1.8 5.2L19 10l-5.2 1.8L12 17l-1.8-5.2L5 10l5.2-1.8z" />
            <path d="M19 16l.7 1.8 1.8.7-1.8.7L19 21l-.7-1.8-1.8-.7 1.8-.7z" />
        </svg>
    )
}

function AiPackStatus({ lang }: { lang: LanguageCode }) {
    const action = aiPackAction(getPurchaseMode())
    const label = aiPackLabels[lang][action.labelKey]

    if (action.kind === 'link') return <Link href={action.href}>{label}</Link>
    return <span className="landing__crossword-status">{label}</span>
}
