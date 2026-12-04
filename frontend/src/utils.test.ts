import { describe, expect, it } from 'vitest'
import {
  formatDate,
  formatScore,
  formatTimestamp,
  pluralise,
  reasonLabel,
  reasonTone,
  scoreTone,
  shortFile,
  titleCase,
} from './utils'

describe('presentation helpers', () => {
  it('formats scores as whole percentages', () => {
    expect(formatScore(0.824)).toBe('82%')
    expect(formatScore(0)).toBe('0%')
  })

  it('explains refusal reasons in plain language', () => {
    expect(reasonLabel('below_threshold')).toBe('Below score threshold')
    expect(reasonLabel('weak_keyword_match')).toBe('Too few keywords matched')
    expect(reasonTone('no_match')).toBe('danger')
    expect(reasonTone('below_threshold')).toBe('warning')
  })

  it('maps score strength consistently', () => {
    expect(scoreTone(0.8)).toBe('strong')
    expect(scoreTone(0.5)).toBe('fair')
    expect(scoreTone(0.2)).toBe('weak')
  })

  it('formats dates, timestamps, counts and file names', () => {
    expect(formatDate('2026-09-01')).toContain('2026')
    expect(formatDate(null)).toBe('Not recorded')
    expect(formatTimestamp('2026-11-20T10:15:00Z')).toContain('2026')
    expect(pluralise(1, 'document')).toBe('1 document')
    expect(pluralise(2, 'document')).toBe('2 documents')
    expect(shortFile('data/documents/homework_policy.md')).toBe(
      'homework_policy.md',
    )
    expect(titleCase('online safety')).toBe('Online Safety')
  })
})
