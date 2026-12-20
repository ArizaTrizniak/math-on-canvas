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
    emptyTitle: strings.search.emptyTitle.replace('{q}', () => q),
    emptyBody: strings.search.emptyBody,
  }
}

/** The query and the filters that change the matches: sorting or paging is not a new search. */
export function searchEventKey(current: URLSearchParams): string {
  const key = new URLSearchParams()
  for (const name of ['q', 'category', 'tags', 'language']) {
    for (const value of current.getAll(name)) key.append(name, value)
  }
  return key.toString()
}
