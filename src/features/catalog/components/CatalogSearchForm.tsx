'use client'

import { useState, type FormEvent } from 'react'
import type { CatalogStrings } from '../i18n'
import { checkSearchQuery } from '../searchQuery'

interface Props {
  /** The query in the URL; the field follows it when it changes. */
  q: string
  labels: CatalogStrings['search']
  /** A checked query, or null to remove the search. */
  onSearch: (q: string | null) => void
}

export function CatalogSearchForm({ q, labels, onSearch }: Props) {
  const [text, setText] = useState(q)
  const [error, setError] = useState<string | null>(null)
  // Follow the URL without remounting, so the focused field keeps its focus after a search.
  const [shownQ, setShownQ] = useState(q)
  if (q !== shownQ) {
    setShownQ(q)
    setText(q)
    setError(null)
  }

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!text.trim()) {
      onSearch(null)
      return
    }
    const checked = checkSearchQuery(text)
    if ('error' in checked) {
      setError(labels[checked.error])
      return
    }
    setError(null)
    onSearch(checked.q)
  }

  function clear() {
    setText('')
    setError(null)
    onSearch(null)
  }

  return (
    <form role="search" className="catalog-filters__search" onSubmit={submit}>
      <label className="catalog-filters__sr-only" htmlFor="cf-search">{labels.label}</label>
      <div className="catalog-filters__search-field">
        <input
          id="cf-search"
          type="search"
          name="q"
          className="catalog-filters__search-input"
          value={text}
          placeholder={labels.placeholder}
          aria-invalid={error ? true : undefined}
          aria-describedby={error ? 'cf-search-error' : undefined}
          onChange={(e) => {
            setText(e.target.value)
            setError(null)
          }}
        />
        {text && (
          <button type="button" className="catalog-filters__search-clear" aria-label={labels.clear} onClick={clear}>
            <span aria-hidden="true">×</span>
          </button>
        )}
        <button type="submit" className="catalog-filters__search-submit">{labels.submit}</button>
      </div>
      {error && (
        <p id="cf-search-error" role="alert" className="catalog-filters__search-error">{error}</p>
      )}
    </form>
  )
}
