import { useRef, type FormEvent, type KeyboardEvent } from 'react'
import {
  AlertCircle,
  Eraser,
  LoaderCircle,
  Search,
  ShieldCheck,
  Sparkles,
} from 'lucide-react'
import type { SampleQuestions } from '../types'
import { titleCase } from '../utils'

interface QuestionComposerProps {
  value: string
  onValueChange: (value: string) => void
  tag: string
  onTagChange: (value: string) => void
  topK: number
  onTopKChange: (value: number) => void
  tags: string[]
  maxLength: number
  maxTopK: number
  topKDefault: number
  submitting: boolean
  validationError: string | null
  onSubmit: (event: FormEvent<HTMLFormElement>) => void
  onClear: () => void
  onSample: (query: string, tag: string | null) => void
  samples?: SampleQuestions
}

export function QuestionComposer({
  value,
  onValueChange,
  tag,
  onTagChange,
  topK,
  onTopKChange,
  tags,
  maxLength,
  maxTopK,
  topKDefault,
  submitting,
  validationError,
  onSubmit,
  onClear,
  onSample,
  samples,
}: QuestionComposerProps) {
  const textareaRef = useRef<HTMLTextAreaElement>(null)

  const onKeyDown = (event: KeyboardEvent<HTMLTextAreaElement>) => {
    if ((event.ctrlKey || event.metaKey) && event.key === 'Enter') {
      event.preventDefault()
      event.currentTarget.form?.requestSubmit()
    }
  }

  const sampleItems = samples
    ? [
        ...samples.answerable.slice(0, 2).map((query) => ({
          query,
          tag: null as string | null,
          kind: 'Answerable',
        })),
        ...samples.tag_filtered.slice(0, 1).map((sample) => ({
          query: sample.query,
          tag: sample.tag,
          kind: 'Tag-filtered',
        })),
        ...samples.unanswerable.slice(0, 1).map((query) => ({
          query,
          tag: null as string | null,
          kind: 'No approved source',
        })),
      ]
    : []

  return (
    <section className="composer-card" aria-labelledby="composer-title">
      <div className="composer-head">
        <div>
          <span className="eyebrow">Ask the policy index</span>
          <h2 id="composer-title">What do you need to check?</h2>
        </div>
        <span className="composer-badge">
          <ShieldCheck size={14} aria-hidden="true" />
          Approved sources only
        </span>
      </div>

      <form className="question-form" onSubmit={onSubmit}>
        <div className="field">
          <div className="field-label-row">
            <label htmlFor="question-input">Your question</label>
            <span
              className={`char-count ${value.length > maxLength * 0.9 ? 'char-count-warn' : ''}`}
            >
              {value.length}/{maxLength}
            </span>
          </div>
          <textarea
            id="question-input"
            ref={textareaRef}
            value={value}
            onChange={(event) => onValueChange(event.target.value)}
            onKeyDown={onKeyDown}
            maxLength={maxLength}
            rows={3}
            placeholder="e.g. How much homework should Year 7 students get each night?"
            aria-describedby={
              validationError
                ? 'question-hint question-error'
                : 'question-hint'
            }
            aria-invalid={Boolean(validationError)}
          />
          <p id="question-hint" className="field-hint">
            Ask in plain language. Press <kbd>Ctrl</kbd> + <kbd>Enter</kbd> to
            search.
          </p>
        </div>

        <div className="form-grid">
          <div className="field">
            <label htmlFor="tag-filter">Policy area</label>
            <select
              id="tag-filter"
              value={tag}
              onChange={(event) => onTagChange(event.target.value)}
            >
              <option value="">All policy areas</option>
              {tags.map((item) => (
                <option key={item} value={item}>
                  {titleCase(item)}
                </option>
              ))}
            </select>
          </div>
          <div className="field">
            <label htmlFor="top-k">Results to return</label>
            <select
              id="top-k"
              value={topK}
              onChange={(event) => onTopKChange(Number(event.target.value))}
            >
              {Array.from({ length: maxTopK }, (_, index) => index + 1).map(
                (count) => (
                  <option key={count} value={count}>
                    {count === 1
                      ? 'Best answer only'
                      : `Best answer + ${count - 1} related`}
                  </option>
                ),
              )}
            </select>
          </div>
        </div>

        {validationError ? (
          <p id="question-error" className="form-error" role="alert">
            <AlertCircle size={15} aria-hidden="true" />
            {validationError}
          </p>
        ) : null}

        <div className="composer-actions">
          <button
            type="button"
            className="button button-secondary"
            onClick={onClear}
            disabled={!value && !tag && topK === topKDefault}
          >
            <Eraser size={15} />
            Clear
          </button>
          <button
            type="submit"
            className="button button-primary button-ask"
            disabled={submitting || !value.trim()}
          >
            {submitting ? (
              <LoaderCircle size={16} className="spin" aria-hidden="true" />
            ) : (
              <Search size={16} aria-hidden="true" />
            )}
            {submitting ? 'Searching the index…' : 'Find an approved answer'}
          </button>
        </div>
      </form>

      {sampleItems.length ? (
        <div className="sample-block">
          <span className="sample-label">
            <Sparkles size={14} aria-hidden="true" />
            Try a real sample
          </span>
          <div className="sample-chips">
            {sampleItems.map((sample) => (
              <button
                key={`${sample.kind}-${sample.query}`}
                type="button"
                className="sample-chip"
                onClick={() => {
                  onValueChange(sample.query)
                  onTagChange(sample.tag ?? '')
                  onSample(sample.query, sample.tag)
                }}
                title={`${sample.kind}: ${sample.query}`}
              >
                <span>{sample.query}</span>
                {sample.tag ? <em>{sample.tag}</em> : null}
              </button>
            ))}
          </div>
        </div>
      ) : null}

      <p className="composer-footnote">
        Answers are copied from approved policy sections with a citation. If no
        section passes the thresholds, the assistant refuses and logs the
        question for review.
      </p>
    </section>
  )
}
