import { describe, it, expect } from 'vitest'
import { checkSearchQuery, resultsBucket } from './searchQuery'

describe('checkSearchQuery', () => {
  it('trims the query and accepts 2 or more letters or digits', () => {
    expect(checkSearchQuery('  треугольник ')).toEqual({ q: 'треугольник' })
    expect(checkSearchQuery('ab')).toEqual({ q: 'ab' })
    expect(checkSearchQuery('7 класс')).toEqual({ q: '7 класс' })
  })

  it('rejects fewer than 2 letters or digits, as the documents API does', () => {
    expect(checkSearchQuery('6')).toEqual({ error: 'tooShort' })
    expect(checkSearchQuery('  ')).toEqual({ error: 'tooShort' })
    expect(checkSearchQuery('⚡⚡')).toEqual({ error: 'tooShort' })
    expect(checkSearchQuery('ß')).toEqual({ error: 'tooShort' })
    // Halfwidth voiced marks are letters here but only marks after NFKD, where the API finds no word.
    expect(checkSearchQuery('\uFF9E\uFF9E')).toEqual({ error: 'tooShort' })
  })

  it('rejects more than 100 characters, counting letters outside the Basic Multilingual Plane once', () => {
    expect(checkSearchQuery('a'.repeat(101))).toEqual({ error: 'tooLong' })
    expect(checkSearchQuery('𠮷'.repeat(100))).toEqual({ q: '𠮷'.repeat(100) })
  })
})

describe('resultsBucket', () => {
  it('reports only the size of the result', () => {
    expect(resultsBucket(0)).toBe('0')
    expect(resultsBucket(1)).toBe('1-5')
    expect(resultsBucket(5)).toBe('1-5')
    expect(resultsBucket(6)).toBe('6+')
  })
})
