import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, it, expect } from 'vitest'
import { TopRanked } from './TopRanked'
import { summary } from './catalogFixtures.test-utils'
import type { DocumentSummary } from '../types'

function render(documents: DocumentSummary[]) {
  return renderToStaticMarkup(createElement(TopRanked, {
    documents, lang: 'en', title: 'Most liked', seeAllHref: '/en/catalog?sort=likesCount', seeAllLabel: 'See all', likesLabel: 'Likes',
  }))
}

describe('TopRanked', () => {
  it('renders nothing when no document has a like', () => {
    expect(render([summary({ documentId: 'a' }), summary({ documentId: 'b' })])).toBe('')
  })

  it('lists only liked documents, with the title in the page language', () => {
    const html = render([
      summary({ documentId: 'a', likesCount: 2 }),
      summary({ documentId: 'b', likesCount: 0, title: 'Unliked', titleI18n: null }),
    ])
    expect(html).toContain('Geometry crossword')
    expect(html).not.toContain('Unliked')
  })
})
