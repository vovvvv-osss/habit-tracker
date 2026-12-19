import { describe, expect, it } from 'vitest'
import { addDays } from './dates'
import {
  achievements,
  computeXp,
  isEarned,
  levelFor,
  perfectDays,
  recordCount,
  streakMilestones,
  type GameInput,
} from './game'
import type { Goal } from './goals'
import type { Habit } from './habits'
import type { Session } from './sport'

const MON = '2026-11-02' // понедельник

const habit = (id: string, days = [1, 2, 3, 4, 5, 6, 7], startDate = MON): Habit => ({
  id,
  name: id,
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
const range = (from: string, n: number) => Array.from({ length: n }, (_, i) => addDays(from, i))
const input = (p: Partial<GameInput>): GameInput => ({
  habits: [],
  done: new Map(),
  tasks: [],
  goals: [],
  sessions: [],
  journal: [],
  today: addDays(MON, 40),
  ...p,
})

describe('игра', () => {
  it('уровни: 100 до 2-го, дальше каждый на 25 больше', () => {
    expect(levelFor(0)).toEqual({ level: 1, into: 0, need: 100 })
    expect(levelFor(99)).toEqual({ level: 1, into: 99, need: 100 })
    expect(levelFor(100)).toEqual({ level: 2, into: 0, need: 125 })
    expect(levelFor(225)).toEqual({ level: 3, into: 0, need: 150 })
    expect(levelFor(300)).toEqual({ level: 3, into: 75, need: 150 })
  })

  it('бонусы серий: каждая серия, дошедшая до 7 и до 30', () => {
    const h = habit('h')
    // 8 дней подряд, пропуск, ещё 7 дней подряд → две семёрки
    const done = new Set([...range(MON, 8), ...range(addDays(MON, 9), 7)])
    expect(streakMilestones(h, done, addDays(MON, 20))).toEqual({ s7: 2, s30: 0 })
    expect(streakMilestones(h, new Set(range(MON, 30)), addDays(MON, 30))).toEqual({ s7: 1, s30: 1 })
  })

  it('опыт по всем источникам; отмена отметки забирает опыт', () => {
    const h = habit('h')
    const done = new Map([['h', new Set(range(MON, 7))]])
    const goal: Goal = {
      id: 'g',
      title: 'g',
      emoji: '🎯',
      why: '',
      description: '',
      order: 0,
      createdAt: '',
      steps: [
        { id: 's1', title: '1', done: true, createdAt: '' },
        { id: 's2', title: '2', done: true, createdAt: '' },
      ],
    }
    const session = {
      id: 'w',
      workoutId: 'x',
      name: 'x',
      date: MON,
      startedAt: '',
      finishedAt: 'x',
      exercises: [],
    } as Session
    const g = input({
      habits: [h],
      done,
      tasks: [
        { id: 't', title: 't', date: MON, done: true, createdAt: '' },
        { id: 't2', title: 't', date: MON, done: false, createdAt: '' },
      ],
      goals: [goal],
      sessions: [session, { ...session, id: 'w2', finishedAt: undefined }],
    })
    expect(computeXp(g)).toEqual({
      habits: 70,
      tasks: 5,
      steps: 40,
      goals: 100,
      workouts: 30,
      streaks: 50,
      journal: 0,
      total: 295,
    })
    // запись в дневнике: +5, пустая не считается
    g.journal = [
      { date: MON, text: 'день', mood: null, createdAt: '', updatedAt: '' },
      { date: addDays(MON, 1), text: ' ', mood: null, createdAt: '', updatedAt: '' },
    ]
    expect(computeXp(g).journal).toBe(5)
    g.journal = []
    done.get('h')!.delete(MON) // сняли отметку — серия из 7 пропала, минус 10 за день
    expect(computeXp(g).total).toBe(295 - 10 - 50)
  })

  it('идеальные дни и достижения', () => {
    const a = habit('a')
    const b = habit('b', [1]) // только понедельники
    const done = new Map([
      ['a', new Set(range(MON, 7))],
      ['b', new Set([MON])],
    ])
    const g = input({ habits: [a, b], done, today: addDays(MON, 6) })
    expect(perfectDays(g)).toBe(7)
    const list = achievements(g, 1)
    const earned = list.filter(isEarned).map((x) => x.id)
    expect(earned).toEqual(['first-step', 'streak-7', 'perfect-day'])
    expect(list).toHaveLength(12)
    expect(list.find((x) => x.id === 'hundred')).toMatchObject({ current: 8, target: 100 })
  })

  it('рекорды в упражнениях', () => {
    const s = (id: string, date: string, w: number): Session => ({
      id,
      workoutId: 'w',
      name: 'w',
      date,
      startedAt: date + 'T10:00:00Z',
      finishedAt: date + 'T11:00:00Z',
      exercises: [{ id: 'b', name: 'Жим', inProgram: true, sets: [{ id: id, weight: w, reps: 5, done: true }] }],
    })
    expect(recordCount([s('1', '2026-11-02', 60), s('2', '2026-11-09', 60), s('3', '2026-11-16', 62.5)])).toBe(1)
    expect(recordCount([s('1', '2026-11-02', 60)])).toBe(0)
  })
})
