import { describe, expect, it } from 'vitest'
import { addDays } from './dates'
import type { Habit } from './habits'
import { completionRate, monthGrid, monthStart, monthTitle, periodRates, ratePct, weekStart } from './stats'

const MON = '2026-12-07' // понедельник

const habit = (days: number[], startDate = '2026-11-01'): Habit => ({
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
})

describe('статистика', () => {
  it('начало недели и месяца', () => {
    expect(weekStart('2026-12-10')).toBe(MON)
    expect(weekStart(MON)).toBe(MON)
    expect(weekStart('2026-12-13')).toBe(MON) // воскресенье
    expect(monthStart('2026-12-10')).toBe('2026-12-01')
  })

  it('неделя: сегодня без отметки не снижает процент', () => {
    const h = habit([1, 2, 3, 4, 5, 6, 7])
    const today = addDays(MON, 3) // четверг
    const done = new Set([MON, addDays(MON, 2)]) // Пн, Ср
    expect(completionRate(h, done, MON, today, today)).toEqual({ done: 2, total: 3 })
    done.add(today)
    expect(completionRate(h, done, MON, today, today)).toEqual({ done: 3, total: 4 })
  })

  it('учитываются только запланированные дни', () => {
    const h = habit([1, 3, 5]) // Пн, Ср, Пт
    const today = addDays(MON, 6) // воскресенье
    const done = new Set([MON, addDays(MON, 4)])
    expect(completionRate(h, done, MON, today, today)).toEqual({ done: 2, total: 3 })
  })

  it('не раньше даты старта привычки', () => {
    const h = habit([1, 2, 3, 4, 5, 6, 7], addDays(MON, 2))
    const today = addDays(MON, 4)
    const done = new Set([addDays(MON, 2), addDays(MON, 3)])
    expect(periodRates(h, done, today).week).toEqual({ done: 2, total: 2 })
  })

  it('процент: нет дней — нет значения', () => {
    expect(ratePct({ done: 0, total: 0 })).toBeNull()
    expect(ratePct({ done: 2, total: 3 })).toBe(67)
  })

  it('сетка месяца с понедельника', () => {
    const g = monthGrid(2026, 11) // декабрь 2026, 1-е — вторник
    expect(g[0]).toEqual([null, '2026-12-01', '2026-12-02', '2026-12-03', '2026-12-04', '2026-12-05', '2026-12-06'])
    expect(g.flat().filter(Boolean)).toHaveLength(31)
    expect(g.every((w) => w.length === 7)).toBe(true)
  })

  it('название месяца', () => {
    expect(monthTitle(2026, 11)).toBe('Декабрь 2026')
  })
})
