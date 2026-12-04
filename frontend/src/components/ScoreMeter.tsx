import { formatScore, scoreTone } from '../utils'

export function ScoreMeter({
  value,
  label = 'Match strength',
  compact = false,
}: {
  value: number
  label?: string
  compact?: boolean
}) {
  const tone = scoreTone(value)
  return (
    <div className={`score-meter ${compact ? 'score-meter-compact' : ''}`}>
      <div className="score-meter-head">
        <span>{label}</span>
        <strong className={`score-tone-${tone}`}>{formatScore(value)}</strong>
      </div>
      <div
        className="score-track"
        role="meter"
        aria-label={label}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={Math.round(value * 100)}
      >
        <span
          className={`score-fill score-fill-${tone}`}
          style={{ width: `${Math.max(3, Math.min(100, value * 100))}%` }}
        />
      </div>
    </div>
  )
}
