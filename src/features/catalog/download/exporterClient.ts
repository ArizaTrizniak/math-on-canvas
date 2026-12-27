import { parseExporterMessage, type ExportErrorCode, type ExportFormat, type ExportRequest } from './protocol'

export type ExportFailure = ExportErrorCode | 'timeout'

export class ExportError extends Error {
  readonly reason: ExportFailure

  constructor(reason: ExportFailure) {
    super(`Export failed: ${reason}`)
    this.name = 'ExportError'
    this.reason = reason
  }
}

export type SheetSize = { index: number; widthMm: number; heightMm: number }

export interface Exporter {
  /** Sizes of the sheets once the template is loaded. */
  ready: Promise<SheetSize[]>
  request(format: ExportFormat, sheets: 'all' | number): Promise<Blob>
  /** Removes the frame. Promises that are still pending never settle. */
  dispose(): void
}

/** How long the export page may stay silent before `ready`, and then before each file. */
export const EXPORT_TIMEOUT_MS = 60_000

/** A promise that fails with `timeout` when nobody settles it in time. */
function deferred<T>() {
  let resolve!: (value: T) => void
  let reject!: (error: ExportError) => void
  const promise = new Promise<T>((res, rej) => {
    resolve = res
    reject = rej
  })
  const timer = setTimeout(() => reject(new ExportError('timeout')), EXPORT_TIMEOUT_MS)
  promise.catch(() => {}).finally(() => clearTimeout(timer))
  return { promise, resolve, reject, cancel: () => clearTimeout(timer) }
}

/** Opens the editor's export page for one template in a hidden frame and asks it for files. */
export function createExporter(templateId: string): Exporter {
  const { origin } = window.location
  const loading = deferred<SheetSize[]>()
  const files = new Map<string, ReturnType<typeof deferred<Blob>>>()
  let disposed = false

  const frame = document.createElement('iframe')
  // `template`, never `doc`: the regular editor replaces the open document on ?doc=
  frame.src = `/editor/export?template=${encodeURIComponent(templateId)}`
  frame.tabIndex = -1
  frame.setAttribute('aria-hidden', 'true')
  // Not display: none, browsers may skip layout and fonts in such frames
  Object.assign(frame.style, { position: 'absolute', width: '0px', height: '0px', border: '0' })

  const onMessage = (event: MessageEvent) => {
    if (event.origin !== origin || event.source !== frame.contentWindow) return
    const message = parseExporterMessage(event.data)
    if (!message) return
    if (message.type === 'ready') loading.resolve(message.pages)
    else if (message.type === 'done') files.get(message.requestId)?.resolve(message.blob)
    else if (message.requestId === undefined) loading.reject(new ExportError(message.code))
    else files.get(message.requestId)?.reject(new ExportError(message.code))
  }
  window.addEventListener('message', onMessage)
  document.body.append(frame)

  return {
    ready: loading.promise,

    async request(format, sheets) {
      await loading.promise
      if (disposed) return new Promise<Blob>(() => {})
      const file = deferred<Blob>()
      const requestId = String(files.size + 1)
      files.set(requestId, file)
      const request: ExportRequest = { v: 1, type: 'export', requestId, format, sheets }
      frame.contentWindow?.postMessage(request, origin)
      return file.promise
    },

    dispose() {
      disposed = true
      window.removeEventListener('message', onMessage)
      loading.cancel()
      files.forEach((file) => file.cancel())
      frame.remove()
    },
  }
}
