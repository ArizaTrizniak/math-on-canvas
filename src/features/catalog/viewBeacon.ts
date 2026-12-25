import { consentManager } from '@/lib/consent/consentManager'
import { documentsApiBaseUrl } from './config'

const viewedOnThisPage = new Set<string>()

/**
 * True at most once per session per document. The session marker is a record for statistics,
 * so without consent a repeated view is recognised only until the page is reloaded (BL-0084).
 */
export function shouldRecordView(documentId: string): boolean {
  if (viewedOnThisPage.has(documentId)) return false
  viewedOnThisPage.add(documentId)
  if (consentManager.getState() !== 'granted') return true
  const key = `catalog:viewed:${documentId}`
  try {
    if (sessionStorage.getItem(key)) return false
    sessionStorage.setItem(key, '1')
    return true
  } catch {
    return true
  }
}

export function sendViewBeacon(documentId: string): void {
  try {
    void fetch(`${documentsApiBaseUrl()}/catalog/documents/${encodeURIComponent(documentId)}/views`, {
      method: 'POST',
      keepalive: true,
    })
  } catch { /* best effort */ }
}

/** Waits until it is known whether the session marker may be read: a reload must not count twice. */
export function recordView(documentId: string): void {
  consentManager.whenResolved(() => {
    if (shouldRecordView(documentId)) sendViewBeacon(documentId)
  })
}
