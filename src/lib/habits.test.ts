import { describe, expect, it } from 'vitest'
import { computeStreaks, daysOn, isScheduled, scheduleLabel, withSchedule, type Habit } from './habits'
import { addDays, weekday } from './dates'

// 2026-12-07 — понедельник
const MON = '2026-12-07'

function habit(days: number[], startDate = '2026-11-01', extra: Partial<Habit> = {}): Habit {
  return {
    id: 'h',
    name: 'Тест',
    emoji: '💧',
    color: '#000',
    type: 'check',
    target: 1,
    unit: '',
    schedules: [{ from: startDate, days }],
    order: 0,
    archived: false,
    createdAt: '',
    startDate,
    ...extra,
  }
}

const range = (from: string, n: number) => Array.from({ length: n }, (_, i) => addDays(from, i))

describe('даты', () => {
  it('понедельник = 1, воскресенье = 7', () => {
    expect(weekday(MON)).toBe(1)
    expect(weekday('2026-12-13')).toBe(7)
  })
})

describe('расписание', () => {
  it('по выбранным дням', () => {
    const h = habit([1, 3, 5])
    expect(isScheduled(h, MON)).toBe(true)
    expect(isScheduled(h, addDays(MON, 1))).toBe(false)
  })
  it('до даты старта привычки нет', () => {
    const h = habit([1, 2, 3, 4, 5, 6, 7], MON)
    expect(daysOn(h, addDays(MON, -1))).toBeNull()
  })
  it('новое расписание действует с сегодняшнего дня', () => {
    const h = habit([1, 2, 3, 4, 5, 6, 7])
    const today = addDays(MON, 2)
    const s = withSchedule(h.schedules, [1, 3], today)
    expect(s).toHaveLength(2)
    const h2 = { ...h, schedules: s }
    expect(isScheduled(h2, addDays(MON, 1))).toBe(true) // вторник в прошлом — ещё по старому
    expect(isScheduled(h2, addDays(MON, 8))).toBe(false) // следующий вторник — по новому
  })
  it('повторное изменение в тот же день заменяет запись', () => {
    const h = habit([1, 2, 3, 4, 5, 6, 7])
    const s1 = withSchedule(h.schedules, [1], MON)
    const s2 = withSchedule(s1, [2], MON)
    expect(s2).toHaveLength(2)
    expect(s2[1].days).toEqual([2])
  })
  it('без изменений — то же расписание', () => {
    const h = habit([1, 2])
    expect(withSchedule(h.schedules, [2, 1], MON)).toBe(h.schedules)
  })
  it('подписи', () => {
    expect(scheduleLabel([1, 2, 3, 4, 5, 6, 7])).toBe('Каждый день')
    expect(scheduleLabel([5, 1, 3])).toBe('Пн, Ср, Пт')
  })
})

describe('серии', () => {
  it('каждый день: 5 дней подряд до вчера, сегодня ещё не отмечено — серия 5', () => {
    const h = habit([1, 2, 3, 4, 5, 6, 7])
    const today = addDays(MON, 5)
    const done = new Set(range(MON, 5))
    expect(computeStreaks(h, done, today)).toEqual({ current: 5, best: 5 })
  })
  it('сегодня отмечено — входит в серию', () => {
    const h = habit([1, 2, 3, 4, 5, 6, 7])
    const today = addDays(MON, 5)
    const done = new Set(range(MON, 6))
    expect(computeStreaks(h, done, today).current).toBe(6)
  })
  it('пропуск запланированного дня обнуляет серию', () => {
    const h = habit([1, 2, 3, 4, 5, 6, 7])
    const today = addDays(MON, 6)
    const done = new Set([MON, addDays(MON, 1), addDays(MON, 2), addDays(MON, 4), addDays(MON, 5)])
    expect(computeStreaks(h, done, today)).toEqual({ current: 2, best: 3 })
  })
  it('вчера пропущено — серия 0', () => {
    const h = habit([1, 2, 3, 4, 5, 6, 7])
    const today = addDays(MON, 3)
    const done = new Set([MON, addDays(MON, 1)])
    expect(computeStreaks(h, done, today).current).toBe(0)
  })
  it('незапланированные дни не рвут серию', () => {
    const h = habit([1, 3, 5]) // Пн, Ср, Пт
    const today = addDays(MON, 7) // следующий понедельник, ещё не отмечен
    const done = new Set([MON, addDays(MON, 2), addDays(MON, 4)])
    expect(computeStreaks(h, done, today)).toEqual({ current: 3, best: 3 })
  })
  it('отметка в незапланированный день серию не увеличивает', () => {
    const h = habit([1])
    const today = addDays(MON, 7)
    const done = new Set([MON, addDays(MON, 1)])
    expect(computeStreaks(h, done, today).current).toBe(1)
  })
  it('новая привычка без отметок', () => {
    const h = habit([1, 2, 3, 4, 5, 6, 7], MON)
    expect(computeStreaks(h, new Set(), MON)).toEqual({ current: 0, best: 0 })
  })
})
