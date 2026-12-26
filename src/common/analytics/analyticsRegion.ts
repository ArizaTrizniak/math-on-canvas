export type AnalyticsRegion = 'allowed' | 'blocked' | 'unknown'

/**
 * GA4 runs only in an 'allowed' region. 'blocked' is the EEA, the United Kingdom and Switzerland, by the
 * country of the address or by the time zone of the browser. 'unknown' is an error, a timeout or an odd answer.
 */
export async function getAnalyticsRegion(): Promise<AnalyticsRegion> {
    try {
        const response = await fetch('/api/analytics-region', { cache: 'no-store', signal: AbortSignal.timeout(4000) })
        if (!response.ok) return 'unknown'
        const { allowed, blockedTimezones } = await response.json() as { allowed?: unknown; blockedTimezones: string[] }
        if (allowed === false) return 'blocked'
        const zone = Intl.DateTimeFormat().resolvedOptions().timeZone
        if (allowed !== true || !zone || !blockedTimezones.length) return 'unknown'
        return blockedTimezones.includes(zone) ? 'blocked' : 'allowed'
    } catch {
        return 'unknown'
    }
}
