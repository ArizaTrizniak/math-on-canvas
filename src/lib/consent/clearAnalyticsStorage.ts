/**
 * Everything the site and the editor keep in the browser for statistics only. Sign-in,
 * language, documents and the consent record itself are not touched (BL-0084).
 */
const SESSION_PREFIXES = ['moc_analytics_', 'catalog:viewed:']
const SESSION_KEYS = ['moc_last_auth_trigger']
const LOCAL_KEYS = ['moc_first_visit']

const isGaCookie = (name: string): boolean => name === '_ga' || name.startsWith('_ga_')

/** GA4 sets its cookies on the widest domain it can, and a cookie is only removed with the same domain. */
function cookieDomains(hostname: string): string[] {
    const labels = hostname.split('.')
    const parents = labels.slice(0, -1).map((_, index) => `.${labels.slice(index).join('.')}`)
    return ['', hostname, ...parents].map((domain) => (domain ? `; domain=${domain}` : ''))
}

function clearGaCookies(): void {
    const names = document.cookie.split(';').map((pair) => pair.split('=')[0].trim()).filter(isGaCookie)
    for (const name of names) {
        for (const domain of cookieDomains(window.location.hostname)) {
            document.cookie = `${name}=; max-age=0; expires=Thu, 01 Jan 1970 00:00:00 GMT; path=/${domain}`
        }
    }
}

function clearSessionKeys(): void {
    const keys = Array.from({ length: sessionStorage.length }, (_, index) => sessionStorage.key(index) ?? '')
    for (const key of keys) {
        if (SESSION_KEYS.includes(key) || SESSION_PREFIXES.some((prefix) => key.startsWith(prefix))) {
            sessionStorage.removeItem(key)
        }
    }
}

function clearLocalKeys(): void {
    for (const key of LOCAL_KEYS) localStorage.removeItem(key)
}

export function clearAnalyticsStorage(): void {
    for (const clear of [clearGaCookies, clearSessionKeys, clearLocalKeys]) {
        try {
            clear()
        } catch {
            // blocked in this browser: the other two still have to run
        }
    }
}
