import { describe, expect, it } from 'vitest'
import { isCarried, tasksForDay, upcomingTasks, type Task } from './tasks'

const t = (id: string, date: string, done = false, doneDate?: string): Task => ({
  id,
  title: id,
  date,
  done,
  doneDate,
  createdAt: '2026-12-01T00:00:00.000Z',
})

const TODAY = '2026-12-10'

describe('задачи на день', () => {
  const tasks = [
    t('сегодня', TODAY),
    t('вчера-не-сделана', '2026-12-09'),
    t('вчера-сделана', '2026-12-09', true, '2026-12-09'),
    t('старая-сделана-сегодня', '2026-12-05', true, TODAY),
    t('завтра', '2026-12-11'),
    t('завтра-сделана-сегодня', '2026-12-11', true, TODAY),
  ]

  it('сегодня видны: свои, перенесённые невыполненные и выполненные сегодня', () => {
    expect(tasksForDay(tasks, TODAY).map((x) => x.id)).toEqual([
      'старая-сделана-сегодня',
      'вчера-не-сделана',
      'сегодня',
      'завтра-сделана-сегодня',
    ])
  })

  it('невыполненная задача переносится и на следующий день', () => {
    expect(tasksForDay(tasks, '2026-12-11').map((x) => x.id)).toContain('вчера-не-сделана')
    expect(tasksForDay(tasks, '2026-12-11').map((x) => x.id)).toContain('сегодня')
  })

  it('пометка «перенесено»', () => {
    expect(isCarried(t('a', '2026-12-09'), TODAY)).toBe(true)
    expect(isCarried(t('a', TODAY), TODAY)).toBe(false)
  })

  it('предстоящие — только будущие невыполненные', () => {
    expect(upcomingTasks(tasks, TODAY).map((x) => x.id)).toEqual(['завтра'])
  })
})
