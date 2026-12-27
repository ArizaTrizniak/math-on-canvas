import { authApiClient } from './authApiClient'
import { AuthNativeError, AuthUnauthenticatedError, type UserProfile } from './authTypes'

/**
 * The access token lives for 15 minutes and the refresh token for 7 days, so a returning user
 * often has only the second one. It is an HttpOnly cookie: asking for a refresh is the only way
 * to find out, for guests too.
 */
export async function loadSession(): Promise<UserProfile> {
    try {
        return await authApiClient.getMe({ refresh: false })
    } catch (err) {
        if (!isUnauthorized(err)) throw err
        await authApiClient.refresh()
        return authApiClient.getMe({ refresh: false })
    }
}

function isUnauthorized(err: unknown): boolean {
    return err instanceof AuthUnauthenticatedError || (err instanceof AuthNativeError && err.code === 'unauthorized')
}
