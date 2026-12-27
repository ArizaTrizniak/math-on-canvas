import { describe, expect, it } from 'vitest'
import { downloadFileName, pageSizeLabel, waitBucket } from './downloadFile'

const name = (patch: Partial<Parameters<typeof downloadFileName>[0]>) =>
  downloadFileName({ title: 'Square', format: 'pdf', sheets: 'all', sheetCount: 1, sheetLabel: '', ...patch })

describe('downloadFileName', () => {
  it('uses the title without characters that file systems forbid', () => {
    expect(name({ title: 'Кроссворд: «Углы»?', sheetCount: 2 })).toBe('Кроссворд «Углы».pdf')
    expect(name({ title: ' ..a\\b/c*d"e<f>g|h\n.. ' })).toBe('a b c d e f g h.pdf')
  })

  it('names one sheet of several, and only then', () => {
    expect(name({ format: 'png', sheets: 2, sheetCount: 4, sheetLabel: 'sheet 2' })).toBe('Square, sheet 2.png')
    expect(name({ format: 'png', sheets: 1, sheetLabel: 'sheet 1' })).toBe('Square.png')
  })

  it('is a ZIP for all sheets as pictures', () => {
    expect(name({ format: 'svg', sheetCount: 4 })).toBe('Square.zip')
    expect(name({ format: 'svg', sheetCount: 1 })).toBe('Square.svg')
  })

  it('stays usable for an empty or a very long title', () => {
    expect(name({ title: '???' })).toBe('math-on-canvas.pdf')
    expect(name({ title: 'я'.repeat(300) })).toBe(`${'я'.repeat(120)}.pdf`)
  })
})

describe('waitBucket', () => {
  it.each([
    [0, '0-2s'], [2999, '0-2s'], [3000, '3-5s'], [5999, '3-5s'], [6000, '6-15s'], [15999, '6-15s'], [16000, '16s+'],
  ])('%i ms → %s', (ms, bucket) => {
    expect(waitBucket(ms)).toBe(bucket)
  })
})

describe('pageSizeLabel', () => {
  it.each([
    [210, 297, 'A4'], [297, 420, 'A3'], [279.4, 215.9, 'Letter'], [279.4, 431.8, '11×17″'], [457.2, 609.6, '18×24″'],
    [300, 115, '300×115 mm'],
  ])('%d×%d → %s', (w, h, label) => {
    expect(pageSizeLabel(w, h)).toBe(label)
  })
})
