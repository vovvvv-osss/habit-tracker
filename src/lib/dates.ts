// Даты храним строкой «ГГГГ-ММ-ДД» по местному времени устройства.
export type DateKey = string

const pad = (n: number) => String(n).padStart(2, '0')

export function toKey(d: Date): DateKey {
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`
}

export function fromKey(k: DateKey): Date {
  const [y, m, d] = k.split('-').map(Number)
  return new Date(y, m - 1, d)
}

export function todayKey(): DateKey {
  return toKey(new Date())
}

export function addDays(k: DateKey, n: number): DateKey {
  const d = fromKey(k)
  d.setDate(d.getDate() + n)
  return toKey(d)
}

/** День недели: 1 = понедельник … 7 = воскресенье */
export function weekday(k: DateKey): number {
  return ((fromKey(k).getDay() + 6) % 7) + 1
}

export function daysBetween(a: DateKey, b: DateKey): number {
  return Math.round((fromKey(b).getTime() - fromKey(a).getTime()) / 86_400_000)
}

export const WEEKDAYS_SHORT = ['Пн', 'Вт', 'Ср', 'Чт', 'Пт', 'Сб', 'Вс']

const longFmt = new Intl.DateTimeFormat('ru-RU', { weekday: 'long', day: 'numeric', month: 'long' })
const dateFmt = new Intl.DateTimeFormat('ru-RU', { day: 'numeric', month: 'long', year: 'numeric' })
const dateTimeFmt = new Intl.DateTimeFormat('ru-RU', {
  day: 'numeric',
  month: 'long',
  hour: '2-digit',
  minute: '2-digit',
})

const dayMonthFmt = new Intl.DateTimeFormat('ru-RU', { day: 'numeric', month: 'long' })
const shortDayFmt = new Intl.DateTimeFormat('ru-RU', { weekday: 'short', day: 'numeric', month: 'long' })

/** «8 декабря» */
export const formatDayMonth = (k: DateKey) => dayMonthFmt.format(fromKey(k))
/** «пт, 12 декабря» */
export const formatShortDay = (k: DateKey) => shortDayFmt.format(fromKey(k))

/** «вторник, 8 декабря» */
export const formatLong = (k: DateKey) => longFmt.format(fromKey(k))
/** «8 декабря 2026 г.» */
export const formatDate = (d: Date) => dateFmt.format(d)
/** «8 декабря, 17:40» */
export const formatDateTime = (d: Date) => dateTimeFmt.format(d)

/** Русское склонение: plural(5, ['день', 'дня', 'дней']) → «дней» */
export function plural(n: number, forms: [string, string, string]): string {
  const a = Math.abs(n) % 100
  const b = a % 10
  if (a > 10 && a < 20) return forms[2]
  if (b === 1) return forms[0]
  if (b > 1 && b < 5) return forms[1]
  return forms[2]
}
