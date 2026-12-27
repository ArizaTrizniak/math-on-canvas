/** Only the button is hidden here. The content of paid templates must be closed by the server. */
export function isDownloadable(doc: { access?: string | null }): boolean {
  return !doc.access || doc.access === 'free'
}
