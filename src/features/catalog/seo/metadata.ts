import { BASE_URL } from '@/lib/site'
import { LANGUAGES } from '@/lib/i18n/constants'
import { isDownloadable } from '../download/isDownloadable'
import { getCatalogStrings } from '../i18n'
import type { CatalogDocumentMeta } from '../types'

/** Title in the page language, falling back to the title the document was saved with. */
export function localizedTitle(doc: { title: string; titleI18n?: Record<string, string> | null }, lang: string): string {
  return doc.titleI18n?.[lang] ?? doc.title
}

/** The template's own description; empty when the author left it blank. */
function ownDescription(doc: CatalogDocumentMeta, lang: string): string {
  return doc.descriptionI18n?.[lang]?.trim() || doc.description?.trim() || ''
}

/** Resolve the localized title/description for a document, falling back to the base fields. */
export function documentLocalizedMeta(doc: CatalogDocumentMeta, lang: string): { title: string; description: string } {
  return {
    title: localizedTitle(doc, lang),
    description: ownDescription(doc, lang) || doc.title,
  }
}

/** Title and description for search results and link previews: they also say that the template can be downloaded. */
export function documentSearchMeta(doc: CatalogDocumentMeta, lang: string): { title: string; description: string } {
  const meta = documentLocalizedMeta(doc, lang)
  if (!isDownloadable(doc)) return meta
  const { metaTitle, metaDownload } = getCatalogStrings(lang).doc
  // Without a description of its own the page is described by its title
  const text = ownDescription(doc, lang) || meta.title
  const sentence = /[.!?…]$/.test(text) ? text : `${text}.`
  return { title: metaTitle.replace('{title}', () => meta.title), description: `${sentence} ${metaDownload}` }
}

/** hreflang map for a locale-less path (e.g. '/catalog/...'), including x-default → en. */
export function hreflangAlternates(path: string): Record<string, string> {
  const out: Record<string, string> = {}
  for (const { code } of LANGUAGES) out[code] = `${BASE_URL}/${code}${path}`
  out['x-default'] = `${BASE_URL}/en${path}`
  return out
}
