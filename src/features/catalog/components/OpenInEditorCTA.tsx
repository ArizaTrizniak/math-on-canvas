interface Props {
  documentId: string
  label: string
  className?: string
  /** Only from client components. */
  onClick?: () => void
}

export function OpenInEditorCTA({ documentId, label, className = 'catalog-cta', onClick }: Props) {
  return (
    <a href={`/editor?doc=${encodeURIComponent(documentId)}`} className={className} onClick={onClick}>
      {label}
    </a>
  )
}
