// @vitest-environment happy-dom

import React, { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'

vi.mock('next/navigation', () => ({
  useRouter: () => ({ refresh: vi.fn() }),
  usePathname: () => '/en/catalog',
}))

vi.mock('@/lib/i18n', () => ({
  default: { language: 'en', changeLanguage: vi.fn().mockResolvedValue(undefined) },
}))

vi.mock('@/common/utils/analytics', () => ({
  syncInternalFromRole: vi.fn(),
  setAnalyticsUserId: vi.fn(),
  whenAnalyticsRuns: (action: () => void) => action(),
}))

vi.mock('@/common/analytics/track', () => ({ track: vi.fn() }))

import { AuthProvider, useAuthContext } from './authContext'

describe('AuthProvider on load, with the real API client and interceptor', () => {
  let container: HTMLDivElement
  let root: Root

  function Probe() {
    const { status, sessionExpiredModalOpen } = useAuthContext()
    return <p>{status}{sessionExpiredModalOpen ? ', session expired' : ''}</p>
  }

  beforeEach(() => {
    ;(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true
    container = document.createElement('div')
    root = createRoot(container)
  })

  afterEach(async () => {
    await act(async () => root.unmount())
    vi.unstubAllGlobals()
  })

  it('refreshes once and stays silent when the session ends between the refresh and the retry', async () => {
    const statuses = [401, 200, 401]
    const calls: string[] = []
    vi.stubGlobal('fetch', async (url: string) => {
      calls.push(url.slice(url.indexOf('/auth/')))
      return new Response('{}', { status: statuses.shift() ?? 401 })
    })

    await act(async () => root.render(<AuthProvider><Probe /></AuthProvider>))
    await vi.waitFor(() => expect(container.textContent).toBe('guest'))

    expect(calls).toEqual(['/auth/me', '/auth/refresh', '/auth/me'])
  })
})
