import type { DocumentSummary } from '../types'

export function summary(patch: Partial<DocumentSummary> = {}): DocumentSummary {
  return {
    documentId: 'd1', userId: 'u1', title: 'Кроссворд по геометрии', tags: [], category: null,
    subjects: ['geometry', 'crosswords-puzzles'], language: 'ru', thumbnailS3Key: null,
    likesCount: 0, viewsCount: 0, metadata: { orientation: 'portrait', pageCount: 2 }, size: 0,
    createdAt: '2026-01-01T00:00:00Z', updatedAt: '2026-01-02T00:00:00Z',
    titleI18n: { en: 'Geometry crossword' },
    ...patch,
  }
}
