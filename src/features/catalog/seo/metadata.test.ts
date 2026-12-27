import { describe, it, expect } from 'vitest'
import { documentLocalizedMeta, documentSearchMeta, hreflangAlternates, localizedTitle } from './metadata'
import type { CatalogDocumentMeta } from '../types'

const base: CatalogDocumentMeta = {
  documentId: 'd1', userId: 'u1', title: 'Triangle Poster', tags: [], category: 'geometry',
  language: 'en', thumbnailS3Key: null, likesCount: 0, viewsCount: 0,
  metadata: { orientation: 'portrait', pageCount: 1 }, size: 0,
  createdAt: '2026-01-01T00:00:00Z', updatedAt: '2026-01-02T00:00:00Z',
  description: 'A geometry poster', titleI18n: { ru: 'Постер треугольников' },
  descriptionI18n: { ru: 'Геометрический постер' }, visibility: 'public',
}

describe('documentLocalizedMeta', () => {
  it('uses the translated title/description for a non-default locale', () => {
    const m = documentLocalizedMeta(base, 'ru')
    expect(m.title).toBe('Постер треугольников')
    expect(m.description).toBe('Геометрический постер')
  })
  it('falls back to the base title/description when no translation exists', () => {
    const m = documentLocalizedMeta(base, 'de')
    expect(m.title).toBe('Triangle Poster')
    expect(m.description).toBe('A geometry poster')
  })
})

describe('documentSearchMeta', () => {
  const square = { ...base, title: 'Square', titleI18n: { ru: 'Квадрат' }, descriptionI18n: { ru: 'Свойства квадрата.' } }

  it('offers the download in the title and the description', () => {
    expect(documentSearchMeta(square, 'ru')).toEqual({
      title: 'Квадрат: скачать PDF, PNG, SVG бесплатно',
      description: 'Свойства квадрата. Скачайте бесплатно и распечатайте или измените онлайн.',
    })
  })

  it('separates the sentences when there is no full stop, or no description', () => {
    expect(documentSearchMeta(base, 'en').description)
      .toBe('A geometry poster. Download it for free and print, or edit it online.')
    expect(documentSearchMeta({ ...base, description: null, descriptionI18n: null }, 'ru').description)
      .toBe('Постер треугольников. Скачайте бесплатно и распечатайте или измените онлайн.')
  })

  it('treats an empty description as a missing one', () => {
    const empty = { ...base, description: '', descriptionI18n: { ru: ' ' } }
    expect(documentSearchMeta(empty, 'ru').description)
      .toBe('Постер треугольников. Скачайте бесплатно и распечатайте или измените онлайн.')
    expect(documentLocalizedMeta(empty, 'en').description).toBe('Triangle Poster')
  })

  it('does not promise a download of a paid template', () => {
    const paid = { ...square, access: 'premium' }
    expect(documentSearchMeta(paid, 'ru')).toEqual(documentLocalizedMeta(paid, 'ru'))
  })
})

describe('localizedTitle', () => {
  it('uses the translation for the page language and the base title otherwise', () => {
    const doc = { title: 'Кроссворд', titleI18n: { en: 'Crossword' } }
    expect(localizedTitle(doc, 'en')).toBe('Crossword')
    expect(localizedTitle(doc, 'ru')).toBe('Кроссворд')
    expect(localizedTitle({ title: 'Кроссворд' }, 'en')).toBe('Кроссворд')
    expect(localizedTitle({ title: 'Кроссворд', titleI18n: null }, 'en')).toBe('Кроссворд')
  })
})

describe('hreflangAlternates', () => {
  it('returns all 4 locales plus x-default for a path', () => {
    const alt = hreflangAlternates('/catalog/triangle-poster-d1')
    expect(alt['en']).toBe('https://www.math-on-canvas.com/en/catalog/triangle-poster-d1')
    expect(alt['ru']).toBe('https://www.math-on-canvas.com/ru/catalog/triangle-poster-d1')
    expect(alt['x-default']).toBe('https://www.math-on-canvas.com/en/catalog/triangle-poster-d1')
  })
})
