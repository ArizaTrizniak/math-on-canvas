'use client'

import { useEffect } from 'react'
import { recordView } from '../viewBeacon'

export function ViewBeacon({ documentId }: { documentId: string }) {
  useEffect(() => { recordView(documentId) }, [documentId])
  return null
}
