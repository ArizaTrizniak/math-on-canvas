// @vitest-environment happy-dom

import { act, createElement } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { CatalogSearchForm } from './CatalogSearchForm'
import { getCatalogStrings } from '../i18n'

const labels = getCatalogStrings('ru').search
let container: HTMLDivElement
let root: Root
const onSearch = vi.fn()

beforeEach(() => {
  ;(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true
  container = document.createElement('div')
  document.body.appendChild(container)
  root = createRoot(container)
  onSearch.mockReset()
})
afterEach(() => {
  act(() => root.unmount())
  container.remove()
})

function render(q: string) {
  act(() => root.render(createElement(CatalogSearchForm, { q, labels, onSearch })))
}

function type(value: string) {
  const input = container.querySelector('input')!
  const setValue = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!
  act(() => {
    setValue.call(input, value)
    input.dispatchEvent(new Event('input', { bubbles: true }))
  })
}

function submit() {
  act(() => container.querySelector('form')!.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true })))
}

describe('CatalogSearchForm', () => {
  it('shows the current query and sends the trimmed new one', () => {
    render('круг')
    expect(container.querySelector('input')!.value).toBe('круг')
    type('  треугольники 7 класс ')
    submit()
    expect(onSearch).toHaveBeenCalledWith('треугольники 7 класс')
  })

  it('does not send a query the documents API would reject, and says why', () => {
    render('')
    type('6')
    submit()
    expect(onSearch).not.toHaveBeenCalled()
    expect(container.querySelector('[role="alert"]')!.textContent).toBe(labels.tooShort)
  })

  it('has no input limit of its own: the check counts letters, not UTF-16 units', () => {
    render('')
    expect(container.querySelector('input')!.hasAttribute('maxlength')).toBe(false)
    type('𠮷'.repeat(51))
    submit()
    expect(onSearch).toHaveBeenCalledWith('𠮷'.repeat(51))
  })

  it('says a query over 100 characters is too long', () => {
    render('')
    type('a'.repeat(101))
    submit()
    expect(onSearch).not.toHaveBeenCalled()
    expect(container.querySelector('[role="alert"]')!.textContent).toBe(labels.tooLong)
  })

  it('keeps the same field, and its focus, when the query in the URL changes', () => {
    render('')
    const input = container.querySelector('input')!
    input.focus()
    type('circle')
    submit()
    render('circle')
    expect(container.querySelector('input')).toBe(input)
    expect(document.activeElement).toBe(input)
    render('triangle')
    expect(input.value).toBe('triangle')
  })

  it('clears the search', () => {
    render('круг')
    act(() => container.querySelector<HTMLButtonElement>(`button[aria-label="${labels.clear}"]`)!.click())
    expect(onSearch).toHaveBeenCalledWith(null)
  })

  it('has no clear button without text', () => {
    render('')
    expect(container.querySelector(`button[aria-label="${labels.clear}"]`)).toBeNull()
  })
})
