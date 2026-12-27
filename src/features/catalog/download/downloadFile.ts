import type { ExportFormat } from './protocol'

const MAX_NAME_LENGTH = 120

interface FileNameParts {
  title: string
  format: ExportFormat
  sheets: 'all' | number
  sheetCount: number
  /** "sheet 2" in the page language. */
  sheetLabel: string
}

/** All sheets as pictures come in one archive. */
export const isZip = (format: ExportFormat, sheets: 'all' | number, sheetCount: number): boolean =>
  format !== 'pdf' && sheets === 'all' && sheetCount > 1

/** The template title without characters that file systems forbid. */
export function downloadFileName({ title, format, sheets, sheetCount, sheetLabel }: FileNameParts): string {
  const cleaned = title.replace(/[\\/:*?"<>|\p{Cc}]/gu, ' ').replace(/\s+/g, ' ').replace(/^[. ]+/, '')
  const base = Array.from(cleaned).slice(0, MAX_NAME_LENGTH).join('').replace(/[. ]+$/, '') || 'math-on-canvas'
  const part = sheets !== 'all' && sheetCount > 1 ? `, ${sheetLabel}` : ''
  return `${base}${part}.${isZip(format, sheets, sheetCount) ? 'zip' : format}`
}

export type WaitBucket = '0-2s' | '3-5s' | '6-15s' | '16s+'

export function waitBucket(ms: number): WaitBucket {
  if (ms < 3000) return '0-2s'
  if (ms < 6000) return '3-5s'
  return ms < 16000 ? '6-15s' : '16s+'
}

/** Short side, long side, in millimetres. */
const PAPER_SIZES: readonly [string, number, number][] = [
  ['A5', 148, 210],
  ['A4', 210, 297],
  ['A3', 297, 420],
  ['A2', 420, 594],
  ['A1', 594, 841],
  ['Letter', 215.9, 279.4],
  ['Legal', 215.9, 355.6],
  ['11×17″', 279.4, 431.8],
  ['18×24″', 457.2, 609.6],
  ['24×36″', 609.6, 914.4],
]

/** "A4", or "300×115 mm" for a size without a name. */
export function pageSizeLabel(widthMm: number, heightMm: number): string {
  const short = Math.min(widthMm, heightMm)
  const long = Math.max(widthMm, heightMm)
  const paper = PAPER_SIZES.find(([, s, l]) => Math.abs(s - short) <= 1 && Math.abs(l - long) <= 1)
  return paper ? paper[0] : `${Math.round(widthMm)}×${Math.round(heightMm)} mm`
}

export function saveBlobUrl(url: string, fileName: string): void {
  const link = document.createElement('a')
  link.href = url
  link.download = fileName
  document.body.append(link)
  link.click()
  link.remove()
}

/** Not at once: the browser may still be reading a large file, or asking the person where to save it. */
export function releaseBlobUrl(url: string): void {
  setTimeout(() => URL.revokeObjectURL(url), 60_000)
}
