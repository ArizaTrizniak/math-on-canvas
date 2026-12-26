import { whenAnalyticsRuns } from '@/common/utils/analytics'
import { documentsApiBaseUrl } from './config'

const viewedOnThisPage = new Set<string>()

function readMark(key: string): boolean {
  try {
    return sessionStorage.getItem(key) !== null
  } catch {
    return false
  }
}

function writeMark(key: string): void {
  try {
    sessionStorage.setItem(key, '1')
  } catch { /* storage blocked: a reload counts the view again */ }
}

/** True once per document: per session where GA4 runs, until a reload elsewhere (the mark is a record for statistics). */
function isFirstView(documentId: string): boolean {
  const key = `catalog:viewed:${documentId}`
  if (viewedOnThisPage.has(documentId) || readMark(key)) return false
  viewedOnThisPage.add(documentId)
  whenAnalyticsRuns(() => writeMark(key))
  return true
}

function sendViewBeacon(documentId: string): void {
  try {
    void fetch(`${documentsApiBaseUrl()}/catalog/documents/${encodeURIComponent(documentId)}/views`, {
      method: 'POST',
      keepalive: true,
    })
  } catch { /* best effort */ }
}

export function recordView(documentId: string): void {
  if (isFirstView(documentId)) sendViewBeacon(documentId)
}
