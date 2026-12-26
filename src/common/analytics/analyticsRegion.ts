/** False in the EEA, the United Kingdom and Switzerland, and on any doubt: an error, a timeout, an odd answer. */
export async function isAnalyticsAllowedHere(): Promise<boolean> {
    try {
        const response = await fetch('/api/analytics-region', { cache: 'no-store', signal: AbortSignal.timeout(4000) })
        if (!response.ok) return false
        const { allowed, blockedTimezones } = await response.json() as { allowed?: unknown; blockedTimezones: string[] }
        const zone = Intl.DateTimeFormat().resolvedOptions().timeZone
        return allowed === true && Boolean(zone) && blockedTimezones.length > 0 && !blockedTimezones.includes(zone)
    } catch {
        return false
    }
}
