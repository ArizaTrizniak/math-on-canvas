interface Props {
  documentId: string
  label: string
  className?: string
}

export function OpenInEditorCTA({ documentId, label, className = 'catalog-cta' }: Props) {
  return (
    <a href={`/editor?doc=${encodeURIComponent(documentId)}`} className={className}>
      {label}
    </a>
  )
}
