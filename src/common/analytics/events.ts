/**
 * Typed analytics events of the site. A copy of the editor's `src/analytics/events.ts`
 * (math_poster_editor): the site and the editor write to the same GA4 property from the
 * same origin, so event names, params and allowed values must match (BL-0009).
 * The trigger list and the site-only `video_play`, `catalog_search` and `catalog_download*` events differ between the two apps.
 */
import type { LanguageCode } from '@/lib/i18n/constants'

/** Where the sign-in prompt (menu or modal) was opened from. */
export const AUTH_MODAL_TRIGGERS = ['landing', 'pricing', 'catalog', 'purchases', 'session_expired'] as const
export type AuthModalTrigger = (typeof AUTH_MODAL_TRIGGERS)[number]

export type AuthMethod = 'email' | 'google'
export type AuthModalViewProp = 'sign_in' | 'sign_up'
export type LoginFailureReason = 'invalid_credentials' | 'not_confirmed' | 'rate_limited' | 'network' | 'other'
export type SignUpStep = 'submit' | 'confirm'
export type SignUpFailureReason = 'email_exists' | 'weak_password' | 'invalid_code' | 'rate_limited' | 'network' | 'other'
export type DownloadLocation = 'catalog-card' | 'catalog-document'
export type DownloadKind = 'pdf' | 'png' | 'svg'
export type DownloadFailureReason = 'not_found' | 'network' | 'render' | 'timeout'
export type CtaLocation = 'landing' | 'header' | 'hero' | 'crossword' | 'poster' | 'poster-example' | 'catalog-header'

export type AnalyticsEvent =
    // Sign-in / sign-up funnel. `login` and `sign_up` are GA4 recommended event names;
    // they fire on the backend's answer, never on a click. Same names as in the editor.
    | { name: 'auth_modal_opened'; view: AuthModalViewProp; trigger: AuthModalTrigger }
    | { name: 'login'; method: AuthMethod; trigger?: AuthModalTrigger }
    | { name: 'login_failed'; reason: LoginFailureReason }
    | { name: 'sign_up_submitted'; method: 'email' }
    | { name: 'sign_up_failed'; step: SignUpStep; reason: SignUpFailureReason }
    | { name: 'sign_up'; method: AuthMethod; trigger?: AuthModalTrigger }
    // Site navigation
    | { name: 'cta_click'; location: CtaLocation }
    // The poster video on the landing page: a click on the cover
    | { name: 'video_play'; location: 'poster' }
    | { name: 'language_switch'; lang: LanguageCode }
    | { name: 'sign_out' }
    // Catalog search: only the size of the result. The query text is never sent (BL-0062).
    | { name: 'catalog_search'; results_bucket: '0' | '1-5' | '6+' }
    // Download of a template without the editor. `location`, because GA4 reserves `source`.
    | { name: 'catalog_download_opened'; location: DownloadLocation }
    | { name: 'catalog_download'; location: DownloadLocation; kind: DownloadKind; wait_bucket: '0-2s' | '3-5s' | '6-15s' | '16s+' }
    | { name: 'catalog_download_failed'; location: DownloadLocation; kind: DownloadKind; reason: DownloadFailureReason }
    | { name: 'catalog_download_to_editor'; location: DownloadLocation }

export type AnalyticsEventName = AnalyticsEvent['name']

/** Allowed values of every string param; the PII guard test checks each event against it. */
export const EVENT_PROP_VALUES: Record<string, readonly string[]> = {
    view: ['sign_in', 'sign_up'],
    trigger: [...AUTH_MODAL_TRIGGERS],
    method: ['email', 'google'],
    // login_failed, sign_up_failed and catalog_download_failed share the GA4 `reason` dimension
    reason: ['invalid_credentials', 'not_confirmed', 'email_exists', 'weak_password', 'invalid_code', 'rate_limited', 'network', 'other', 'not_found', 'render', 'timeout'],
    step: ['submit', 'confirm'],
    location: ['landing', 'header', 'hero', 'crossword', 'poster', 'poster-example', 'catalog-header', 'catalog-card', 'catalog-document'],
    lang: ['en', 'es', 'de', 'ru'],
    results_bucket: ['0', '1-5', '6+'],
    kind: ['pdf', 'png', 'svg'],
    wait_bucket: ['0-2s', '3-5s', '6-15s', '16s+'],
}
