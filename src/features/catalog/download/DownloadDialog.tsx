'use client'

import { useEffect, useRef, useState, type MouseEvent } from 'react'
import type { DownloadLocation } from '@/common/analytics/events'
import { track } from '@/common/analytics/track'
import { LANGUAGES, type LanguageCode } from '@/lib/i18n/constants'
import { OpenInEditorCTA } from '../components/OpenInEditorCTA'
import type { CatalogStrings } from '../i18n'
import { downloadFileName, isZip, pageSizeLabel, releaseBlobUrl, saveBlobUrl, waitBucket } from './downloadFile'
import { DownloadIcon } from './DownloadIcon'
import type { DownloadTarget } from './DownloadProvider'
import { createExporter, ExportError, type Exporter, type SheetSize } from './exporterClient'
import type { ExportFormat } from './protocol'
import './DownloadDialog.css'

interface Props {
  target: DownloadTarget
  location: DownloadLocation
  lang: LanguageCode
  strings: CatalogStrings['download']
  openLabel: string
  onClose: () => void
}

type Phase =
  | { name: 'choosing' | 'preparing' | 'failed' }
  | { name: 'done'; url: string; fileName: string }

const FORMATS = [
  { format: 'pdf', hint: 'pdfHint' },
  { format: 'png', hint: 'pngHint' },
  { format: 'svg', hint: 'svgHint' },
] as const

