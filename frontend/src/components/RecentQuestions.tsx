import {
  AlertCircle,
  ArrowUpRight,
  CheckCircle2,
  History,
  Trash2,
} from 'lucide-react'
import type { RecentQuestion } from '../types'
import { titleCase } from '../utils'

export function RecentQuestions({
  items,
  onReuse,
  onClear,
}: {
  items: RecentQuestion[]
  onReuse: (item: RecentQuestion) => void
  onClear: () => void
}) {
  return (
    <section className="rail-card recent-card" aria-labelledby="recent-title">
      <div className="rail-card-head">
        <div>
          <span className="eyebrow">This device</span>
          <h2 id="recent-title">Recent questions</h2>
        </div>
        {items.length ? (
          <button
            type="button"
            className="icon-text-button"
            onClick={onClear}
            aria-label="Clear recent questions"
          >
            <Trash2 size={14} />
            Clear
          </button>
        ) : null}
      </div>

      {items.length ? (
        <div className="recent-list">
          {items.map((item) => (
            <button
              key={`${item.query}-${item.tag ?? 'all'}`}
              type="button"
              className="recent-item"
              onClick={() => onReuse(item)}
            >
              <span
                className={`recent-status ${item.resolved ? 'resolved' : 'unresolved'}`}
                aria-hidden="true"
              >
                {item.resolved ? (
                  <CheckCircle2 size={14} />
                ) : (
                  <AlertCircle size={14} />
                )}
              </span>
              <span className="recent-copy">
                <strong>{item.query}</strong>
                <em>
                  {item.resolved
                    ? (item.resultLabel ?? 'Approved answer')
                    : 'No approved answer'}
                  {item.tag ? ` · ${titleCase(item.tag)}` : ''}
                </em>
              </span>
              <ArrowUpRight size={14} aria-hidden="true" />
            </button>
          ))}
        </div>
      ) : (
        <div className="rail-empty">
          <History size={20} aria-hidden="true" />
          <p>Questions you ask will appear here for quick reuse.</p>
        </div>
      )}
    </section>
  )
}
