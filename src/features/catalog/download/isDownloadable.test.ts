import { describe, expect, it } from 'vitest'
import { isDownloadable } from './isDownloadable'

describe('isDownloadable', () => {
  it('allows free templates and older ones without the field', () => {
    expect(isDownloadable({})).toBe(true)
    expect(isDownloadable({ access: null })).toBe(true)
    expect(isDownloadable({ access: 'free' })).toBe(true)
  })

  it('refuses any other access', () => {
    expect(isDownloadable({ access: 'premium' })).toBe(false)
  })
})
