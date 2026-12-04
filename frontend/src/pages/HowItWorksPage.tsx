import { Link } from 'react-router-dom'
import {
  AlertTriangle,
  ArrowRight,
  BookOpenCheck,
  FileSearch,
  LibraryBig,
  Lock,
  Quote,
  Scale,
  ScanText,
  ShieldCheck,
} from 'lucide-react'
import { PageHeader } from '../components/PageHeader'
import { Pill } from '../components/Pill'
import { LoadingState } from '../components/States'
import { useMeta } from '../hooks/useApiResources'
import { formatDate, pluralise } from '../utils'

const steps = [
  {
    icon: BookOpenCheck,
    title: 'A curated index',
    text: 'Every answer comes from a small set of approved Markdown policies. Each document has an owner, review date, tags, and sections with extracted keywords.',
  },
  {
    icon: ScanText,
    title: 'A normalised question',
    text: 'The question is lowercased, tokenised, stripped of stopwords, lightly stemmed, and expanded with a small synonym list. Obvious typos can be corrected conservatively.',
  },
  {
    icon: Scale,
    title: 'A transparent score',
    text: 'Every section is scored on keyword coverage, policy-tag relevance, title and heading overlap, and typo-correction evidence. The breakdown is shown with the answer.',
  },
  {
    icon: Quote,
    title: 'A cited excerpt or a refusal',
    text: 'If the best section passes both safety thresholds, the answer quotes it verbatim with its citation. Otherwise the assistant refuses, shows starting points, and logs the question.',
  },
]

