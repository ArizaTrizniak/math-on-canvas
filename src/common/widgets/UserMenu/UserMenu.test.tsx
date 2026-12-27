// @vitest-environment happy-dom

import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import i18n from '@/lib/i18n'
import { UserMenu } from './UserMenu'

vi.mock('@/common/analytics/track', () => ({ track: vi.fn() }))
vi.mock('@/lib/auth/authContext', () => ({
    useAuthContext: () => ({ user: { displayName: 'Test Teacher' }, status: 'authenticated', signOut: vi.fn() }),
}))

let root: Root

beforeEach(async () => {
    vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true)
    await i18n.changeLanguage('de')
    const container = document.createElement('div')
    document.body.append(container)
    root = createRoot(container)
})

afterEach(async () => {
    await act(async () => root.unmount())
    document.body.replaceChildren()
    vi.unstubAllGlobals()
})

it('links to the purchases page in the language of the page', async () => {
    await act(async () => root.render(<UserMenu displayName="Test Teacher" />))
    await act(async () => document.querySelector<HTMLButtonElement>('.user-menu__avatar')!.click())

    const link = document.querySelector<HTMLAnchorElement>('a.user-menu__item')!
    expect(link.getAttribute('href')).toBe('/de/purchases')
    expect(link.textContent).toBe('Käufe')
})
