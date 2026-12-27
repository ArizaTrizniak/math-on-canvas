'use client'

import { useEffect, useState } from 'react'
import Link from 'next/link'
import { useAuthContext } from '@/lib/auth/authContext'
import { fetchPurchases, type Purchase, type PurchaseAmount } from '@/lib/billing/billingApiClient'
import type { LanguageCode } from '@/lib/i18n/constants'
import type { PurchasesTexts } from './purchasesTexts'

interface PurchaseListProps {
    lang: LanguageCode
    texts: PurchasesTexts
}

/** The result of one request; it counts only while the same user is signed in. */
interface Loaded {
    user: object
    purchases: Purchase[] | 'error' | 'otherAccount'
}

export function PurchaseList({ lang, texts }: PurchaseListProps) {
    const { user, status, openSignInModal } = useAuthContext()
    const [loaded, setLoaded] = useState<Loaded | null>(null)
    const [attempt, setAttempt] = useState(0)

    useEffect(() => {
        if (!user) return
        let stale = false
        const finish = (purchases: Loaded['purchases']) => {
            if (!stale) setLoaded({ user, purchases })
        }
        fetchPurchases().then(
            // Another tab may have signed in to another account: the cookies are shared, `user` is not.
            ({ accountId, purchases }) => finish(accountId === user.userId ? purchases : 'otherAccount'),
            () => finish('error'),
        )
        return () => {
            stale = true
        }
    }, [user, attempt])

    if (status === 'guest') {
        return (
            <div className="purchases__message">
                <p>{texts.guest}</p>
                <button type="button" className="purchases__button" onClick={() => openSignInModal('purchases')}>
                    {texts.signIn}
                </button>
            </div>
        )
    }

    const purchases = loaded && loaded.user === user ? loaded.purchases : null

    if (purchases === null) {
        return <p className="purchases__message" role="status">{texts.loading}</p>
    }

    if (purchases === 'error') {
        const retry = () => {
            setLoaded(null)
            setAttempt((n) => n + 1)
        }
        return (
            <div className="purchases__message" role="alert">
                <p>{texts.error}</p>
                <button type="button" className="purchases__button" onClick={retry}>
                    {texts.retry}
                </button>
            </div>
        )
    }

    if (purchases === 'otherAccount') {
        return (
            <div className="purchases__message" role="alert">
                <p>{texts.otherAccount}</p>
                <button type="button" className="purchases__button" onClick={() => window.location.reload()}>
                    {texts.reload}
                </button>
            </div>
        )
    }

    if (purchases.length === 0) {
        return (
            <p className="purchases__message">
                {texts.empty} <Link href={`/${lang}/pricing`} className="legal__email">{texts.pricingLink}</Link>
            </p>
        )
    }

    return (
        <ul className="purchases__list">
            {purchases.map((purchase) => (
                <PurchaseCard key={purchase.purchaseId} purchase={purchase} lang={lang} texts={texts} />
            ))}
        </ul>
    )
}

function PurchaseCard({ purchase, lang, texts }: PurchaseListProps & { purchase: Purchase }) {
    const { amount } = purchase
    const products: Record<string, string> = texts.products
    return (
        <li className="purchases__card">
            <div className="purchases__card-header">
                <h2 className="purchases__product">{products[purchase.sku] ?? purchase.sku}</h2>
                <span className={`purchases__status purchases__status--${purchase.status}`}>
                    {texts.status[purchase.status]}
                </span>
            </div>
            <dl className="purchases__details">
                <dt>{texts.date}</dt>
                <dd>{new Intl.DateTimeFormat(lang, { dateStyle: 'long' }).format(new Date(purchase.purchasedAt))}</dd>
                <dt>{texts.total}</dt>
                <dd>{amount ? formatTotal(lang, amount) : texts.unknownAmount}</dd>
                {amount && (
                    <>
                        <dt>{texts.tax}</dt>
                        <dd>{formatMoney(lang, amount.tax, amount.currency)}</dd>
                    </>
                )}
                <dt>{texts.number}</dt>
                <dd className="purchases__number">{withoutProvider(purchase.purchaseId)}</dd>
            </dl>
        </li>
    )
}

function formatTotal(lang: LanguageCode, { total, currency, local }: PurchaseAmount): string {
    const price = formatMoney(lang, total, currency)
    return local ? `${formatMoney(lang, local.total, local.currency)} (${price})` : price
}

function formatMoney(lang: LanguageCode, value: string, currency: string): string {
    return new Intl.NumberFormat(lang, { style: 'currency', currency }).format(Number(value))
}

/** `stripe:pi_123` becomes `pi_123`, which support can find in Stripe. */
function withoutProvider(purchaseId: string): string {
    return purchaseId.slice(purchaseId.indexOf(':') + 1)
}
