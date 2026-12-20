'use client'

import { useEffect } from 'react'
import { track } from '@/common/analytics/track'
import { resultsBucket } from '../searchQuery'

interface Props {
  /** Changes with each new search; never sent, the query text stays out of GA4. */
  searchKey: string
  total: number
}

export function SearchResultsBeacon({ searchKey, total }: Props) {
  const bucket = resultsBucket(total)
  useEffect(() => {
    track({ name: 'catalog_search', results_bucket: bucket })
  }, [searchKey, bucket])
  return null
}
