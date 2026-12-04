import { Link } from 'react-router-dom'
import {
  AlertTriangle,
  ArrowUpRight,
  ClipboardList,
  FileQuestion,
  Lightbulb,
} from 'lucide-react'
import type { SearchResponse } from '../types'
import { formatScore } from '../utils'
import { Pill } from './Pill'

export function FallbackPanel({ response }: { response: SearchResponse }) {
  const corrections = Object.entries(response.corrections)
  const logged = Boolean(
    response.fallback_message?.toLowerCase().includes('logged'),
  )

  return (
    <section className="fallback-panel" aria-live="polite">
      <div className="fallback-head">
        <span className="fallback-icon" aria-hidden="true">
          <AlertTriangle size={22} />
        </span>
        <div>
          <span className="eyebrow">No approved source</span>
          <h2>No approved answer found</h2>
        </div>
        <Pill tone="warning">Refused, not guessed</Pill>
      </div>

      <p className="fallback-message">
        {response.fallback_message ??
          'I could not find an approved document that answers this question.'}
      </p>

      {corrections.length ? (
        <p className="correction-note">
          Interpreted{' '}
          {corrections.map(([original, corrected], index) => (
            <span key={original}>
              {index > 0 ? ', ' : ''}
              <strong>{original}</strong> as <strong>{corrected}</strong>
            </span>
          ))}
          .
        </p>
      ) : null}

      {logged ? (
        <div className="logged-note">
          <ClipboardList size={16} aria-hidden="true" />
          <span>
            The question was added to the unresolved log so the policy index can
            be improved. Email addresses and phone-like numbers are redacted
            before logging.
          </span>
        </div>
      ) : null}

      <div className="suggestions">
        <div className="suggestions-head">
          <div>
            <span className="eyebrow">Closest documents</span>
            <h3>Possible starting points</h3>
          </div>
          <Pill tone="neutral">
            <FileQuestion size={13} aria-hidden="true" />
            Not answers
          </Pill>
        </div>
        <p className="suggestions-intro">
          These policies scored closest to your question, but none passed the
          safety thresholds. Open one to read the approved text directly.
        </p>

        {response.suggestions.length ? (
          <div className="suggestion-list">
            {response.suggestions.map((suggestion) => (
              <Link
                key={`${suggestion.doc_id}-${suggestion.section}`}
                to={`/library/${suggestion.doc_id}`}
                className="suggestion"
              >
                <span className="suggestion-icon" aria-hidden="true">
                  <Lightbulb size={16} />
                </span>
                <span className="suggestion-copy">
                  <strong>{suggestion.title}</strong>
                  <em>
                    {suggestion.doc_id} · {suggestion.section}
                  </em>
                </span>
                <span className="suggestion-score">
                  {formatScore(suggestion.score)}
                </span>
                <ArrowUpRight size={15} aria-hidden="true" />
              </Link>
            ))}
          </div>
        ) : (
          <p className="muted">
            No candidate document was close enough to suggest.
          </p>
        )}
      </div>
    </section>
  )
}
