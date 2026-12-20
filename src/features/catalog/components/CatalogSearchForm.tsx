'use client'

import { useState, type FormEvent } from 'react'
import type { CatalogStrings } from '../i18n'
import { checkSearchQuery } from '../searchQuery'

interface Props {
  /** The query in the URL. Remount the form with `key={q}` so a new URL resets the field. */
  q: string
  labels: CatalogStrings['search']
  /** A checked query, or null to remove the search. */
  onSearch: (q: string | null) => void
}

export function CatalogSearchForm({ q, labels, onSearch }: Props) {
  const [text, setText] = useState(q)
  const [error, setError] = useState<string | null>(null)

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
          maxLength={100}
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
