import { initAnalytics } from '@/common/utils/analytics'
import { documentsApiBaseUrl } from './config'

const viewedOnThisPage = new Set<string>()

/** True at most once per document: per session where GA4 runs, until a reload elsewhere (the mark is a record for statistics). */
function isFirstView(documentId: string, mayKeepMark: boolean): boolean {
  if (viewedOnThisPage.has(documentId)) return false
  viewedOnThisPage.add(documentId)
  if (!mayKeepMark) return true
  const key = `catalog:viewed:${documentId}`
  try {
    if (sessionStorage.getItem(key)) return false
    sessionStorage.setItem(key, '1')
    return true
  } catch {
    return true
  }
}

function sendViewBeacon(documentId: string): void {
  try {
    void fetch(`${documentsApiBaseUrl()}/catalog/documents/${encodeURIComponent(documentId)}/views`, {
      method: 'POST',
      keepalive: true,
    })
  } catch { /* best effort */ }
}

export async function recordView(documentId: string): Promise<void> {
  const mayKeepMark = await initAnalytics()
  if (isFirstView(documentId, mayKeepMark)) sendViewBeacon(documentId)
}
