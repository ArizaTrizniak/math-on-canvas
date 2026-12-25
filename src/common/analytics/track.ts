import { trackAnalyticsEvent } from '@/common/utils/analytics'
import type { AnalyticsEvent, AnalyticsEventName } from './events'

type EventParams<N extends AnalyticsEventName> = Omit<Extract<AnalyticsEvent, { name: N }>, 'name'>

function withoutUndefined(params: object): Record<string, unknown> | undefined {
    const entries = Object.entries(params).filter(([, value]) => value !== undefined)
    return entries.length ? Object.fromEntries(entries) : undefined
}

/** Typed, with `undefined` params dropped (as `toParams` in the editor). */
export function track(event: AnalyticsEvent): void {
    const { name, ...params } = event
    trackAnalyticsEvent(name, withoutUndefined(params))
}

/** The same for params that may be read only once GA4 is allowed to run: `readParams` is called when the event is sent. */
export function trackWhenSent<N extends AnalyticsEventName>(name: N, readParams: () => EventParams<N>): void {
    trackAnalyticsEvent(name, () => withoutUndefined(readParams()))
}
