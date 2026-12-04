import { useState } from 'react'
import { Link } from 'react-router-dom'
import {
  ArrowUpRight,
  Inbox,
  MessageSquarePlus,
  RefreshCw,
  ShieldCheck,
  TriangleAlert,
} from 'lucide-react'
import { PageHeader } from '../components/PageHeader'
import { Pill } from '../components/Pill'
import { EmptyState, ErrorState, LoadingState } from '../components/States'
import { useUnresolved } from '../hooks/useApiResources'
import type { UnresolvedRecord } from '../types'
import {
  formatScore,
  formatTimestamp,
  reasonLabel,
  reasonTone,
  titleCase,
} from '../utils'

function askLink(record: UnresolvedRecord) {
  const params = new URLSearchParams({ q: record.query })
  if (record.tag_filter) params.set('tag', record.tag_filter)
  return `/?${params.toString()}`
}

export default function UnansweredPage() {
  const [limit, setLimit] = useState(20)
  const { data, loading, error, reload } = useUnresolved(limit)
  const records = data?.records ?? []

  const closeCalls = records.filter(
    (record) =>
      record.reason === 'below_threshold' ||
      record.reason === 'weak_keyword_match',
  ).length
  const noMatch = records.filter(
    (record) => record.reason === 'no_match' || record.reason === 'no_tokens',
  ).length

  return (
    <div className="page-stack">
      <PageHeader
        eyebrow="Review queue"
        title="Unanswered questions"
        description="Questions that did not pass the retrieval thresholds are appended to a local JSONL log. Review the gaps, open a question in the assistant, or use the list to improve the policy index."
        action={
          <button
            type="button"
            className="button button-secondary"
            onClick={reload}
            disabled={loading}
          >
            <RefreshCw size={15} className={loading ? 'spin' : undefined} />
            Refresh
          </button>
        }
      />

      <section className="summary-strip" aria-label="Unresolved log summary">
        <div>
          <span>Records shown</span>
          <strong>{data?.count ?? '—'}</strong>
        </div>
        <div>
          <span>Close but refused</span>
          <strong>{closeCalls}</strong>
        </div>
        <div>
          <span>No candidate match</span>
          <strong>{noMatch}</strong>
        </div>
        <div className="summary-note">
          <span>Log behaviour</span>
          <strong>Append-only</strong>
        </div>
      </section>

      <div className="log-toolbar">
        <div>
          <span className="eyebrow">Local JSONL log</span>
          <h2>Recent questions</h2>
        </div>
        <div className="log-toolbar-controls">
          <label htmlFor="log-limit">Show</label>
          <select
            id="log-limit"
            value={limit}
            onChange={(event) => setLimit(Number(event.target.value))}
          >
            {[10, 20, 50, 100].map((value) => (
              <option key={value} value={value}>
                {value} records
              </option>
            ))}
          </select>
        </div>
      </div>

      <div className="log-note">
        <ShieldCheck size={16} aria-hidden="true" />
        <p>
          Email addresses and phone-like numbers are redacted before logging.
          Free-text names can still appear, so review the log before sharing it.
          The log is append-only and has no delete control in this interface.
        </p>
      </div>

      {loading ? (
        <LoadingState label="Reading the unresolved log…" rows={5} />
      ) : error ? (
        <ErrorState
          title="Log unavailable"
          message={error}
          onRetry={reload}
        />
      ) : records.length ? (
        <div className="log-list" aria-live="polite">
          <div className="log-list-head" aria-hidden="true">
            <span>When</span>
            <span>Question</span>
            <span>Reason</span>
            <span>Best candidate</span>
            <span>Score</span>
            <span />
          </div>
          {records
            .slice()
            .reverse()
            .map((record, index) => (
              <article
                className="log-row"
                key={`${record.timestamp_utc}-${index}-${record.query}`}
              >
                <div className="log-when">
                  <span className="log-mobile-label">When</span>
                  <time dateTime={record.timestamp_utc}>
                    {formatTimestamp(record.timestamp_utc)}
                  </time>
                </div>
                <div className="log-question">
                  <span className="log-mobile-label">Question</span>
                  <strong>{record.query}</strong>
                  {record.tag_filter ? (
                    <Pill tone="neutral">{titleCase(record.tag_filter)}</Pill>
                  ) : null}
                </div>
                <div className="log-reason">
                  <span className="log-mobile-label">Reason</span>
                  <Pill tone={reasonTone(record.reason)}>
                    <TriangleAlert size={12} aria-hidden="true" />
                    {reasonLabel(record.reason)}
                  </Pill>
                </div>
                <div className="log-candidate">
                  <span className="log-mobile-label">Best candidate</span>
                  {record.best_doc_id ? (
                    <Link to={`/library/${record.best_doc_id}`}>
                      {record.best_doc_id}
                      <ArrowUpRight size={13} />
                    </Link>
                  ) : (
                    <span className="muted">None</span>
                  )}
                </div>
                <div className="log-score">
                  <span className="log-mobile-label">Score</span>
                  <strong>{formatScore(record.best_score)}</strong>
                </div>
                <Link
                  to={askLink(record)}
                  className="log-action"
                  aria-label={`Open "${record.query}" in the assistant`}
                >
                  Try again
                  <ArrowUpRight size={14} />
                </Link>
              </article>
            ))}
        </div>
      ) : (
        <EmptyState
          icon={<Inbox size={22} />}
          title="No unresolved questions logged"
          message="Every search so far either found an approved source or the log is empty. Questions appear here when the assistant refuses to guess."
          action={
            <Link to="/" className="button button-primary">
              <MessageSquarePlus size={16} />
              Ask a question
            </Link>
          }
        />
      )}
    </div>
  )
}
