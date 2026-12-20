/** The documents API limits, checked before the request so a bad `q` never reaches it. */
const MIN_LETTERS_OR_DIGITS = 2
const MAX_CHARACTERS = 100

export type SearchQueryError = 'tooShort' | 'tooLong'

export function checkSearchQuery(raw: string): { q: string } | { error: SearchQueryError } {
  const q = raw.trim()
  if ([...q].length > MAX_CHARACTERS) return { error: 'tooLong' }
  if ((q.match(/[\p{L}\p{N}]/gu) ?? []).length < MIN_LETTERS_OR_DIGITS) return { error: 'tooShort' }
  // The API splits words after NFKD; some letters (halfwidth voiced marks) become marks there.
  if (!/[\p{L}\p{N}]/u.test(q.normalize('NFKD'))) return { error: 'tooShort' }
  return { q }
}

export type ResultsBucket = '0' | '1-5' | '6+'

export function resultsBucket(total: number): ResultsBucket {
  if (total === 0) return '0'
  return total <= 5 ? '1-5' : '6+'
}
