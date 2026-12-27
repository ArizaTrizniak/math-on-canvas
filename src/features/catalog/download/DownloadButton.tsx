'use client'

import type { DownloadLocation } from '@/common/analytics/events'
import { DownloadIcon } from './DownloadIcon'
import { useDownload, type DownloadTarget } from './DownloadProvider'

interface Props {
  target: DownloadTarget
  location: DownloadLocation
  label: string
  className: string
  /** Full name for screen readers where the visible label is not enough. */
  ariaLabel?: string
  /** Square button without text; the label is shown as a tooltip. */
  iconOnly?: boolean
}

export function DownloadButton({ target, location, label, className, ariaLabel, iconOnly = false }: Props) {
  const open = useDownload()
  return (
    <button
      type="button"
      className={className}
      aria-label={ariaLabel}
      aria-haspopup="dialog"
      title={iconOnly ? label : undefined}
      onClick={() => open(target, location)}
    >
      <DownloadIcon size={iconOnly ? 20 : 18} />
      {!iconOnly && <span className="catalog-download-button__label">{label}</span>}
    </button>
  )
}
