import Link from 'next/link'
import type { Tier } from '@/lib/pricing/tiers'
import { SignUpButton } from './SignUpButton'
import type pricingEN from '@/lib/i18n/locales/en/pricing.json'

type PricingT = typeof pricingEN

interface PricingCardProps {
    tier: Tier
    t: PricingT
    lang: string
}

export function PricingCard({ tier, t, lang }: PricingCardProps) {
    const tt = t.tiers[tier.id]
    const isMutedComingSoon = tier.comingSoon && tier.id === 'pro'

    const cardClass = [
        'pricing-card',
        tier.highlighted ? 'pricing-card--highlighted' : '',
        tier.id === 'crosswords' ? 'pricing-card--pass' : '',
        isMutedComingSoon ? 'pricing-card--coming-soon' : '',
    ].filter(Boolean).join(' ')

    return (
        <article className={cardClass}>
            <header className="pricing-card__header">
                <h2 className="pricing-card__name">
                    <span>{tt.name}</span>
                    {tier.comingSoon && (
                        <span className="pricing-card__badge">{t.badgeSoon}</span>
                    )}
                </h2>
                <p className="pricing-card__price">{tt.price}</p>
                <p className="pricing-card__price-note">{tt.priceNote}</p>
            </header>

            <ul className="pricing-card__features">
                {tier.featureKeys.map((key) => (
                    <li key={key} className="pricing-card__feature">
                        <span className="pricing-card__check" aria-hidden="true">✓</span>
                        <span>{t.features[key as keyof typeof t.features]}</span>
                    </li>
                ))}
            </ul>

            <footer className="pricing-card__footer">
                {tier.id === 'guest' && (
                    <Link href="/editor" className="pricing-card__cta pricing-card__cta--ghost">
                        {tt.cta}
                    </Link>
                )}
                {tier.id === 'free' && (
                    <SignUpButton label={tt.cta} lang={lang} />
                )}
                {tier.id === 'crosswords' && (
                    <Link href="/editor" className="pricing-card__cta pricing-card__cta--ghost">
                        {tt.cta}
                    </Link>
                )}
                {tier.id === 'pro' && (
                    <button
                        type="button"
                        className="pricing-card__cta pricing-card__cta--disabled"
                        disabled
                    >
                        {tt.cta}
                    </button>
                )}
            </footer>
        </article>
    )
}
