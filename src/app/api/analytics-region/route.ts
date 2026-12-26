import { NO_ANALYTICS_TIMEZONES, isAnalyticsAllowedInCountry } from '@/common/analytics/regions'

/**
 * Tells the site and the editor whether GA4 may run here. The country is neither stored nor
 * returned. The time zones go to the browser so that it compares its own zone locally: that
 * catches a European visitor behind a US VPN without sending the zone to the server.
 */
export function GET(request: Request): Response {
    const allowed = isAnalyticsAllowedInCountry(request.headers.get('x-vercel-ip-country'))
    return Response.json(
        allowed ? { allowed, blockedTimezones: NO_ANALYTICS_TIMEZONES } : { allowed },
        { headers: { 'Cache-Control': 'no-store', Vary: 'x-vercel-ip-country' } },
    )
}
