// @vitest-environment happy-dom

import React, { act, useEffect } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { AuthNativeError, AuthNetworkError, AuthUnauthenticatedError, type UserProfile } from './authTypes'

const mockAuthApiClient = vi.hoisted(() => ({
  getMe: vi.fn(),
  signUp: vi.fn(),
  confirmSignUp: vi.fn(),
  signIn: vi.fn(),
  resendCode: vi.fn(),
  forgotPassword: vi.fn(),
  resetPassword: vi.fn(),
  refresh: vi.fn(),
  signOut: vi.fn(),
}))

const mockReloadToRecoverSession = vi.hoisted(() => vi.fn())
const mockSetAnalyticsUserId = vi.hoisted(() => vi.fn())

vi.mock('next/navigation', () => ({
  useRouter: () => ({ refresh: vi.fn() }),
  usePathname: () => '/en/catalog',
}))

vi.mock('@/lib/i18n', () => ({
  default: {
    language: 'en',
    changeLanguage: vi.fn().mockResolvedValue(undefined),
  },
}))

vi.mock('@/common/utils/analytics', () => ({
  syncInternalFromRole: vi.fn(),
  setAnalyticsUserId: mockSetAnalyticsUserId,
  whenAnalyticsRuns: (action: () => void) => action(),
}))

vi.mock('@/common/analytics/track', () => ({
  track: vi.fn(),
}))

vi.mock('./recoverSession', () => ({
  reloadToRecoverSession: mockReloadToRecoverSession,
}))

let reportSessionExpired = () => {}
vi.mock('./authInterceptor', () => ({
  installAuthInterceptor: (onExpired: () => void) => { reportSessionExpired = onExpired },
  uninstallAuthInterceptor: vi.fn(),
}))

vi.mock('./authApiClient', () => ({
  authApiClient: mockAuthApiClient,
}))

import { AuthProvider, useAuthContext } from './authContext'

const testUser: UserProfile = {
  userId: 'usr_1',
  email: 'teacher@example.com',
  displayName: 'Teacher',
  role: 'free_user',
  entitlements: { products: [], aiCredits: null, plan: null },
}

async function flushEffects() {
  await act(async () => {
    await Promise.resolve()
    await Promise.resolve()
  })
}

