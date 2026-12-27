import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, it, expect } from 'vitest'
import { CatalogCard } from './CatalogCard'
import { summary } from './catalogFixtures.test-utils'

function render(lang: string) {
  return renderToStaticMarkup(createElement(CatalogCard, { doc: summary(), lang }))
}

describe('CatalogCard', () => {
  it('shows the title in the page language', () => {
    expect(render('en')).toContain('>Geometry crossword</a>')
    expect(render('ru')).toContain('>Кроссворд по геометрии</a>')
  })

  it('keeps the link built from the base title, so published addresses do not change', () => {
    const doc = summary({ title: 'Triangle Poster', titleI18n: { ru: 'Постер о треугольниках' } })
    const html = renderToStaticMarkup(createElement(CatalogCard, { doc, lang: 'ru' }))
    expect(html).toContain('href="/ru/catalog/triangle-poster-d1"')
    expect(html).toContain('>Постер о треугольниках</a>')
  })

  it('has a download button named after the template', () => {
    expect(render('en')).toContain('aria-label="Download: Geometry crossword"')
  })

  it('has no download button for a paid template', () => {
    const html = renderToStaticMarkup(createElement(CatalogCard, { doc: summary({ access: 'premium' }), lang: 'en' }))
    expect(html).not.toContain('Download')
    expect(html).toContain('Open in editor')
  })

  it('does not claim a paper size', () => {
    expect(render('en')).not.toContain('A4')
    expect(render('en')).toContain('2 p.')
  })

  it('labels a geometry crossword as a crossword', () => {
    expect(render('en')).toContain('</span>Crosswords</span>')
    expect(render('en')).not.toContain('>Geometry<')
  })
})
