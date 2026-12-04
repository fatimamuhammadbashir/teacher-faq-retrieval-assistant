import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type FormEvent,
} from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import {
  ArrowRight,
  BookOpen,
  CheckCircle2,
  Info,
  LibraryBig,
  Search,
  ShieldCheck,
  Sparkles,
} from 'lucide-react'
import { api, ApiError } from '../api'
import { AnswerPanel } from '../components/AnswerPanel'
import { FallbackPanel } from '../components/FallbackPanel'
import { PageHeader } from '../components/PageHeader'
import { QuestionComposer } from '../components/QuestionComposer'
import { RecentQuestions } from '../components/RecentQuestions'
import { ErrorState, LoadingState } from '../components/States'
import { useMeta } from '../hooks/useApiResources'
import { useRecentQuestions } from '../hooks/useRecentQuestions'
import type { RecentQuestion, SearchResponse } from '../types'
import { formatDate, pluralise, titleCase } from '../utils'

interface LastRequest {
  query: string
  tag: string | null
  topK: number
}

export default function AskPage() {
  const meta = useMeta()
  const reloadMeta = meta.reload
  const { items: recentItems, add: addRecent, clear: clearRecent } =
    useRecentQuestions()
  const [searchParams, setSearchParams] = useSearchParams()

  const [query, setQuery] = useState('')
  const [tag, setTag] = useState('')
  const [topK, setTopK] = useState<number | null>(null)
  const [response, setResponse] = useState<SearchResponse | null>(null)
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [validationError, setValidationError] = useState<string | null>(null)

  const abortRef = useRef<AbortController | null>(null)
  const lastRequest = useRef<LastRequest | null>(null)
  const consumedParams = useRef(false)
  const resultsRef = useRef<HTMLDivElement>(null)

  const maxLength = meta.data?.limits.max_query_length ?? 500
  const maxTopK = meta.data?.limits.top_k_max ?? 5
  const defaultTopK = meta.data?.limits.top_k_default ?? 3
  const effectiveTopK = topK ?? defaultTopK
  const tags = meta.data?.tags ?? []

  const runSearch = useCallback(
    async (question: string, tagOverride: string | null, topKOverride: number) => {
      const trimmed = question.trim()
      if (!trimmed) {
        setValidationError('Enter a question before searching the policy index.')
        setResponse(null)
        setError(null)
        document.getElementById('question-input')?.focus()
        return
      }
      if (trimmed.length > maxLength) {
        setValidationError(
          `Keep the question under ${maxLength} characters so it can be scored safely.`,
        )
        return
      }

      abortRef.current?.abort()
      const controller = new AbortController()
      abortRef.current = controller
      lastRequest.current = { query: trimmed, tag: tagOverride, topK: topKOverride }
      setSubmitting(true)
      setError(null)
      setValidationError(null)

      try {
        const payload = await api.search({
          query: trimmed,
          tag: tagOverride,
          topK: topKOverride,
          signal: controller.signal,
        })
        if (controller.signal.aborted) return
        setResponse(payload)
        addRecent({
          query: trimmed,
          tag: tagOverride,
          top_k: topKOverride,
          resolved: payload.resolved,
          resultLabel: payload.results[0]?.section ?? null,
          askedAt: new Date().toISOString(),
        })
        if (!payload.resolved) reloadMeta()
      } catch (cause) {
        if (controller.signal.aborted) return
        setResponse(null)
        setError(
          cause instanceof ApiError
            ? cause.message
            : 'The local policy service could not complete this search.',
        )
      } finally {
        if (!controller.signal.aborted) setSubmitting(false)
      }
    },
    [addRecent, maxLength, reloadMeta],
  )

  useEffect(() => {
    return () => abortRef.current?.abort()
  }, [])

  useEffect(() => {
    if (!response && !error) return
    const node = resultsRef.current
    if (!node || typeof node.scrollIntoView !== 'function') return
    const reduceMotion =
      typeof window.matchMedia === 'function' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches
    node.scrollIntoView({
      behavior: reduceMotion ? 'auto' : 'smooth',
      block: 'start',
    })
  }, [error, response])

  useEffect(() => {
    if (consumedParams.current) return
    const incomingQuery = searchParams.get('q') ?? ''
    const incomingTag = searchParams.get('tag') ?? ''
    if (!incomingQuery && !incomingTag) return
    consumedParams.current = true
    if (incomingQuery) setQuery(incomingQuery)
    if (incomingTag) setTag(incomingTag)
    if (incomingQuery) {
      void runSearch(incomingQuery, incomingTag || null, defaultTopK)
    }
    setSearchParams({}, { replace: true })
  }, [defaultTopK, runSearch, searchParams, setSearchParams])

  const onSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    void runSearch(query, tag || null, effectiveTopK)
  }

  const onSample = (sampleQuery: string, sampleTag: string | null) => {
    setQuery(sampleQuery)
    setTag(sampleTag ?? '')
    void runSearch(sampleQuery, sampleTag, effectiveTopK)
  }

  const onClear = () => {
    abortRef.current?.abort()
    lastRequest.current = null
    setQuery('')
    setTag('')
    setTopK(null)
    setResponse(null)
    setError(null)
    setValidationError(null)
    setSubmitting(false)
  }

  const onReuse = (item: RecentQuestion) => {
    setQuery(item.query)
    setTag(item.tag ?? '')
    setTopK(item.top_k)
    void runSearch(item.query, item.tag, item.top_k)
  }

  const retry = () => {
    if (lastRequest.current) {
      const request = lastRequest.current
      void runSearch(request.query, request.tag, request.topK)
    }
  }

  const stats = meta.data
  const sampleQuestions = meta.data?.sample_questions

  return (
    <div className="page-stack">
      <PageHeader
        eyebrow="Teacher workspace"
        title="Find the policy. See the source."
        description="Ask a question in plain language. Every answer is a verbatim passage from the approved policy index, with the document, section, owner and review date attached."
        action={
          <Link to="/how-it-works" className="text-link">
            How retrieval works
            <ArrowRight size={15} />
          </Link>
        }
      />

      <section className="summary-strip" aria-label="Policy index summary">
        <div>
          <span>Approved documents</span>
          <strong>{stats?.document_count ?? '—'}</strong>
        </div>
        <div>
          <span>Indexed sections</span>
          <strong>{stats?.section_count ?? '—'}</strong>
        </div>
        <div>
          <span>Policy tags</span>
          <strong>{stats?.tag_count ?? '—'}</strong>
        </div>
        <Link to="/unanswered" className="summary-cell summary-link">
          <span>Unanswered logged</span>
          <strong>{stats?.unresolved_count ?? '—'}</strong>
          <em>Review the queue</em>
        </Link>
      </section>

      <div className="ask-layout">
        <div className="ask-main">
          {meta.error ? (
            <div className="inline-warning" role="status">
              <Info size={17} aria-hidden="true" />
              <div>
                <strong>Policy metadata is unavailable.</strong>
                <span>
                  You can still ask a question, but the tag list and sample
                  prompts may be incomplete.
                </span>
              </div>
              <button
                type="button"
                className="button button-secondary button-small"
                onClick={meta.reload}
              >
                Retry
              </button>
            </div>
          ) : null}

          <QuestionComposer
            value={query}
            onValueChange={setQuery}
            tag={tag}
            onTagChange={setTag}
            topK={effectiveTopK}
            onTopKChange={setTopK}
            tags={tags}
            maxLength={maxLength}
            maxTopK={maxTopK}
            topKDefault={defaultTopK}
            submitting={submitting}
            validationError={validationError}
            onSubmit={onSubmit}
            onClear={onClear}
            onSample={onSample}
            samples={sampleQuestions}
          />

          <div className="results-region" ref={resultsRef}>
            {submitting ? (
              <LoadingState
                label="Scoring every approved policy section…"
                rows={4}
              />
            ) : error ? (
              <ErrorState
                title="Search unavailable"
                message={error}
                onRetry={lastRequest.current ? retry : undefined}
              />
            ) : response ? (
              response.resolved ? (
                <AnswerPanel response={response} weights={meta.data?.weights} />
              ) : (
                <FallbackPanel response={response} />
              )
            ) : (
              <section className="welcome-panel" aria-labelledby="welcome-title">
                <span className="welcome-mark" aria-hidden="true">
                  <Search size={24} />
                </span>
                <div>
                  <span className="eyebrow">Ready when you are</span>
                  <h2 id="welcome-title">
                    Ask about the policies you use every day.
                  </h2>
                  <p>
                    The assistant searches{' '}
                    {stats
                      ? `${pluralise(stats.document_count, 'approved document')} and ${pluralise(stats.section_count, 'indexed section')}`
                      : 'the approved policy index'}{' '}
                    for a matching passage. It never writes a new answer from
                    general knowledge.
                  </p>
                </div>
                <ul className="welcome-steps">
                  <li>
                    <span className="step-number">1</span>
                    <div>
                      <strong>Ask a real question</strong>
                      <span>
                        Use the wording you would use with a colleague. Add a
                        policy area if you want to narrow the search.
                      </span>
                    </div>
                  </li>
                  <li>
                    <span className="step-number">2</span>
                    <div>
                      <strong>Check the quoted passage</strong>
                      <span>
                        The answer is copied from the winning section, with the
                        source file, owner and review date beside it.
                      </span>
                    </div>
                  </li>
                  <li>
                    <span className="step-number">3</span>
                    <div>
                      <strong>Read the policy if it matters</strong>
                      <span>
                        Open the document to read the full section and confirm
                        how it applies in your situation.
                      </span>
                    </div>
                  </li>
                </ul>
                <p className="welcome-note">
                  <ShieldCheck size={15} aria-hidden="true" />
                  If nothing passes the score and keyword thresholds, the
                  assistant refuses, suggests possible starting points, and logs
                  the question — it does not guess.
                </p>
              </section>
            )}
          </div>
        </div>

        <aside className="ask-rail" aria-label="Assistant context">
          <RecentQuestions
            items={recentItems}
            onReuse={onReuse}
            onClear={clearRecent}
          />

          <section className="rail-card" aria-labelledby="glance-title">
            <div className="rail-card-head">
              <div>
                <span className="eyebrow">At a glance</span>
                <h2 id="glance-title">Library</h2>
              </div>
              <LibraryBig size={18} aria-hidden="true" />
            </div>
            <dl className="rail-stats">
              <div>
                <dt>Documents</dt>
                <dd>{stats?.document_count ?? '—'}</dd>
              </div>
              <div>
                <dt>Sections</dt>
                <dd>{stats?.section_count ?? '—'}</dd>
              </div>
              <div>
                <dt>Tags</dt>
                <dd>{stats?.tag_count ?? '—'}</dd>
              </div>
            </dl>
            <p className="rail-meta">
              Latest review{' '}
              <strong>{formatDate(stats?.last_reviewed ?? null)}</strong>
            </p>
            {tags.length ? (
              <div className="rail-tags" aria-label="Popular policy areas">
                {tags.slice(0, 8).map((item) => (
                  <button
                    key={item}
                    type="button"
                    className="tag-button"
                    onClick={() => setTag(item)}
                  >
                    {titleCase(item)}
                  </button>
                ))}
              </div>
            ) : null}
            <Link to="/library" className="text-link rail-link">
              Open the policy library
              <ArrowRight size={14} />
            </Link>
          </section>

          <section className="rail-card rail-safety" aria-labelledby="safety-title">
            <div className="rail-card-head">
              <div>
                <span className="eyebrow">Guardrails</span>
                <h2 id="safety-title">How answers are checked</h2>
              </div>
              <ShieldCheck size={18} aria-hidden="true" />
            </div>
            <div className="threshold-list">
              <div>
                <span className="threshold-icon" aria-hidden="true">
                  <CheckCircle2 size={14} />
                </span>
                <p>
                  A section needs a score of at least{' '}
                  <strong>
                    {Math.round((stats?.thresholds.min_score ?? 0.35) * 100)}%
                  </strong>
                  .
                </p>
              </div>
              <div>
                <span className="threshold-icon" aria-hidden="true">
                  <CheckCircle2 size={14} />
                </span>
                <p>
                  At least{' '}
                  <strong>
                    {Math.round(
                      (stats?.thresholds.min_keyword_score ?? 0.5) * 100,
                    )}
                    %
                  </strong>{' '}
                  of your question terms must match the section.
                </p>
              </div>
              <div>
                <span className="threshold-icon" aria-hidden="true">
                  <BookOpen size={14} />
                </span>
                <p>
                  The excerpt is a slice of the original text — never a
                  paraphrase.
                </p>
              </div>
            </div>
            <Link to="/how-it-works" className="text-link rail-link">
              Read the retrieval guide
              <ArrowRight size={14} />
            </Link>
          </section>

          <div className="rail-note">
            <Sparkles size={15} aria-hidden="true" />
            <p>
              Everything runs on this machine. No API keys, no external calls,
              and unanswered questions are redacted before logging.
            </p>
          </div>
        </aside>
      </div>
    </div>
  )
}
