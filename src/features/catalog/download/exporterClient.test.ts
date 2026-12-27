// @vitest-environment happy-dom

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { createExporter, EXPORT_TIMEOUT_MS, type Exporter } from './exporterClient'

const PAGES = [{ index: 1, widthMm: 210, heightMm: 297 }]
let exporter: Exporter
let frameWindow: Window
let postMessage: ReturnType<typeof vi.fn>

const frame = () => document.querySelector('iframe')
const receive = (data: unknown, from: { origin?: string; source?: unknown } = {}) =>
  window.dispatchEvent(new MessageEvent('message', {
    data, origin: from.origin ?? window.location.origin, source: (from.source ?? frameWindow) as Window,
  }))
const start = (id = 't1') => {
  exporter = createExporter(id)
  postMessage = vi.fn()
  frameWindow = { postMessage } as unknown as Window
  Object.defineProperty(frame(), 'contentWindow', { value: frameWindow })
}
/** The state of a promise once the microtasks have run. */
const stateOf = async (promise: Promise<unknown>) => {
  let state = 'pending'
  promise.then(() => { state = 'resolved' }, () => { state = 'rejected' })
  await vi.advanceTimersByTimeAsync(0)
  return state
}
const sentRequest = () => postMessage.mock.calls.at(-1)![0] as { requestId: string }

beforeEach(() => {
  vi.useFakeTimers()
  const { happyDOM } = window as unknown as { happyDOM: { settings: { disableIframePageLoading: boolean } } }
  happyDOM.settings.disableIframePageLoading = true
})
afterEach(() => {
  exporter.dispose()
  vi.useRealTimers()
})

describe('createExporter', () => {
  it('loads the export page in a hidden frame', () => {
    start('a/b')
    expect(frame()!.getAttribute('src')).toBe('/editor/export?template=a%2Fb')
    expect(frame()!.getAttribute('aria-hidden')).toBe('true')
    expect(frame()!.getAttribute('tabindex')).toBe('-1')
    // Not display: none, browsers may skip fonts in such frames
    expect(frame()!.style.display).not.toBe('none')
    expect(frame()!.style.width).toBe('0px')
  })

  it('sends a request made before ready after it, and returns the file', async () => {
    start()
    const file = exporter.request('png', 2)
    await vi.advanceTimersByTimeAsync(0)
    expect(postMessage).not.toHaveBeenCalled()

    receive({ v: 1, type: 'ready', pages: PAGES })
    await expect(exporter.ready).resolves.toEqual(PAGES)
    await vi.advanceTimersByTimeAsync(0)
    expect(postMessage).toHaveBeenCalledWith(
      { v: 1, type: 'export', requestId: expect.any(String), format: 'png', sheets: 2 }, window.location.origin)

    const blob = new Blob(['x'])
    receive({ v: 1, type: 'done', requestId: sentRequest().requestId, blob })
    await expect(file).resolves.toBe(blob)
  })

  it('ignores answers to other requests, from other origins and other windows', async () => {
    start()
    receive({ v: 1, type: 'ready', pages: PAGES }, { origin: 'https://evil.example' })
    receive({ v: 1, type: 'ready', pages: PAGES }, { source: window })
    expect(await stateOf(exporter.ready)).toBe('pending')

    receive({ v: 1, type: 'ready', pages: PAGES })
    const file = exporter.request('pdf', 'all')
    await vi.advanceTimersByTimeAsync(0)
    const done = { v: 1, type: 'done', requestId: sentRequest().requestId, blob: new Blob(['x']) }
    receive({ ...done, requestId: 'other' })
    receive(done, { origin: 'https://evil.example' })
    receive(done, { source: window })
    receive({ ...done, blob: 'not a file' })
    expect(await stateOf(file)).toBe('pending')
  })

  it('reports a failed load and a failed request', async () => {
    start()
    receive({ v: 1, type: 'error', code: 'not_found' })
    await expect(exporter.ready).rejects.toMatchObject({ reason: 'not_found' })
    await expect(exporter.request('pdf', 'all')).rejects.toMatchObject({ reason: 'not_found' })
    exporter.dispose()

    start()
    receive({ v: 1, type: 'ready', pages: PAGES })
    const file = exporter.request('pdf', 'all')
    await vi.advanceTimersByTimeAsync(0)
    receive({ v: 1, type: 'error', requestId: sentRequest().requestId, code: 'render' })
    await expect(file).rejects.toMatchObject({ reason: 'render' })
  })

  it('gives up after a minute of silence', async () => {
    start()
    const ready = expect(exporter.ready).rejects.toMatchObject({ reason: 'timeout' })
    await vi.advanceTimersByTimeAsync(EXPORT_TIMEOUT_MS)
    await ready
    exporter.dispose()

    start()
    receive({ v: 1, type: 'ready', pages: PAGES })
    const file = expect(exporter.request('pdf', 'all')).rejects.toMatchObject({ reason: 'timeout' })
    await vi.advanceTimersByTimeAsync(EXPORT_TIMEOUT_MS)
    await file
  })

  it('goes silent when disposed', async () => {
    start()
    receive({ v: 1, type: 'ready', pages: PAGES })
    const file = exporter.request('pdf', 'all')
    await vi.advanceTimersByTimeAsync(0)
    exporter.dispose()
    expect(frame()).toBeNull()
    receive({ v: 1, type: 'done', requestId: sentRequest().requestId, blob: new Blob(['x']) })
    await vi.advanceTimersByTimeAsync(EXPORT_TIMEOUT_MS)
    expect(await stateOf(file)).toBe('pending')
  })
})