describe('AuthProvider flows', () => {
  let container: HTMLDivElement
  let root: Root
  let latestAuth: ReturnType<typeof useAuthContext> | null = null

  function Probe({ onUpdate }: { onUpdate: (auth: ReturnType<typeof useAuthContext>) => void }) {
    const auth = useAuthContext()
    useEffect(() => {
      onUpdate(auth)
    }, [auth, onUpdate])
    return null
  }

  const renderProbe = () => (
    <AuthProvider>
      <Probe onUpdate={(auth) => { latestAuth = auth }} />
    </AuthProvider>
  )

  beforeEach(() => {
    ;(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true
    vi.clearAllMocks()
    mockAuthApiClient.refresh.mockRejectedValue(new AuthNativeError('Refresh token is missing', 'invalid_token'))
    window.history.replaceState(null, '', '/en/catalog')

    container = document.createElement('div')
    document.body.appendChild(container)
    root = createRoot(container)
    latestAuth = null
  })

  afterEach(async () => {
    await act(async () => {
      root.unmount()
    })
    container.remove()
    vi.restoreAllMocks()
  })

  it('clears the analytics user id on sign-out', async () => {
    mockAuthApiClient.getMe.mockResolvedValueOnce(testUser)
    await act(async () => root.render(renderProbe()))
    await flushEffects()
    expect(mockSetAnalyticsUserId).toHaveBeenLastCalledWith('usr_1')

    await act(async () => { await latestAuth!.signOut() })

    expect(mockSetAnalyticsUserId).toHaveBeenLastCalledWith(null)
  })

  it('clears the analytics user id when the session expires', async () => {
    mockAuthApiClient.getMe.mockResolvedValueOnce(testUser)
    await act(async () => root.render(renderProbe()))
    await flushEffects()

    await act(async () => reportSessionExpired())

    expect(latestAuth!.sessionExpiredModalOpen).toBe(true)
    expect(mockSetAnalyticsUserId).toHaveBeenLastCalledWith(null)
  })

  it('keeps the modal open when confirmSignUp auto-signIn fails and succeeds on manual signIn', async () => {
    mockAuthApiClient.getMe.mockRejectedValueOnce(new AuthUnauthenticatedError())
    mockAuthApiClient.signUp.mockResolvedValueOnce({ confirmationRequired: true, email: 'teacher@example.com' })
    mockAuthApiClient.confirmSignUp.mockResolvedValueOnce({ confirmed: true })
    mockAuthApiClient.signIn
      .mockRejectedValueOnce(new Error('temporary signIn failure'))
      .mockResolvedValueOnce({ success: true })
    mockAuthApiClient.getMe.mockResolvedValueOnce(testUser)

    await act(async () => {
      root.render(renderProbe())
    })
    await flushEffects()

    expect(latestAuth?.status).toBe('guest')

    await act(async () => {
      latestAuth?.openSignUpModal('landing')
      await latestAuth?.submitSignUp('teacher@example.com', 'Password123!', 'Teacher')
      await latestAuth?.submitConfirmEmail('teacher@example.com', '123456')
    })
    await flushEffects()

    expect(latestAuth?.status).toBe('guest')
    expect(latestAuth?.nativeAuthModalOpen).toBe(true)

    await act(async () => {
      await latestAuth?.submitSignIn('teacher@example.com', 'Password123!')
    })
    await flushEffects()

    expect(latestAuth?.status).toBe('authenticated')
    expect(latestAuth?.nativeAuthModalOpen).toBe(false)
  })

  it('opens the OAuth error banner alongside AUTH_INIT_DONE (?auth_error=access_denied)', async () => {
    window.history.replaceState(null, '', '/en/catalog?auth_error=access_denied')
    mockAuthApiClient.getMe.mockRejectedValueOnce(new AuthUnauthenticatedError())

    await act(async () => {
      root.render(renderProbe())
    })
    await flushEffects()

    expect(latestAuth?.status).toBe('guest')
    expect(latestAuth?.nativeAuthModalOpen).toBe(true)

    await act(async () => {
      latestAuth?.closeNativeAuthModal()
    })
    await flushEffects()

    expect(latestAuth?.nativeAuthModalOpen).toBe(false)
  })

  it('closes a modal opened during loading once getMe resolves authenticated', async () => {
    let resolveGetMe!: (user: UserProfile) => void
    mockAuthApiClient.getMe.mockReturnValueOnce(
      new Promise<UserProfile>((resolve) => {
        resolveGetMe = resolve
      }),
    )

    await act(async () => {
      root.render(renderProbe())
    })

    expect(latestAuth?.status).toBe('loading')

    await act(async () => {
      latestAuth?.openSignUpModal('landing')
    })

    expect(latestAuth?.nativeAuthModalOpen).toBe(true)

    await act(async () => {
      resolveGetMe(testUser)
    })
    await flushEffects()

    expect(latestAuth?.status).toBe('authenticated')
    expect(latestAuth?.nativeAuthModalOpen).toBe(false)
  })

  it('restores the session on load when the access token has expired', async () => {
    mockAuthApiClient.getMe
      .mockRejectedValueOnce(new AuthNativeError('Invalid or expired access token', 'unauthorized'))
      .mockResolvedValueOnce(testUser)
    mockAuthApiClient.refresh.mockResolvedValueOnce({ expiresIn: 900 })

    await act(async () => {
      root.render(renderProbe())
    })
    await flushEffects()

    expect(latestAuth?.status).toBe('authenticated')
    expect(latestAuth?.user).toEqual(testUser)
  })

  it('shows a guest, without the "session expired" window, when there is no session to restore', async () => {
    mockAuthApiClient.getMe.mockRejectedValueOnce(new AuthNativeError('No authentication token provided', 'unauthorized'))

    await act(async () => {
      root.render(renderProbe())
    })
    await flushEffects()

    expect(mockAuthApiClient.refresh).toHaveBeenCalledTimes(1)
    expect(latestAuth?.status).toBe('guest')
    expect(latestAuth?.sessionExpiredModalOpen).toBe(false)
  })

  it('does not refresh the token when the profile request fails for another reason', async () => {
    mockAuthApiClient.getMe.mockRejectedValueOnce(new AuthNetworkError())

    await act(async () => {
      root.render(renderProbe())
    })
    await flushEffects()

    expect(mockAuthApiClient.refresh).not.toHaveBeenCalled()
    expect(latestAuth?.status).toBe('guest')
  })

  it('calls reloadToRecoverSession and keeps the modal open when getMe fails after signIn', async () => {
    mockAuthApiClient.getMe
      .mockRejectedValueOnce(new AuthUnauthenticatedError())
      .mockRejectedValueOnce(new Error('network glitch'))
    mockAuthApiClient.signIn.mockResolvedValueOnce({ success: true })

    await act(async () => {
      root.render(renderProbe())
    })
    await flushEffects()

    await act(async () => {
      latestAuth?.openSignUpModal('landing')
      await latestAuth?.submitSignIn('teacher@example.com', 'Password123!')
    })
    await flushEffects()

    expect(mockReloadToRecoverSession).toHaveBeenCalledTimes(1)
    expect(latestAuth?.nativeAuthModalOpen).toBe(true)
  })
})
