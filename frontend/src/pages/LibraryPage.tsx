import { useEffect, useMemo, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import {
  ArrowRight,
  ArrowUpRight,
  CalendarDays,
  FilterX,
  LibraryBig,
  Search,
  UserRound,
} from 'lucide-react'
import { PageHeader } from '../components/PageHeader'
import { Pill } from '../components/Pill'
import { EmptyState, ErrorState, LoadingState } from '../components/States'
import { useDocuments } from '../hooks/useApiResources'
import { formatDate, pluralise, titleCase } from '../utils'

export default function LibraryPage() {
  const { data, loading, error, reload } = useDocuments()
  const [searchParams, setSearchParams] = useSearchParams()
  const [query, setQuery] = useState('')
  const [tag, setTag] = useState(searchParams.get('tag') ?? '')
  const [owner, setOwner] = useState('')

  useEffect(() => {
    setTag(searchParams.get('tag') ?? '')
  }, [searchParams])

  const updateTag = (value: string) => {
    setTag(value)
    const next = new URLSearchParams(searchParams)
    if (value) next.set('tag', value)
    else next.delete('tag')
    setSearchParams(next, { replace: true })
  }

  const owners = useMemo(() => {
    const values = new Set((data?.documents ?? []).map((doc) => doc.owner))
    return [...values].sort((a, b) => a.localeCompare(b))
  }, [data])

  const filtered = useMemo(() => {
    const needle = query.trim().toLowerCase()
    return (data?.documents ?? []).filter((document) => {
      const haystack = [
        document.title,
        document.doc_id,
        document.owner,
        document.source_file,
        ...document.tags,
      ]
        .join(' ')
        .toLowerCase()
      const matchesQuery = !needle || haystack.includes(needle)
      const matchesTag = !tag || document.tags.includes(tag)
      const matchesOwner = !owner || document.owner === owner
      return matchesQuery && matchesTag && matchesOwner
    })
  }, [data, owner, query, tag])

  const hasFilters = Boolean(query || tag || owner)

  const clearFilters = () => {
    setQuery('')
    updateTag('')
    setOwner('')
  }

  return (
    <div className="page-stack">
      <PageHeader
        eyebrow="Approved index"
        title="Policy library"
        description="Browse every approved document in the index. Open a policy to read its sections, check the owner and review date, or jump back to the assistant with a policy area selected."
        action={
          <Link to="/" className="button button-primary">
            Ask the assistant
            <ArrowRight size={16} />
          </Link>
        }
      />

      <section className="library-toolbar" aria-label="Filter the policy library">
        <div className="field toolbar-search">
          <label htmlFor="library-search">Search documents</label>
          <div className="input-with-icon">
            <Search size={16} aria-hidden="true" />
            <input
              id="library-search"
              type="search"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder="Title, owner, tag or document ID"
            />
          </div>
        </div>
        <div className="field">
          <label htmlFor="library-tag">Policy area</label>
          <select
            id="library-tag"
            value={tag}
            onChange={(event) => updateTag(event.target.value)}
          >
            <option value="">All policy areas</option>
            {(data?.tags ?? []).map((item) => (
              <option key={item} value={item}>
                {titleCase(item)}
              </option>
            ))}
          </select>
        </div>
        <div className="field">
          <label htmlFor="library-owner">Owner</label>
          <select
            id="library-owner"
            value={owner}
            onChange={(event) => setOwner(event.target.value)}
          >
            <option value="">All owners</option>
            {owners.map((item) => (
              <option key={item} value={item}>
                {item}
              </option>
            ))}
          </select>
        </div>
        <button
          type="button"
          className="button button-secondary toolbar-clear"
          onClick={clearFilters}
          disabled={!hasFilters}
        >
          <FilterX size={15} />
          Clear filters
        </button>
      </section>

      <div className="library-summary">
        <span>
          {data
            ? `${pluralise(filtered.length, 'document')} shown of ${data.count}`
            : 'Loading the approved index'}
        </span>
        {tag ? <Pill tone="accent">{titleCase(tag)}</Pill> : null}
        {owner ? <Pill tone="neutral">{owner}</Pill> : null}
      </div>

      {loading ? (
        <LoadingState label="Loading approved documents…" rows={5} />
      ) : error ? (
        <ErrorState
          title="Library unavailable"
          message={error}
          onRetry={reload}
        />
      ) : filtered.length ? (
        <div className="document-grid">
          {filtered.map((document) => (
            <article className="document-card" key={document.doc_id}>
              <div className="document-card-top">
                <span className="doc-code">{document.doc_id}</span>
                <Pill tone="neutral">
                  {pluralise(document.section_count, 'section')}
                </Pill>
              </div>
              <div className="document-card-copy">
                <h2>
                  <Link to={`/library/${document.doc_id}`}>
                    {document.title}
                  </Link>
                </h2>
                <div className="document-meta">
                  <span>
                    <UserRound size={14} aria-hidden="true" />
                    {document.owner}
                  </span>
                  <span>
                    <CalendarDays size={14} aria-hidden="true" />
                    Reviewed {formatDate(document.reviewed)}
                  </span>
                </div>
              </div>
              <div className="document-tags">
                {document.tags.map((item) => (
                  <button
                    key={item}
                    type="button"
                    className="tag-button"
                    onClick={() => updateTag(item)}
                  >
                    {titleCase(item)}
                  </button>
                ))}
              </div>
              <div className="document-card-foot">
                <span className="mono document-file">{document.source_file}</span>
                <Link
                  to={`/library/${document.doc_id}`}
                  className="text-link"
                  aria-label={`Open ${document.title}`}
                >
                  Open policy
                  <ArrowUpRight size={14} />
                </Link>
              </div>
            </article>
          ))}
        </div>
      ) : (
        <EmptyState
          icon={<LibraryBig size={22} />}
          title={hasFilters ? 'No policies match those filters' : 'No policies available'}
          message={
            hasFilters
              ? 'Try a broader search term, a different policy area, or clear the filters to see the whole index.'
              : 'The approved index has not been loaded. Check that the local policy service is running.'
          }
          action={
            hasFilters ? (
              <button
                type="button"
                className="button button-secondary"
                onClick={clearFilters}
              >
                <FilterX size={15} />
                Clear filters
              </button>
            ) : undefined
          }
        />
      )}
    </div>
  )
}
