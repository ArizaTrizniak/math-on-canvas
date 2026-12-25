const REGION_TIMEOUT_MS = 4000

const isZoneList = (value: unknown): value is string[] =>
    Array.isArray(value) && value.length > 0 && value.every((zone) => typeof zone === 'string')

async function askRegion(signal: AbortSignal): Promise<boolean> {
    const response = await fetch('/api/consent-region', { cache: 'no-store', signal })
    if (!response.ok) return true
    const { required, timezones } = await response.json()
    if (required !== false || !isZoneList(timezones)) return true
    // Compared here, never sent: the zone catches a European visitor behind a US VPN.
    const zone = Intl.DateTimeFormat().resolvedOptions().timeZone
    return !zone || timezones.includes(zone)
}

/** Whether this visitor has to be asked. Any doubt (error, timeout, odd answer) means yes. */
export function isConsentRequiredHere(): Promise<boolean> {
    const controller = new AbortController()
    return new Promise((resolve) => {
        const timer = setTimeout(() => {
            resolve(true)
            controller.abort()
        }, REGION_TIMEOUT_MS)
        askRegion(controller.signal)
            .catch(() => true)
            .then((required) => {
                clearTimeout(timer)
                resolve(required)
            })
    })
}
