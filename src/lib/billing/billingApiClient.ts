import { AuthNetworkError } from '@/lib/auth/authTypes'

export type PurchaseStatus = 'active' | 'expired' | 'refund_pending' | 'refunded' | 'disputed' | 'dispute_lost'

/** Decimal strings in the main unit of the currency, as in math-on-canvas-contracts. */
export interface PurchaseAmount {
    total: string
    tax: string
    currency: string
    /** What was charged when the buyer paid in another currency than the one of the price. */
    local?: { total: string; currency: string }
}

export interface Purchase {
    purchaseId: string
    sku: string
    status: PurchaseStatus
    purchasedAt: string
    amount?: PurchaseAmount
}

/** Purchases of the signed-in account, the newest first. */
export async function fetchPurchases(): Promise<Purchase[]> {
    const res = await fetch(`${process.env.NEXT_PUBLIC_AUTH_API_URL ?? ''}/billing/status`, { credentials: 'include' })
    if (!res.ok) throw new AuthNetworkError(`HTTP ${res.status}`)
    const body = (await res.json()) as { purchases: Purchase[] }
    return body.purchases
}
