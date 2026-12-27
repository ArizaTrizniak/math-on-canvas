// @vitest-environment happy-dom

import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

const track = vi.hoisted(() => vi.fn())
const createExporter = vi.hoisted(() => vi.fn())
const saveBlobUrl = vi.hoisted(() => vi.fn())
vi.mock('@/common/analytics/track', () => ({ track }))
vi.mock('./exporterClient', async (original) => ({ ...(await original<object>()), createExporter }))
vi.mock('./downloadFile', async (original) => ({ ...(await original<object>()), saveBlobUrl }))

import type { LanguageCode } from '@/lib/i18n/constants'
import { getCatalogStrings } from '../i18n'
import { DownloadButton } from './DownloadButton'
import { DownloadProvider, type DownloadTarget } from './DownloadProvider'
import { ExportError, type SheetSize } from './exporterClient'

/** Exporters in the order the dialog created them, each settled by the test. */
interface FakeExporter {
  id: string
  request: ReturnType<typeof vi.fn>
  dispose: ReturnType<typeof vi.fn>
  load: (pages: SheetSize[]) => Promise<void>
  failLoad: (error: Error) => Promise<void>
  finish: () => Promise<void>
  fail: (error: Error) => Promise<void>
}
let exporters: FakeExporter[]
let container: HTMLDivElement
let root: Root

const letter = (index: number): SheetSize => ({ index, widthMm: 215.9, heightMm: 279.4 })
const TARGET: DownloadTarget = { documentId: 'd/1', title: 'Square', thumbnailUrl: null, sheetCount: 2, language: 'en' }

const dialog = () => document.querySelector('dialog')
const text = () => dialog()?.textContent ?? ''
const button = (label: string) =>
  [...dialog()!.querySelectorAll('button')].find((b) => b.textContent === label || b.getAttribute('aria-label') === label)
const click = (label: string) => act(async () => { button(label)!.click() })
const pressed = () => [...dialog()!.querySelectorAll('[aria-pressed="true"]')].map((b) => b.textContent)

async function open(patch: Partial<DownloadTarget> = {}, lang: LanguageCode = 'en') {
  const strings = getCatalogStrings(lang)
  await act(async () => root.render(
    <DownloadProvider lang={lang} strings={strings.download} openLabel={strings.open}>
      <DownloadButton target={{ ...TARGET, ...patch }} location="catalog-card" label="Open dialog" className="x" />
    </DownloadProvider>,
  ))
  await act(async () => { container.querySelector('button')!.click() })
}

