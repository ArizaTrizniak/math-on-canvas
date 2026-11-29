import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, it, expect } from 'vitest'
import { OpenInEditorCTA } from './OpenInEditorCTA'

describe('OpenInEditorCTA', () => {
  it('renders a direct editor link with the default class and label', () => {
    const html = renderToStaticMarkup(
      createElement(OpenInEditorCTA, {
        documentId: 'doc-123',
        label: 'Open in editor',
      }),
    )

    expect(html).toBe('<a href="/editor?doc=doc-123" class="catalog-cta">Open in editor</a>')
  })

  it('encodes documentId and applies custom className', () => {
    const html = renderToStaticMarkup(
      createElement(OpenInEditorCTA, {
        documentId: 'doc/1?a=b',
        label: 'Open',
        className: 'catalog-doc__cta',
      }),
    )

    expect(html).toBe('<a href="/editor?doc=doc%2F1%3Fa%3Db" class="catalog-doc__cta">Open</a>')
  })
})
