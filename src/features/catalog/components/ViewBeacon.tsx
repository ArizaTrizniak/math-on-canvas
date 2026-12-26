'use client'

import { useEffect } from 'react'
import { recordView } from '../viewBeacon'

export function ViewBeacon({ documentId }: { documentId: string }) {
  useEffect(() => { void recordView(documentId) }, [documentId])
  return null
}
