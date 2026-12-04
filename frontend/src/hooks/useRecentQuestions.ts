import { useCallback, useState } from 'react'
import type { RecentQuestion } from '../types'

const STORAGE_KEY = 'policy-desk-recent-questions-v1'
const MAX_ITEMS = 6

function readStored(): RecentQuestion[] {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY)
    if (!raw) return []
    const parsed: unknown = JSON.parse(raw)
    if (!Array.isArray(parsed)) return []
    return parsed
      .filter(
        (item): item is RecentQuestion =>
          typeof item === 'object' &&
          item !== null &&
          typeof (item as RecentQuestion).query === 'string' &&
          typeof (item as RecentQuestion).askedAt === 'string',
      )
      .slice(0, MAX_ITEMS)
  } catch {
    return []
  }
}

function writeStored(items: RecentQuestion[]) {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(items))
  } catch {
    // Private browsing or a full quota should not break the assistant.
  }
}

export function useRecentQuestions() {
  const [items, setItems] = useState<RecentQuestion[]>(readStored)

  const add = useCallback((item: RecentQuestion) => {
    setItems((current) => {
      const next = [
        item,
        ...current.filter(
          (existing) =>
            !(existing.query === item.query && existing.tag === item.tag),
        ),
      ].slice(0, MAX_ITEMS)
      writeStored(next)
      return next
    })
  }, [])

  const clear = useCallback(() => {
    setItems([])
    try {
      window.localStorage.removeItem(STORAGE_KEY)
    } catch {
      // Ignore storage failures.
    }
  }, [])

  return { items, add, clear }
}