export default function HowItWorksPage() {
  const meta = useMeta()
  const stats = meta.data
  const weights = stats?.weights ?? {
    keyword: 0.55,
    tag: 0.25,
    title: 0.15,
    fuzzy: 0.05,
  }
  const thresholds = stats?.thresholds ?? {
    min_score: 0.35,
    min_keyword_score: 0.5,
  }
  const sampleCount = stats
    ? stats.sample_questions.answerable.length +
      stats.sample_questions.tag_filtered.length +
      stats.sample_questions.unanswerable.length
    : null

  return (
    <div className="page-stack">
      <PageHeader
        eyebrow="Retrieval guide"
        title="How this assistant decides"
        description="This is a rule-based retrieval tool, not a generative chatbot. The path below is the actual behaviour of the local engine, and the numbers come from the running configuration."
        action={
          <Link to="/library" className="button button-secondary">
            <LibraryBig size={16} />
            Browse the index
          </Link>
        }
      />

      {meta.loading ? (
        <LoadingState label="Reading the current configuration…" rows={2} />
      ) : null}

      {meta.error ? (
        <div className="inline-warning" role="status">
          <AlertTriangle size={17} aria-hidden="true" />
          <div>
            <strong>The live configuration could not be loaded.</strong>
            <span>
              The explanation below uses the project defaults; start the local
              API to see the values currently in force.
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

      <section className="guide-steps" aria-label="Retrieval path">
        {steps.map((step, index) => {
          const Icon = step.icon
          return (
            <article className="guide-step" key={step.title}>
              <div className="guide-step-top">
                <span className="guide-step-number">
                  {String(index + 1).padStart(2, '0')}
                </span>
                <span className="guide-step-icon" aria-hidden="true">
                  <Icon size={19} />
                </span>
              </div>
              <h2>{step.title}</h2>
              <p>{step.text}</p>
            </article>
          )
        })}
      </section>

      <div className="guide-grid">
        <section className="section-card" aria-labelledby="scoring-title">
          <div className="section-card-head">
            <div>
              <span className="eyebrow">The formula</span>
              <h2 id="scoring-title">What the score is made of</h2>
            </div>
            <Scale size={19} aria-hidden="true" />
          </div>
          <div className="weight-list">
            {[
              ['keyword', 'Keyword coverage', 'Share of question terms found'],
              ['tag', 'Policy tag', 'Curated tag or filter match'],
              ['title', 'Title & heading', 'Section heading counts double'],
              ['fuzzy', 'Typo correction', 'Conservative spelling evidence'],
            ].map(([key, label, hint]) => (
              <div className="weight-row" key={key}>
                <div>
                  <strong>{label}</strong>
                  <span>{hint}</span>
                </div>
                <span className="weight-value">
                  {Math.round(weights[key as keyof typeof weights] * 100)}%
                </span>
              </div>
            ))}
          </div>
          <p className="section-footnote">
            These weights are hand-tuned on the sample questions, not learned
            from data. They are configured in <code>config.json</code>.
          </p>
        </section>

        <section className="section-card threshold-card" aria-labelledby="threshold-title">
          <div className="section-card-head">
            <div>
              <span className="eyebrow">Two safety gates</span>
              <h2 id="threshold-title">When an answer is allowed</h2>
            </div>
            <ShieldCheck size={19} aria-hidden="true" />
          </div>
          <div className="gate-list">
            <div className="gate">
              <span className="gate-value">
                {Math.round(thresholds.min_score * 100)}%
              </span>
              <div>
                <strong>Minimum match score</strong>
                <p>
                  The winning section must score at least this much across all
                  four signals.
                </p>
              </div>
            </div>
            <div className="gate">
              <span className="gate-value">
                {Math.round(thresholds.min_keyword_score * 100)}%
              </span>
              <div>
                <strong>Minimum keyword coverage</strong>
                <p>
                  At least this share of the meaningful terms in your question
                  must appear in the section.
                </p>
              </div>
            </div>
          </div>
          <p className="section-footnote">
            A high score alone is not enough. A tag or title match cannot carry
            an answer when the question words do not appear in the passage.
          </p>
        </section>
      </div>

      <section className="guide-refusal" aria-labelledby="refusal-title">
        <div className="guide-refusal-copy">
          <span className="eyebrow">The refusal rule</span>
          <h2 id="refusal-title">No source means no answer.</h2>
          <p>
            When the thresholds fail, the assistant returns an explicit refusal.
            Suggested document titles are labelled “not answers” and never
            include an excerpt. The failed question is appended to the local
            unresolved log with a reason, best score, and redacted query.
          </p>
          <div className="refusal-actions">
            <Link to="/unanswered" className="button button-secondary">
              Open the unresolved log
              <ArrowRight size={15} />
            </Link>
            <Link to="/" className="button button-primary">
              Ask a question
              <ArrowRight size={15} />
            </Link>
          </div>
        </div>
        <div className="guide-refusal-side">
          <Pill tone="success">
            <ShieldCheck size={13} aria-hidden="true" />
            Verbatim quotes
          </Pill>
          <Pill tone="warning">
            <AlertTriangle size={13} aria-hidden="true" />
            Explicit refusal
          </Pill>
          <Pill tone="info">
            <FileSearch size={13} aria-hidden="true" />
            Source on every answer
          </Pill>
        </div>
      </section>

      <div className="guide-grid">
        <section className="section-card" aria-labelledby="never-title">
          <div className="section-card-head">
            <div>
              <span className="eyebrow">Boundaries</span>
              <h2 id="never-title">What the interface never does</h2>
            </div>
          </div>
          <ul className="check-list">
            <li>Invent a policy, paraphrase an answer, or fill a gap with general knowledge.</li>
            <li>Present a suggested document title as though it were an answer.</li>
            <li>Hide the document, section, owner, review date or source file behind a result.</li>
            <li>Send question text to an external service, model, or API key.</li>
            <li>Delete or rewrite the unresolved log from the browser.</li>
          </ul>
        </section>

        <section className="section-card" aria-labelledby="privacy-title">
          <div className="section-card-head">
            <div>
              <span className="eyebrow">Privacy</span>
              <h2 id="privacy-title">Local by design</h2>
            </div>
            <Lock size={19} aria-hidden="true" />
          </div>
          <ul className="check-list">
            <li>The service binds to <code>127.0.0.1</code> and is a local demonstration, not a public deployment.</li>
            <li>No credentials, paid APIs, tracking scripts or external network calls are used.</li>
            <li>Email addresses and phone-like numbers are redacted before questions reach the log.</li>
            <li>Recent questions are stored only in this browser's local storage; use Clear in the Recent questions panel to remove them.</li>
            <li>Free-text names can still appear in a question, so review the log before sharing it.</li>
            <li>The included policies are synthetic and are not legal or safeguarding guidance.</li>
          </ul>
        </section>
      </div>

      <section className="section-card project-facts" aria-labelledby="facts-title">
        <div className="section-card-head">
          <div>
            <span className="eyebrow">Current index</span>
            <h2 id="facts-title">What is loaded right now</h2>
          </div>
          <span className="live-badge">
            <span aria-hidden="true" />
            Live from the API
          </span>
        </div>
        <div className="fact-grid">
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
          <div>
            <span>Labelled sample questions</span>
            <strong>{sampleCount ?? '—'}</strong>
          </div>
          <div>
            <span>Latest policy review</span>
            <strong className="fact-small">
              {formatDate(stats?.last_reviewed ?? null)}
            </strong>
          </div>
          <div>
            <span>Unresolved questions</span>
            <strong>{stats?.unresolved_count ?? '—'}</strong>
          </div>
        </div>
        <p className="section-footnote">
          {stats
            ? `${pluralise(stats.document_count, 'document')} and ${pluralise(stats.section_count, 'section')} are indexed. The sample set contains ${pluralise(sampleCount ?? 0, 'labelled question')} for regression checks, not a benchmark.`
            : 'Start the local API to load the current index counts.'}
        </p>
      </section>
    </div>
  )
}
