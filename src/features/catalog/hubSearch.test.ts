import { describe, it, expect } from 'vitest'
import { readHubSearch, searchTexts } from './hubSearch'
import { getCatalogStrings } from './i18n'

describe('readHubSearch', () => {
  it('has no search without q or with an empty q', () => {
    expect(readHubSearch(new URLSearchParams(''))).toEqual({})
    expect(readHubSearch(new URLSearchParams('q='))).toEqual({})
  })

  it('returns the trimmed q when the documents API accepts it', () => {
    expect(readHubSearch(new URLSearchParams('q=+circle+'))).toEqual({ q: 'circle' })
  })

  it('returns the reason instead of a q the documents API would reject', () => {
    expect(readHubSearch(new URLSearchParams('q=6'))).toEqual({ error: 'tooShort' })
    expect(readHubSearch(new URLSearchParams(`q=${'a'.repeat(101)}`))).toEqual({ error: 'tooLong' })
  })
})

describe('searchTexts', () => {
  it('names the query in the empty state and counts the result', () => {
    const texts = searchTexts(getCatalogStrings('ru'), 'кроссворд', 3)
    expect(texts.found).toBe('Найдено: 3')
    expect(texts.emptyTitle).toBe('По запросу «кроссворд» ничего не нашлось')
  })

  it('has no count without results, where the empty state names the query, or without a total from the API', () => {
    expect(searchTexts(getCatalogStrings('en'), 'circle', 0).found).toBeNull()
    expect(searchTexts(getCatalogStrings('en'), 'circle', undefined).found).toBeNull()
  })
})
