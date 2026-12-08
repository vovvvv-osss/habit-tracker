import { addDays, fromKey, toKey, weekday, type DateKey } from './dates'
import { isScheduled, type Habit } from './habits'

export interface Rate {
  done: number
  total: number
}

/**
 * Процент выполнения за период [from, to]:
 * считаются только запланированные дни, не раньше старта привычки и не позже сегодня.
 * Сегодняшний день учитывается, только если уже выполнен (чтобы утром процент не падал).
 */
export function completionRate(h: Habit, done: Set<DateKey>, from: DateKey, to: DateKey, today: DateKey): Rate {
  const start = from > h.startDate ? from : h.startDate
  const end = to < today ? to : today
  let d = 0
  let t = 0
  for (let x = start; x <= end; x = addDays(x, 1)) {
    if (!isScheduled(h, x)) continue
    const ok = done.has(x)
    if (x === today && !ok) continue
    t++
    if (ok) d++
  }
  return { done: d, total: t }
}

/** Понедельник недели, в которую входит дата */
export const weekStart = (k: DateKey) => addDays(k, 1 - weekday(k))

export const monthStart = (k: DateKey) => k.slice(0, 8) + '01'

export function periodRates(h: Habit, done: Set<DateKey>, today: DateKey) {
  return {
    week: completionRate(h, done, weekStart(today), today, today),
    month: completionRate(h, done, monthStart(today), today, today),
    all: completionRate(h, done, h.startDate, today, today),
  }
}

export const ratePct = (r: Rate) => (r.total ? Math.round((r.done / r.total) * 100) : null)

/** Сетка месяца по неделям (с понедельника). null — клетки до/после месяца */
export function monthGrid(year: number, month0: number): (DateKey | null)[][] {
  const first = toKey(new Date(year, month0, 1))
  const daysInMonth = new Date(year, month0 + 1, 0).getDate()
  const cells: (DateKey | null)[] = Array(weekday(first) - 1).fill(null)
  for (let i = 0; i < daysInMonth; i++) cells.push(addDays(first, i))
  while (cells.length % 7) cells.push(null)
  const weeks: (DateKey | null)[][] = []
  for (let i = 0; i < cells.length; i += 7) weeks.push(cells.slice(i, i + 7))
  return weeks
}

const monthFmt = new Intl.DateTimeFormat('ru-RU', { month: 'long', year: 'numeric' })
/** «декабрь 2026 г.» → «Декабрь 2026» */
export function monthTitle(year: number, month0: number): string {
  const s = monthFmt.format(new Date(year, month0, 1)).replace(/\s*г\.?$/, '')
  return s[0].toUpperCase() + s.slice(1)
}

export { fromKey }