beforeEach(() => {
  ;(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true
  exporters = []
  track.mockReset()
  saveBlobUrl.mockReset()
  createExporter.mockReset().mockImplementation((id: string) => {
    const ready = Promise.withResolvers<SheetSize[]>()
    ready.promise.catch(() => {})
    let file = Promise.withResolvers<Blob>()
    const exporter: FakeExporter = {
      id,
      request: vi.fn(async () => {
        file = Promise.withResolvers<Blob>()
        await ready.promise
        return file.promise
      }),
      dispose: vi.fn(),
      load: (pages) => act(async () => ready.resolve(pages)),
      failLoad: (error) => act(async () => ready.reject(error)),
      finish: () => act(async () => file.resolve(new Blob(['x']))),
      fail: (error) => act(async () => file.reject(error)),
    }
    exporters.push(exporter)
    return { ready: ready.promise, request: exporter.request, dispose: exporter.dispose }
  })
  let n = 0
  vi.spyOn(URL, 'createObjectURL').mockImplementation(() => `blob:${++n}`)
  vi.spyOn(URL, 'revokeObjectURL').mockImplementation(() => {})
  container = document.createElement('div')
  document.body.append(container)
  root = createRoot(container)
})
afterEach(() => {
  act(() => root.unmount())
  container.remove()
  vi.useRealTimers()
  vi.restoreAllMocks()
})

describe('download dialog', () => {
  it('opens with PDF chosen and starts loading the template', async () => {
    await open()
    expect(dialog()!.open).toBe(true)
    expect(createExporter).toHaveBeenCalledWith('d/1')
    expect(pressed()).toEqual(['PDFFor printing'])
    expect(text()).not.toContain('Which sheets')
    expect(track).toHaveBeenCalledWith({ name: 'catalog_download_opened', location: 'catalog-card' })
  })

  it('offers the sheets for pictures of a template with several', async () => {
    await open()
    await click('PNGPicture for slides and chats')
    expect(pressed()).toEqual(['PNGPicture for slides and chats', 'Sheet 1'])
    expect(button('Sheet 2')).toBeDefined()
    expect(button('Sheet 3')).toBeUndefined()
    await click('All sheets (ZIP)')
    expect(button('Download ZIP')).toBeDefined()
  })

  it('has no sheet choice for one sheet', async () => {
    await open({ sheetCount: 1 })
    await click('PNGPicture for slides and chats')
    expect(text()).not.toContain('Which sheets')
    expect(button('Download PNG')).toBeDefined()
  })

  it('learns the sheets and their size from the export page', async () => {
    await open({ sheetCount: null })
    expect(text()).not.toContain('Letter')
    await exporters[0].load([letter(1), letter(2), letter(3)])
    expect(text()).toContain('Letter')
    await click('PNGPicture for slides and chats')
    expect(button('Sheet 3')).toBeDefined()
  })

  it('names the template language only when it differs from the page', async () => {
    await open({ language: 'de' })
    expect(text()).toContain('Language: Deutsch')
    act(() => root.unmount())
    root = createRoot(container)
    await open()
    expect(text()).not.toContain('Language')
  })

  it('makes one file for two clicks, saves it and offers it again', async () => {
    await open()
    await exporters[0].load([letter(1), letter(2)])
    await act(async () => { button('Download PDF')!.click(); button('Download PDF')!.click() })
    const busy = button('Preparing the file…')!
    expect(busy.getAttribute('aria-disabled')).toBe('true')
    await act(async () => busy.click())
    expect(exporters[0].request).toHaveBeenCalledTimes(1)
    expect(exporters[0].request).toHaveBeenCalledWith('pdf', 'all')

    await exporters[0].finish()
    expect(saveBlobUrl).toHaveBeenCalledTimes(1)
    expect(saveBlobUrl).toHaveBeenCalledWith('blob:1', 'Square.pdf')
    expect(text()).toContain('Your file is downloading')
    const again = dialog()!.querySelector<HTMLAnchorElement>('a[download]')!
    expect(again.getAttribute('href')).toBe('blob:1')
    expect(again.download).toBe('Square.pdf')
    expect(track).toHaveBeenLastCalledWith({
      name: 'catalog_download', location: 'catalog-card', kind: 'pdf', wait_bucket: '0-2s',
    })
  })

  it('names the file after the chosen sheet and goes back to the formats', async () => {
    await open()
    await exporters[0].load([letter(1), letter(2)])
    await click('SVGVector for editing')
    await click('Sheet 2')
    await click('Download SVG')
    expect(exporters[0].request).toHaveBeenCalledWith('svg', 2)
    await exporters[0].finish()
    expect(saveBlobUrl).toHaveBeenCalledWith('blob:1', 'Square, sheet 2.svg')
    await click('Another format')
    expect(button('Download SVG')).toBeDefined()
    expect(createExporter).toHaveBeenCalledTimes(1)
  })

  it('names the file by the real number of sheets when it is asked for before they are known', async () => {
    await open({ sheetCount: 4 })
    await click('PNGPicture for slides and chats')
    await click('All sheets (ZIP)')
    await click('Download ZIP')
    await exporters[0].load([letter(1)])
    await exporters[0].finish()
    expect(saveBlobUrl).toHaveBeenCalledWith('blob:1', 'Square.png')
  })

  it('asks which sheet when the template turns out to have several', async () => {
    await open({ sheetCount: null })
    expect(text()).not.toContain('Sheets:')
    await click('PNGPicture for slides and chats')
    await click('Download PNG')
    await exporters[0].load([letter(1), letter(2), letter(3)])
    expect(exporters[0].request).not.toHaveBeenCalled()
    expect(button('Sheet 3')).toBeDefined()
    await click('Download PNG')
    await exporters[0].finish()
    expect(saveBlobUrl).toHaveBeenCalledWith('blob:1', 'Square, sheet 1.png')
  })

  it('moves the focus to the new heading, but not away from a button that stays', async () => {
    await open()
    await exporters[0].load([letter(1), letter(2)])
    const focused: (string | null)[] = []
    dialog()!.querySelector('h2')!.addEventListener('focus', (e) => focused.push((e.target as HTMLElement).textContent))
    button('Download PDF')!.focus()
    await click('Download PDF')
    await exporters[0].finish()
    expect(focused).toEqual(['Your file is downloading'])

    await click('Another format')
    button('Close')!.focus()
    await click('Download PDF')
    await exporters[0].finish()
    expect(document.activeElement).toBe(button('Close'))
  })

  it('keeps the capital letter of the German noun in the file name', async () => {
    await open({}, 'de')
    await exporters[0].load([letter(1), letter(2)])
    await click('PNGBild für Folien und Chats')
    await click('PNG herunterladen')
    await exporters[0].finish()
    expect(saveBlobUrl).toHaveBeenCalledWith('blob:1', 'Square, Blatt 1.png')
  })

  it('shows a failed load only when a file is asked for, and tries again from the start', async () => {
    await open()
    await exporters[0].failLoad(new ExportError('timeout'))
    expect(text()).not.toContain('Could not prepare the file')

    await click('PNGPicture for slides and chats')
    await click('Sheet 2')
    await click('Download PNG')
    expect(text()).toContain('Could not prepare the file')
    expect(text()).not.toContain('Export failed')
    expect(track).toHaveBeenLastCalledWith({
      name: 'catalog_download_failed', location: 'catalog-card', kind: 'png', reason: 'timeout',
    })

    await click('Try again')
    expect(exporters).toHaveLength(2)
    expect(exporters[0].dispose).toHaveBeenCalled()
    await exporters[1].load([letter(1), letter(2)])
    expect(exporters[1].request).toHaveBeenCalledWith('png', 2)
    await exporters[1].finish()
    expect(saveBlobUrl).toHaveBeenCalledWith('blob:1', 'Square, sheet 2.png')
  })

  it('cancels when closed: no file and no event', async () => {
    await open()
    await exporters[0].load([letter(1), letter(2)])
    await click('Download PDF')
    track.mockClear()
    await click('Close')
    expect(dialog()).toBeNull()
    expect(exporters[0].dispose).toHaveBeenCalled()
    await exporters[0].finish()
    expect(saveBlobUrl).not.toHaveBeenCalled()
    expect(track).not.toHaveBeenCalled()
  })

  it('releases the file a minute after closing, not while it is being saved', async () => {
    await open()
    await exporters[0].load([letter(1), letter(2)])
    await click('Download PDF')
    await exporters[0].finish()
    vi.useFakeTimers()
    await click('Close')
    expect(URL.revokeObjectURL).not.toHaveBeenCalled()
    vi.advanceTimersByTime(60_000)
    expect(URL.revokeObjectURL).toHaveBeenCalledWith('blob:1')
  })

  it('leads to the editor with a copy of the template', async () => {
    await open()
    await exporters[0].load([letter(1), letter(2)])
    await click('Download PDF')
    await exporters[0].finish()
    const link = [...dialog()!.querySelectorAll('a')].find((a) => a.textContent === 'Open in editor')!
    expect(link.getAttribute('href')).toBe('/editor?doc=d%2F1')
    link.addEventListener('click', (e) => e.preventDefault())
    await act(async () => link.click())
    expect(track).toHaveBeenLastCalledWith({ name: 'catalog_download_to_editor', location: 'catalog-card' })
  })
})
