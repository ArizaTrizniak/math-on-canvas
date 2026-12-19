import Link from 'next/link'
import type { Tier } from '@/lib/pricing/tiers'
import { aiPackAction, type PurchaseMode } from '@/lib/pricing/purchaseMode'
import { SignUpButton } from './SignUpButton'
import type pricingEN from '@/lib/i18n/locales/en/pricing.json'

type PricingT = typeof pricingEN

interface PricingCardProps {
    tier: Tier
    t: PricingT
    lang: string
    purchaseMode: PurchaseMode
}

export function PricingCard({ tier, t, lang, purchaseMode }: PricingCardProps) {
    const tt = t.tiers[tier.id]

    const cardClass = [
        'pricing-card',
        tier.highlighted ? 'pricing-card--highlighted' : '',
        tier.id === 'aiPack' ? 'pricing-card--paid' : '',
    ].filter(Boolean).join(' ')

    return (
        <article className={cardClass}>
            <header className="pricing-card__header">
                <h2 className="pricing-card__name">{tt.name}</h2>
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
                {tier.id === 'aiPack' && (
                    <AiPackFooter t={t} purchaseMode={purchaseMode} />
                )}
            </footer>
        </article>
    )
}

function AiPackFooter({ t, purchaseMode }: { t: PricingT; purchaseMode: PurchaseMode }) {
    const action = aiPackAction(purchaseMode)
    const label = t.tiers.aiPack[action.labelKey]

    if (action.kind === 'link') {
        return (
            <Link href={action.href} className="pricing-card__cta pricing-card__cta--ghost">
                {label}
            </Link>
        )
    }
    return <p className="pricing-card__cta pricing-card__cta--disabled">{label}</p>
}
