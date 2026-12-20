import { BASE_URL } from '@/lib/site'
import { LANGUAGES } from '@/lib/i18n/constants'
import type { CatalogDocumentMeta } from '../types'

/** Title in the page language, falling back to the title the document was saved with. */
export function localizedTitle(doc: { title: string; titleI18n?: Record<string, string> | null }, lang: string): string {
  return doc.titleI18n?.[lang] ?? doc.title
}

/** Resolve the localized title/description for a document, falling back to the base fields. */
export function documentLocalizedMeta(doc: CatalogDocumentMeta, lang: string): { title: string; description: string } {
  return {
    title: localizedTitle(doc, lang),
    description: doc.descriptionI18n?.[lang] ?? doc.description ?? doc.title,
  }
}

/** hreflang map for a locale-less path (e.g. '/catalog/...'), including x-default → en. */
export function hreflangAlternates(path: string): Record<string, string> {
  const out: Record<string, string> = {}
  for (const { code } of LANGUAGES) out[code] = `${BASE_URL}/${code}${path}`
  out['x-default'] = `${BASE_URL}/en${path}`
  return out
}