export function DownloadDialog({ target, location, lang, strings, openLabel, onClose }: Props) {
  const { documentId, title, thumbnailUrl, language } = target
  const dialogRef = useRef<HTMLDialogElement>(null)
  const headingRef = useRef<HTMLHeadingElement>(null)
  const exporterRef = useRef<Exporter | null>(null)
  const fileUrlRef = useRef<string | null>(null)
  const busyRef = useRef(false)

  const [format, setFormat] = useState<ExportFormat>('pdf')
  const [chosenSheet, setChosenSheet] = useState<'all' | number>(1)
  const [sizes, setSizes] = useState<SheetSize[] | null>(null)
  const [phase, setPhase] = useState<Phase>({ name: 'choosing' })

  const knownCount = sizes?.length ?? target.sheetCount
  const sheetCount = knownCount ?? 1
  const hasSheetChoice = format !== 'pdf' && sheetCount > 1
  const sheetsOf = (count: number) => (format === 'pdf' || chosenSheet === 'all' ? 'all' : chosenSheet > count ? 1 : chosenSheet)
  const sheets = sheetsOf(sheetCount)
  const sheetName = (n: number) => strings.sheet.replace('{n}', String(n))

  // In the middle of a file name: lower case, except German nouns
  const sheetLabel = (n: number) => (lang === 'de' ? sheetName(n) : sheetName(n).toLocaleLowerCase(lang))

  function connect(): Exporter {
    exporterRef.current?.dispose()
    const exporter = createExporter(documentId)
    exporterRef.current = exporter
    // A failure is shown when the person asks for a file, not before
    exporter.ready.then(setSizes, () => {})
    return exporter
  }

  function releaseFile() {
    if (fileUrlRef.current) releaseBlobUrl(fileUrlRef.current)
    fileUrlRef.current = null
  }

  useEffect(() => {
    const dialog = dialogRef.current
    if (dialog && !dialog.open) dialog.showModal()
    connect()
    return () => {
      exporterRef.current?.dispose()
      exporterRef.current = null
      releaseFile()
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps -- once per opened template: the provider sets `key`
  }, [])

  // The pressed button is gone in the next state: keep the focus in the dialog and let screen readers read the heading
  useEffect(() => {
    const focused = document.activeElement
    if (!focused || focused === document.body || focused === dialogRef.current) headingRef.current?.focus()
  }, [phase.name])

  async function download(exporter: Exporter) {
    if (busyRef.current) return
    busyRef.current = true
    releaseFile()
    setPhase({ name: 'preparing' })
    const startedAt = Date.now()

    // The catalog may be wrong about the number of sheets, or not know it: only the export page is sure
    let count = sheetCount
    let blob: Blob | null = null
    let failure: unknown = null
    try {
      count = (await exporter.ready).length
      const needsChoice = format !== 'pdf' && sheetCount === 1 && count > 1
      if (needsChoice) {
        if (exporterRef.current !== exporter) return
        busyRef.current = false
        setPhase({ name: 'choosing' })
        return
      }
      blob = await exporter.request(format, sheetsOf(count))
    } catch (error) {
      failure = error
    }
    // Closed, or started again, in the meantime
    if (exporterRef.current !== exporter) return
    busyRef.current = false

    if (!blob) {
      const reason = failure instanceof ExportError ? failure.reason : 'render'
      track({ name: 'catalog_download_failed', location, kind: format, reason })
      setPhase({ name: 'failed' })
      return
    }
    const saved = sheetsOf(count)
    const fileName = downloadFileName({
      title, format, sheets: saved, sheetCount: count, sheetLabel: saved === 'all' ? '' : sheetLabel(saved),
    })
    const url = URL.createObjectURL(blob)
    fileUrlRef.current = url
    saveBlobUrl(url, fileName)
    track({ name: 'catalog_download', location, kind: format, wait_bucket: waitBucket(Date.now() - startedAt) })
    setPhase({ name: 'done', url, fileName })
  }

  const close = () => dialogRef.current?.close()
  // A click on the dialog box itself (not its content) is a click on the backdrop.
  const onDialogClick = (e: MouseEvent<HTMLDialogElement>) => {
    if (e.target === e.currentTarget) close()
  }

  const busy = phase.name === 'preparing'
  const heading = { choosing: strings.button, preparing: strings.button, failed: strings.errorTitle, done: strings.doneTitle }[phase.name]
  const info = [
    sizes && pageSizeLabel(sizes[0].widthMm, sizes[0].heightMm),
    knownCount && strings.sheetCount.replace('{count}', String(knownCount)),
    language && language !== lang && strings.docLanguage.replace('{language}', LANGUAGES.find((l) => l.code === language)?.label ?? language),
  ].filter(Boolean).join(' · ')

  const editorLink = (className: string) => (
    <OpenInEditorCTA
      className={className}
      documentId={documentId}
      label={openLabel}
      onClick={() => track({ name: 'catalog_download_to_editor', location })}
    />
  )

  return (
    <dialog
      ref={dialogRef}
      className="catalog-download"
      aria-labelledby="catalog-download-title"
      onClose={onClose}
      onClick={onDialogClick}
    >
      <div className="catalog-download__body">
        <div className="catalog-download__head">
          {thumbnailUrl && (
            <span className="catalog-download__thumb">
              {/* eslint-disable-next-line @next/next/no-img-element -- arbitrary external thumbnail URL; next/image remotePatterns not configured for the documents CDN */}
              <img src={thumbnailUrl} alt="" />
            </span>
          )}
          <div className="catalog-download__about">
            <h2 id="catalog-download-title" ref={headingRef} tabIndex={-1}>{heading}</h2>
            <p className="catalog-download__name">{title}</p>
            <p className="catalog-download__info">{info}</p>
          </div>
          <button type="button" className="catalog-download__close" aria-label={strings.close} onClick={close}>
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
              <path d="M18 6 6 18M6 6l12 12" />
            </svg>
          </button>
        </div>

        {(phase.name === 'choosing' || busy) && (
          <>
            <div className="catalog-download__formats" role="group" aria-label={strings.formatGroup}>
              {FORMATS.map((f) => (
                <button
                  key={f.format}
                  type="button"
                  className="catalog-download__option"
                  aria-pressed={format === f.format}
                  disabled={busy}
                  onClick={() => setFormat(f.format)}
                >
                  <strong>{f.format.toUpperCase()}</strong>
                  <span>{strings[f.hint]}</span>
                </button>
              ))}
            </div>

            {hasSheetChoice && (
              <div className="catalog-download__sheets" role="group" aria-labelledby="catalog-download-sheets">
                <span id="catalog-download-sheets">{strings.sheetsGroup}</span>
                <div>
                  {(['all', ...Array.from({ length: sheetCount }, (_, i) => i + 1)] as const).map((sheet) => (
                    <button
                      key={sheet}
                      type="button"
                      className="catalog-download__option"
                      aria-pressed={sheets === sheet}
                      disabled={busy}
                      onClick={() => setChosenSheet(sheet)}
                    >
                      {sheet === 'all' ? strings.allSheets : sheetName(sheet)}
                    </button>
                  ))}
                </div>
              </div>
            )}

            <div className="catalog-download__submit">
              <button
                type="button"
                className="catalog-download__button catalog-download__button--warm catalog-download__button--main"
                aria-disabled={busy}
                onClick={() => download(exporterRef.current ?? connect())}
              >
                {busy ? <span className="catalog-download__spinner" aria-hidden="true" /> : <DownloadIcon />}
                <span aria-live="polite">
                  {busy
                    ? strings.preparing
                    : strings.submit.replace('{format}', isZip(format, sheets, sheetCount) ? 'ZIP' : format.toUpperCase())}
                </span>
              </button>
              <p>{strings.free}</p>
            </div>
          </>
        )}

        {phase.name === 'done' && (
          <>
            <div className="catalog-download__file" role="status">
              <span>{phase.fileName}</span>
              <a href={phase.url} download={phase.fileName}>{strings.saveAgain}</a>
            </div>
            <div className="catalog-download__text">
              <h3>{strings.editTitle}</h3>
              <p>{strings.editBody}</p>
            </div>
            <div className="catalog-download__actions">
              {editorLink('catalog-download__button catalog-download__button--warm')}
              <button type="button" className="catalog-download__button" onClick={() => setPhase({ name: 'choosing' })}>
                {strings.otherFormat}
              </button>
            </div>
          </>
        )}

        {phase.name === 'failed' && (
          <>
            <p className="catalog-download__text" role="alert">{strings.errorBody}</p>
            <div className="catalog-download__actions">
              <button type="button" className="catalog-download__button catalog-download__button--warm" onClick={() => download(connect())}>
                {strings.retry}
              </button>
              {editorLink('catalog-download__button')}
            </div>
          </>
        )}
      </div>
    </dialog>
  )
}
