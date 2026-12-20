import type { CatalogStrings } from './i18n'
import { checkSearchQuery, type SearchQueryError } from './searchQuery'

export interface HubSearch {
  q?: string
  error?: SearchQueryError
}

export function readHubSearch(current: URLSearchParams): HubSearch {
  const raw = current.get('q')
  if (!raw) return {}
  const checked = checkSearchQuery(raw)
  return 'q' in checked ? { q: checked.q } : { error: checked.error }
}

export function searchTexts(strings: CatalogStrings, q: string, total: number | undefined) {
  return {
    found: !total ? null : strings.search.found.replace('{count}', String(total)),
    emptyTitle: strings.search.emptyTitle.replace('{q}', q),
    emptyBody: strings.search.emptyBody,
  }
}
