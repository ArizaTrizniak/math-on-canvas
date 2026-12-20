// @vitest-environment happy-dom

import { act, createElement } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'

const track = vi.hoisted(() => vi.fn())
vi.mock('@/common/analytics/track', () => ({ track }))

import { SearchResultsBeacon } from './SearchResultsBeacon'

let container: HTMLDivElement
let root: Root

beforeEach(() => {
  ;(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true
  container = document.createElement('div')
  root = createRoot(container)
  track.mockReset()
})
afterEach(() => act(() => root.unmount()))

describe('SearchResultsBeacon', () => {
  it('sends only the size of the result, once per search', () => {
    act(() => root.render(createElement(SearchResultsBeacon, { searchKey: 'q=circle', total: 4 })))
    act(() => root.render(createElement(SearchResultsBeacon, { searchKey: 'q=circle', total: 4 })))
    expect(track).toHaveBeenCalledTimes(1)
    expect(track).toHaveBeenCalledWith({ name: 'catalog_search', results_bucket: '1-5' })

    act(() => root.render(createElement(SearchResultsBeacon, { searchKey: 'q=triangle', total: 0 })))
    expect(track).toHaveBeenLastCalledWith({ name: 'catalog_search', results_bucket: '0' })
  })
})
