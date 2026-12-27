'use client'

import { createContext, useCallback, useContext, useState, type ReactNode } from 'react'
import type { DownloadLocation } from '@/common/analytics/events'
import { track } from '@/common/analytics/track'
import type { LanguageCode } from '@/lib/i18n/constants'
import type { CatalogStrings } from '../i18n'
import { DownloadDialog } from './DownloadDialog'

export interface DownloadTarget {
  documentId: string
  title: string
  thumbnailUrl: string | null
  /** Null when the catalog does not know it; the export page tells later. */
  sheetCount: number | null
  language: string
}

type OpenDownload = (target: DownloadTarget, location: DownloadLocation) => void

const DownloadContext = createContext<OpenDownload>(() => {})

export const useDownload = (): OpenDownload => useContext(DownloadContext)

interface Props {
  lang: LanguageCode
  /** Passed from the server, so that the browser does not load the texts of every language. */
  strings: CatalogStrings['download']
  openLabel: string
  children: ReactNode
}

/** One download dialog for all the templates of the page. */
export function DownloadProvider({ lang, strings, openLabel, children }: Props) {
  const [current, setCurrent] = useState<{ target: DownloadTarget; location: DownloadLocation } | null>(null)

  const open = useCallback<OpenDownload>((target, location) => {
    setCurrent({ target, location })
    track({ name: 'catalog_download_opened', location })
  }, [])

  return (
    <DownloadContext value={open}>
      {children}
      {current && (
        <DownloadDialog
          key={current.target.documentId}
          {...current}
          lang={lang}
          strings={strings}
          openLabel={openLabel}
          onClose={() => setCurrent(null)}
        />
      )}
    </DownloadContext>
  )
}
