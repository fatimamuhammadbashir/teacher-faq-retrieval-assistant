export function formatDate(value: string | null | undefined): string {
  if (!value) return 'Not recorded'
  const date = new Date(`${value}T00:00:00`)
  if (Number.isNaN(date.getTime())) return value
  return new Intl.DateTimeFormat('en-GB', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  }).format(date)
}

export function formatTimestamp(value: string): string {
  if (!value) return 'Unknown time'
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return value
  return new Intl.DateTimeFormat('en-GB', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  }).format(date)
}

export function formatScore(value: number): string {
  return `${Math.round(value * 100)}%`
}

export function titleCase(value: string): string {
  return value.replace(/\b\w/g, (character) => character.toUpperCase())
}

export function reasonLabel(reason: string): string {
  const labels: Record<string, string> = {
    no_tokens: 'No searchable terms',
    no_match: 'No matching section',
    below_threshold: 'Below score threshold',
    weak_keyword_match: 'Too few keywords matched',
  }
  return labels[reason] ?? titleCase(reason.replaceAll('_', ' '))
}

export function reasonTone(reason: string): 'warning' | 'danger' | 'neutral' {
  if (reason === 'below_threshold' || reason === 'weak_keyword_match') {
    return 'warning'
  }
  if (reason === 'no_match' || reason === 'no_tokens') return 'danger'
  return 'neutral'
}

export function scoreTone(value: number): 'strong' | 'fair' | 'weak' {
  if (value >= 0.7) return 'strong'
  if (value >= 0.45) return 'fair'
  return 'weak'
}

export function pluralise(count: number, singular: string, plural?: string) {
  return `${count} ${count === 1 ? singular : (plural ?? `${singular}s`)}`
}

export function shortFile(path: string): string {
  const parts = path.split('/')
  return parts[parts.length - 1] ?? path
}

export async function copyText(text: string): Promise<boolean> {
  if (navigator.clipboard?.writeText) {
    try {
      await navigator.clipboard.writeText(text)
      return true
    } catch {
      // Fall back to the selection-based copy path below.
    }
  }

  let field: HTMLTextAreaElement | null = null
  try {
    field = document.createElement('textarea')
    field.value = text
    field.setAttribute('readonly', '')
    field.style.position = 'fixed'
    field.style.top = '0'
    field.style.left = '-9999px'
    field.style.opacity = '0'
    document.body.appendChild(field)
    field.focus()
    field.select()
    return document.execCommand('copy')
  } catch {
    return false
  } finally {
    field?.remove()
  }
}
