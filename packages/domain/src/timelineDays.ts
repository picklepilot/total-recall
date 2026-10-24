import type { EntryView } from './types/entry'

export interface TimelineDayGroup {
  key: string
  label: string
  entries: EntryView[]
}

function startOfDay(date: Date) {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate())
}

function dayLabel(day: Date, today: Date) {
  const daysAgo = Math.round((today.getTime() - day.getTime()) / 86_400_000)
  if (daysAgo === 0) return 'Today'
  if (daysAgo === 1) return 'Yesterday'
  if (daysAgo > 1 && daysAgo < 7) {
    return day.toLocaleDateString(undefined, { weekday: 'long' })
  }
  return day.toLocaleDateString(undefined, {
    weekday: 'short',
    month: 'short',
    day: 'numeric',
    year: day.getFullYear() === today.getFullYear() ? undefined : 'numeric',
  })
}

/** Group timeline roots that are already newest-first. */
export function groupEntriesByDay(entries: EntryView[], now = new Date()): TimelineDayGroup[] {
  const today = startOfDay(now)
  const groups: TimelineDayGroup[] = []
  for (const entry of entries) {
    const day = startOfDay(entry.createdAt)
    const key = day.toISOString()
    const last = groups.at(-1)
    if (last?.key === key) last.entries.push(entry)
    else groups.push({ key, label: dayLabel(day, today), entries: [entry] })
  }
  return groups
}
