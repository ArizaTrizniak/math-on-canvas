// @vitest-environment happy-dom

import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import purchasesEN from '@/lib/i18n/locales/en/purchases.json'
import purchasesRU from '@/lib/i18n/locales/ru/purchases.json'
import type { Purchase } from '@/lib/billing/billingApiClient'
import { PurchaseList } from './PurchaseList'

const auth = vi.hoisted(() => ({
    status: 'authenticated' as 'loading' | 'guest' | 'authenticated',
    user: { userId: 'usr_1' } as { userId: string } | null,
    openSignInModal: vi.fn(),
}))
vi.mock('@/lib/auth/authContext', () => ({ useAuthContext: () => auth }))

const PACK: Purchase = {
    purchaseId: 'stripe:pi_1',
    sku: 'ai_pack_50',
    status: 'active',
    purchasedAt: new Date(2026, 11, 26, 12).toISOString(),
    amount: { total: '5.41', tax: '0.41', currency: 'USD' },
}

const fetchMock = vi.fn()

function answer(purchases: Purchase[], accountId = 'usr_1') {
    fetchMock.mockResolvedValueOnce(new Response(JSON.stringify({ accountId, purchases }), { status: 200 }))
}

describe('PurchaseList', () => {
    let container: HTMLDivElement
    let root: Root

    beforeEach(() => {
        vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true)
        vi.stubGlobal('fetch', fetchMock)
        fetchMock.mockReset()
        auth.status = 'authenticated'
        auth.user = { userId: 'usr_1' }
        auth.openSignInModal.mockReset()
        container = document.createElement('div')
        document.body.append(container)
        root = createRoot(container)
    })

    afterEach(async () => {
        await act(async () => root.unmount())
        container.remove()
        vi.unstubAllGlobals()
    })

    async function render(lang: 'en' | 'ru' = 'en') {
        const texts = lang === 'en' ? purchasesEN : purchasesRU
        await act(async () => root.render(<PurchaseList lang={lang} texts={texts} />))
        // Intl separates the number and the currency with a no-break space.
        return container.textContent!.replaceAll('\u00a0', ' ')
    }

    it('shows the product, date, amount, tax, state and number of a purchase', async () => {
        answer([PACK])

        const text = await render()

        for (const part of ['AI pack: 50 actions', 'December 26, 2026', '$5.41', '$0.41', 'Paid', 'pi_1']) {
            expect(text).toContain(part)
        }
        expect(text).not.toContain('stripe:')
        expect(fetchMock).toHaveBeenCalledWith(expect.stringMatching(/\/billing\/status$/), { credentials: 'include' })
    })

    it('shows the charged amount first when the buyer paid in another currency', async () => {
        answer([{ ...PACK, amount: { ...PACK.amount!, local: { total: '4.79', currency: 'EUR' } } }])

        expect(await render()).toContain('€4.79 ($5.41)')
    })

    it('formats money for the language of the page', async () => {
        answer([PACK])

        expect(await render('ru')).toContain('5,41 $')
    })

    it.each([
        ['refund_pending', 'Refund in progress'],
        ['refunded', 'Refunded'],
        ['disputed', 'Disputed with the bank'],
        ['dispute_lost', 'Returned by the bank'],
        ['expired', 'Expired'],
    ] as const)('shows the state %s', async (status, label) => {
        answer([{ ...PACK, status }])

        expect(await render()).toContain(label)
    })

    it('sends the buyer to the receipt when the amount is unknown', async () => {
        answer([{ ...PACK, amount: undefined }])

        expect(await render()).toContain('See the receipt')
    })

    it('shows the SKU of a product this version of the site does not know', async () => {
        answer([{ ...PACK, sku: 'ai_pack_200' }])

        expect(await render()).toContain('ai_pack_200')
    })

    it('says that there are no purchases yet', async () => {
        answer([])

        expect(await render()).toContain('No purchases yet')
        expect(container.querySelector('a[href="/en/pricing"]')).not.toBeNull()
    })

    it('offers a guest to sign in and asks the server for nothing', async () => {
        auth.status = 'guest'
        auth.user = null

        expect(await render()).toContain('Sign in to see your purchases')
        await act(async () => container.querySelector('button')!.click())

        expect(auth.openSignInModal).toHaveBeenCalledWith('purchases')
        expect(fetchMock).not.toHaveBeenCalled()
    })

    it('hides the purchases after sign-out', async () => {
        answer([PACK])
        await render()
        auth.status = 'guest'
        auth.user = null

        expect(await render()).not.toContain('$5.41')
    })

    it('does not show the purchases of the previous account while the next one loads', async () => {
        answer([PACK])
        await render()
        auth.user = { userId: 'usr_2' }
        fetchMock.mockReturnValueOnce(new Promise(() => {}))

        expect(await render()).not.toContain('$5.41')
    })

    it('does not show the purchases of an account that another tab signed in to', async () => {
        answer([PACK], 'usr_2')

        const text = await render()

        expect(text).toContain('You are now signed in to another account')
        expect(text).not.toContain('$5.41')
    })

    it('loads again after an error', async () => {
        fetchMock.mockResolvedValueOnce(new Response('{}', { status: 503 }))
        expect(await render()).toContain('Could not load your purchases')
        answer([PACK])

        await act(async () => container.querySelector('button')!.click())

        expect(container.textContent).toContain('$5.41')
    })
})
