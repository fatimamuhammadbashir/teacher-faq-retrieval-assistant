import { Link } from 'react-router-dom'
import {
  ArrowUpRight,
  CheckCircle2,
  ChevronDown,
  Copy,
  FileText,
  Quote,
  ShieldCheck,
} from 'lucide-react'
import type { Meta, SearchResponse } from '../types'
import { copyText, formatDate, formatScore, shortFile } from '../utils'
import { Pill } from './Pill'
import { ScoreMeter } from './ScoreMeter'
import { useToast } from './ToastProvider'

const componentLabels = [
  ['keyword', 'Keyword match', 'Share of your question terms found in the section'],
  ['tag', 'Policy tag', 'Whether a curated policy tag matched your question'],
  ['title', 'Title & heading', 'Title and section-heading relevance'],
  ['fuzzy', 'Typo correction', 'Conservative correction of an obvious misspelling'],
] as const

export function AnswerPanel({
  response,
  weights,
}: {
  response: SearchResponse
  weights?: Meta['weights']
}) {
  const answer = response.results[0]
  const others = response.results.slice(1)
  const { pushToast } = useToast()
  if (!answer) return null

  const copyCitation = async () => {
    const copied = await copyText(answer.citation)
    if (copied) {
      pushToast('success', 'Citation copied', answer.citation)
    } else {
      pushToast('error', 'Could not copy', 'Your browser blocked clipboard access.')
    }
  }

  const corrections = Object.entries(response.corrections)

  return (
    <section className="answer-panel" aria-live="polite">
      <div className="answer-head">
        <div>
          <span className="eyebrow">Approved source found</span>
          <h2>{answer.section}</h2>
          <p className="answer-source-line">
            {answer.title} <span aria-hidden="true">·</span> {answer.doc_id}
          </p>
        </div>
        <div className="answer-head-side">
          <Pill tone="success">
            <CheckCircle2 size={13} aria-hidden="true" />
            Approved answer
          </Pill>
          <ScoreMeter value={answer.score} compact />
        </div>
      </div>

      {corrections.length ? (
        <div className="correction-note">
          <ShieldCheck size={15} aria-hidden="true" />
          <span>
            Interpreted{' '}
            {corrections.map(([original, corrected], index) => (
              <span key={original}>
                {index > 0 ? ', ' : ''}
                <strong>{original}</strong> as <strong>{corrected}</strong>
              </span>
            ))}
            .
          </span>
        </div>
      ) : null}

      <div className="answer-excerpt">
        <Quote size={22} className="quote-mark" aria-hidden="true" />
        <blockquote>{answer.excerpt}</blockquote>
      </div>
      <p className="verbatim-note">
        <FileText size={13} aria-hidden="true" />
        Quoted verbatim from the approved document — never paraphrased.
      </p>

      <dl className="answer-meta">
        <div>
          <dt>Owner</dt>
          <dd>{answer.owner}</dd>
        </div>
        <div>
          <dt>Reviewed</dt>
          <dd>{formatDate(answer.reviewed)}</dd>
        </div>
        <div>
          <dt>Source file</dt>
          <dd className="mono">{shortFile(answer.source_file)}</dd>
        </div>
        <div>
          <dt>Matched terms</dt>
          <dd className="term-list">
            {answer.matched_terms.length ? (
              answer.matched_terms.map((term) => (
                <span key={term} className="term">
                  {term}
                </span>
              ))
            ) : (
              <span className="muted">None recorded</span>
            )}
          </dd>
        </div>
      </dl>

      <div className="answer-actions">
        <button type="button" className="button button-primary" onClick={copyCitation}>
          <Copy size={15} />
          Copy citation
        </button>
        <Link
          className="button button-secondary"
          to={`/library/${answer.doc_id}#${answer.section_id}`}
        >
          Read the policy
          <ArrowUpRight size={15} />
        </Link>
      </div>

      <details className="score-details">
        <summary>
          <span>Why this answer?</span>
          <span className="summary-hint">
            Score breakdown · {formatScore(answer.score)}
            <ChevronDown
              size={15}
              className="details-chevron"
              aria-hidden="true"
            />
          </span>
        </summary>
        <div className="score-details-body">
          <div className="score-rows">
            {componentLabels.map(([key, label, hint]) => {
              const value = answer.score_breakdown[key]
              const weight = weights?.[key]
              return (
                <div className="score-row" key={key}>
                  <div className="score-row-label">
                    <span>{label}</span>
                    <em>{hint}</em>
                  </div>
                  <div className="score-row-bar" aria-hidden="true">
                    <span style={{ width: `${Math.max(2, value * 100)}%` }} />
                  </div>
                  <strong>{formatScore(value)}</strong>
                  {weight !== undefined ? (
                    <span className="score-weight">
                      {Math.round(weight * 100)}% weight
                    </span>
                  ) : null}
                </div>
              )
            })}
          </div>
          <p className="score-footnote">
            The engine combines these signals into a single score. An answer is
            only shown when both the score and keyword-match thresholds pass.
          </p>
        </div>
      </details>

      {others.length ? (
        <div className="other-sources">
          <div className="other-sources-head">
            <h3>Other possible sources</h3>
            <span>Ranked, but not the best answer</span>
          </div>
          <div className="other-source-list">
            {others.map((result, index) => (
              <Link
                key={result.section_id}
                to={`/library/${result.doc_id}#${result.section_id}`}
                className="other-source"
              >
                <span className="other-rank">{index + 2}</span>
                <span className="other-copy">
                  <strong>{result.section}</strong>
                  <em>
                    {result.title} ({result.doc_id})
                  </em>
                </span>
                <span className="other-score">{formatScore(result.score)}</span>
                <ArrowUpRight size={15} aria-hidden="true" />
              </Link>
            ))}
          </div>
        </div>
      ) : null}
    </section>
  )
}
