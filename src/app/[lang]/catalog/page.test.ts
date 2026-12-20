import { describe, it, expect, vi } from 'vitest'

vi.mock('@/features/catalog/serverClient', () => ({ listPublicDocuments: vi.fn() }))

import { generateMetadata } from './page'

const metadataFor = (searchParams: Record<string, string>) =>
  generateMetadata({ params: Promise.resolve({ lang: 'en' }), searchParams: Promise.resolve(searchParams) })

describe('CatalogHubPage generateMetadata', () => {
  it('keeps a search page out of the index and out of the referrer of the next page', async () => {
    const meta = await metadataFor({ q: 'circle worksheet' })
    expect(meta.robots).toEqual({ index: false, follow: true })
    expect(meta.referrer).toBe('strict-origin')
    expect(meta.alternates?.canonical).toBe('https://www.math-on-canvas.com/en/catalog')
  })

  it('leaves the catalog without a search indexable, with the default referrer', async () => {
    const meta = await metadataFor({ category: 'geometry' })
    expect(meta.robots).toBeUndefined()
    expect(meta.referrer).toBeUndefined()
  })
})
