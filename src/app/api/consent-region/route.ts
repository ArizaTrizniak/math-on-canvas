import { CONSENT_REQUIRED_TIMEZONES, isConsentRequiredForCountry } from '@/lib/consent/regions'

/**
 * Tells the site and the editor whether GA4 needs consent here. The country is neither stored
 * nor returned. The time zones go to the browser so that it compares its own zone locally:
 * that catches a European visitor behind a US VPN without sending the zone to the server.
 */
export function GET(request: Request): Response {
    const required = isConsentRequiredForCountry(request.headers.get('x-vercel-ip-country'))
    return Response.json(
        required ? { required } : { required, timezones: CONSENT_REQUIRED_TIMEZONES },
        { headers: { 'Cache-Control': 'no-store', Vary: 'x-vercel-ip-country' } },
    )
}
