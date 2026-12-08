import { addDays, weekday, WEEKDAYS_SHORT, type DateKey } from './dates'

/** Расписание действует с даты from (включительно) до следующей записи */
export interface ScheduleEntry {
  from: DateKey
  /** Дни недели 1..7 (1 = Пн). Все семь = каждый день */
  days: number[]
}

export interface Habit {
  id: string
  name: string
  emoji: string
  color: string
  /** check — «да/нет»; count — количественная (этап 2) */
  type: 'check' | 'count'
  target: number
  unit: string
  schedules: ScheduleEntry[]
  order: number
  archived: boolean
  /** Момент создания (ISO) */
  createdAt: string
  /** С какого дня привычка учитывается */
  startDate: DateKey
}

/** Одна запись на привычку в день. Нет записи — не выполнено */
export interface HabitLog {
  /** `${habitId}|${date}` */
  id: string
  habitId: string
  date: DateKey
  value: number
  /** Цель на тот день (если цель потом изменят, прошлое не пересчитается) */
  target: number
}

export const ALL_DAYS = [1, 2, 3, 4, 5, 6, 7]

export const logId = (habitId: string, date: DateKey) => `${habitId}|${date}`

export const isLogDone = (log: HabitLog) => log.value >= log.target

/** Дни недели, действующие для даты, или null, если привычки ещё не было */
export function daysOn(h: Habit, date: DateKey): number[] | null {
  if (date < h.startDate) return null
  let found: number[] | null = null
  for (const s of h.schedules) {
    if (s.from <= date) found = s.days
    else break
  }
  return found ?? h.schedules[0]?.days ?? null
}

export function isScheduled(h: Habit, date: DateKey): boolean {
  return daysOn(h, date)?.includes(weekday(date)) ?? false
}

const sameDays = (a: number[], b: number[]) => a.length === b.length && [...a].sort().join() === [...b].sort().join()

/** Новое расписание действует с сегодняшнего дня, прошлое не меняется */
export function withSchedule(schedules: ScheduleEntry[], days: number[], today: DateKey): ScheduleEntry[] {
  const sorted = [...days].sort((a, b) => a - b)
  const current = schedules.filter((s) => s.from <= today).at(-1) ?? schedules[0]
  if (current && sameDays(current.days, sorted)) return schedules
  const past = schedules.filter((s) => s.from < today)
  return [...past, { from: today, days: sorted }]
}

/**
 * Серии считаются только по запланированным дням.
 * Пропуск запланированного дня обнуляет серию.
 * Сегодняшний день не обнуляет серию, пока он не закончился.
 */
export function computeStreaks(h: Habit, done: Set<DateKey>, today: DateKey): { current: number; best: number } {
  let current = 0
  let d = today
  if (isScheduled(h, d) && !done.has(d)) d = addDays(d, -1)
  while (d >= h.startDate) {
    if (isScheduled(h, d)) {
      if (done.has(d)) current++
      else break
    }
    d = addDays(d, -1)
  }

  let best = 0
  let run = 0
  for (let x = h.startDate; x <= today; x = addDays(x, 1)) {
    if (!isScheduled(h, x)) continue
    if (done.has(x)) {
      run++
      if (run > best) best = run
    } else if (x !== today) {
      run = 0
    }
  }
  return { current, best }
}

export function scheduleLabel(days: number[]): string {
  if (!days.length) return 'Без расписания'
  const key = [...days].sort().join('')
  if (key === '1234567') return 'Каждый день'
  if (key === '12345') return 'По будням'
  if (key === '67') return 'По выходным'
  return [...days]
    .sort()
    .map((d) => WEEKDAYS_SHORT[d - 1])
    .join(', ')
}

/** Последний непустой набор дней (нужен, чтобы вернуть привычку из архива) */
export function lastActiveDays(h: Habit): number[] {
  for (let i = h.schedules.length - 1; i >= 0; i--) if (h.schedules[i].days.length) return h.schedules[i].days
  return ALL_DAYS
}

const numFmt = new Intl.NumberFormat('ru-RU', { maximumFractionDigits: 2 })
/** 1234.5 → «1 234,5» */
export const formatNum = (n: number) => numFmt.format(n)

/** «20 страниц в день» */
export const targetLabel = (h: Habit) => `${formatNum(h.target)}${h.unit ? ' ' + h.unit : ''} в день`

export const HABIT_COLORS = [
  '#FF6B5B',
  '#FF9F1C',
  '#EAB308',
  '#22C55E',
  '#14B8A6',
  '#3B82F6',
  '#6366F1',
  '#A855F7',
  '#EC4899',
  '#78716C',
]

export const HABIT_EMOJI = [
  '💧',
  '🏃',
  '📚',
  '🧘',
  '💪',
  '🥗',
  '😴',
  '🦷',
  '💊',
  '🚶',
  '🚴',
  '🏊',
  '🧠',
  '✍️',
  '🎯',
  '📵',
  '🚭',
  '🍎',
  '☕',
  '🌅',
  '🛏️',
  '🧹',
  '💰',
  '🎸',
  '🗣️',
  '🇬🇧',
  '💻',
  '🙏',
  '❤️',
  '🌱',
  '⏰',
  '📝',
]
