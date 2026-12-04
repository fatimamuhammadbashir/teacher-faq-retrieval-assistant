import { useEffect } from 'react'
import { Link, useLocation, useParams } from 'react-router-dom'
import {
  ArrowLeft,
  BookOpen,
  CalendarDays,
  ChevronDown,
  Copy,
  FileText,
  Hash,
  MessageSquarePlus,
  UserRound,
} from 'lucide-react'
import { useDocument } from '../hooks/useApiResources'
import { copyText, formatDate, pluralise, shortFile, titleCase } from '../utils'
import { PageHeader } from '../components/PageHeader'
import { Pill } from '../components/Pill'
import { EmptyState, ErrorState, LoadingState } from '../components/States'
import { useToast } from '../components/ToastProvider'

export default function DocumentPage() {
  const { docId = '' } = useParams()
  const location = useLocation()
  const { data, loading, error, reload } = useDocument(docId)
  const { pushToast } = useToast()

  useEffect(() => {
    if (!data || !location.hash) return
    const target = document.getElementById(location.hash.slice(1))
    if (target && typeof target.scrollIntoView === 'function') {
      target.scrollIntoView({ block: 'start' })
    }
  }, [data, location.hash])

  if (loading) {
    return (
      <div className="page-stack">
        <LoadingState label="Opening the approved policy…" rows={6} />
      </div>
    )
  }

  if (error) {
    const notFound = error.toLowerCase().includes('unknown document')
    return (
      <div className="page-stack">
        {notFound ? (
          <EmptyState
            icon={<FileText size={22} />}
            title="Policy not found"
            message={`No approved document with the ID "${docId}" exists in the index.`}
            action={
              <Link to="/library" className="button button-primary">
                <ArrowLeft size={15} />
                Back to the library
              </Link>
            }
          />
        ) : (
          <ErrorState
            title="Policy unavailable"
            message={error}
            onRetry={reload}
          />
        )}
      </div>
    )
  }

  if (!data) return null

  const citation = `${data.title} (${data.doc_id}), ${data.source_file}`
  const askLink = data.tags.length
    ? `/?tag=${encodeURIComponent(data.tags[0])}`
    : '/'

  const copyCitation = async () => {
    const copied = await copyText(citation)
    if (copied) {
      pushToast('success', 'Citation copied', citation)
    } else {
      pushToast('error', 'Could not copy', 'Your browser blocked clipboard access.')
    }
  }

  return (
    <div className="page-stack">
      <Link to="/library" className="back-link">
        <ArrowLeft size={15} />
        Back to the policy library
      </Link>

      <PageHeader
        eyebrow={`${data.doc_id} · Approved document`}
        title={data.title}
        description={
          <span className="document-header-meta">
            <span>
              <UserRound size={14} aria-hidden="true" />
              {data.owner}
            </span>
            <span>
              <CalendarDays size={14} aria-hidden="true" />
              Reviewed {formatDate(data.reviewed)}
            </span>
            <span>
              <BookOpen size={14} aria-hidden="true" />
              {pluralise(data.sections.length, 'section')}
            </span>
          </span>
        }
        action={
          <div className="header-action-row">
            <button
              type="button"
              className="button button-secondary"
              onClick={copyCitation}
            >
              <Copy size={15} />
              Copy citation
            </button>
            <Link to={askLink} className="button button-primary">
              <MessageSquarePlus size={16} />
              Ask about this policy
            </Link>
          </div>
        }
      />

      <div className="document-tags document-tags-header">
        {data.tags.map((tag) => (
          <Link
            key={tag}
            to={`/library?tag=${encodeURIComponent(tag)}`}
            className="tag-button"
          >
            {titleCase(tag)}
          </Link>
        ))}
      </div>

      <div className="document-layout">
        <nav className="doc-toc" aria-label="Document sections">
          <span className="eyebrow">On this page</span>
          <ol>
            {data.sections.map((section, index) => (
              <li key={section.section_id}>
                <a href={`#${section.section_id}`}>
                  <span>{String(index + 1).padStart(2, '0')}</span>
                  {section.heading}
                </a>
              </li>
            ))}
          </ol>
          <div className="doc-source">
            <FileText size={15} aria-hidden="true" />
            <div>
              <span>Source file</span>
              <strong className="mono">{shortFile(data.source_file)}</strong>
            </div>
          </div>
        </nav>

        <div className="doc-sections">
          {data.sections.map((section, index) => (
            <article
              className="doc-section"
              id={section.section_id}
              key={section.section_id}
            >
              <div className="doc-section-head">
                <span className="section-number" aria-hidden="true">
                  {String(index + 1).padStart(2, '0')}
                </span>
                <div>
                  <span className="eyebrow">{section.section_id}</span>
                  <h2>{section.heading}</h2>
                </div>
              </div>
              <p className="doc-section-text">{section.text}</p>
              {section.keywords.length ? (
                <details className="section-keywords">
                  <summary>
                    <Hash size={13} aria-hidden="true" />
                    <span>Indexed terms used for matching</span>
                    <ChevronDown
                      size={14}
                      className="details-chevron"
                      aria-hidden="true"
                    />
                  </summary>
                  <div className="term-list">
                    {section.keywords.map((keyword) => (
                      <span key={keyword} className="term">
                        {keyword}
                      </span>
                    ))}
                  </div>
                </details>
              ) : null}
            </article>
          ))}

          <div className="document-note">
            <Pill tone="info">Sample document</Pill>
            <p>
              This is synthetic policy content written for the capstone project.
              It is not a real school policy and must not be used as legal,
              safeguarding or HR guidance.
            </p>
          </div>
        </div>
      </div>
    </div>
  )
}
