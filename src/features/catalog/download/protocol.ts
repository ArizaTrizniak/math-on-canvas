/**
 * Messages between the catalog and the editor's export page (/editor/export).
 * The types are a copy of src/exportPage/protocol.ts in the editor (m_p_e): change both together.
 */
export type ExportFormat = 'pdf' | 'png' | 'svg'

export type ExportErrorCode = 'not_found' | 'network' | 'render'

export type ExportRequest = {
  v: 1
  type: 'export'
  requestId: string
  format: ExportFormat
  /** A sheet number from 1. A PDF always holds every sheet. */
  sheets: 'all' | number
}

export type ExporterMessage =
  | { v: 1; type: 'ready'; pages: { index: number; widthMm: number; heightMm: number }[] }
  | { v: 1; type: 'done'; requestId: string; blob: Blob }
  /** Without requestId: the template could not be loaded, no request will succeed. */
  | { v: 1; type: 'error'; requestId?: string; code: ExportErrorCode }

const ERROR_CODES: readonly unknown[] = ['not_found', 'network', 'render'] satisfies ExportErrorCode[]

/** The message of the export page, or null for anything else. */
export function parseExporterMessage(data: unknown): ExporterMessage | null {
  if (typeof data !== 'object' || data === null) return null
  const { v, type, requestId, pages, blob, code } = data as Record<string, unknown>
  if (v !== 1) return null
  const valid =
    (type === 'ready' && Array.isArray(pages) && pages.length > 0) ||
    (type === 'done' && typeof requestId === 'string' && blob instanceof Blob) ||
    (type === 'error' && (requestId === undefined || typeof requestId === 'string') && ERROR_CODES.includes(code))
  return valid ? (data as ExporterMessage) : null
}
