import 'fake-indexeddb/auto'
import { beforeEach, describe, expect, it } from 'vitest'
import { buildBackup, needsBackupReminder, parseBackup, restoreBackup } from './backup'
import { db, getSetting, setSetting } from './db'
import type { Habit } from './habits'

const habit: Habit = {
  id: 'h1',
  name: 'Вода',
  emoji: '💧',
  color: '#3B82F6',
  type: 'check',
  target: 1,
  unit: '',
  schedules: [{ from: '2026-12-01', days: [1, 2, 3, 4, 5, 6, 7] }],
  order: 0,
  archived: false,
  createdAt: '2026-12-01T10:00:00.000Z',
  startDate: '2026-12-01',
}

beforeEach(async () => {
  await Promise.all([
    db.habits.clear(),
    db.habitLogs.clear(),
    db.settings.clear(),
    db.tasks.clear(),
    db.workouts.clear(),
    db.sessions.clear(),
    db.goals.clear(),
    db.journal.clear(),
  ])
})

describe('резервная копия', () => {
  it('экспорт → импорт возвращает те же данные', async () => {
    await db.habits.put(habit)
    await db.habitLogs.put({ id: 'h1|2026-12-02', habitId: 'h1', date: '2026-12-02', value: 1, target: 1 })
    await setSetting('theme', 'dark')
    await setSetting('lastBackupAt', '2026-12-01T00:00:00.000Z')
    await db.tasks.put({ id: 't1', title: 'Купить молоко', date: '2026-12-02', done: false, createdAt: '' })
    await db.workouts.put({
      id: 'w1',
      name: 'Грудь',
      order: 0,
      createdAt: '',
      exercises: [{ id: 'e1', name: 'Жим лёжа', sets: [{ id: 's1', weight: 60, reps: 10 }] }],
    })
    await db.goals.put({
      id: 'g1',
      title: 'Амуниция',
      emoji: '🏒',
      why: '',
      description: '',
      order: 0,
      createdAt: '',
      steps: [{ id: 'st1', title: 'Шлем', done: true, price: 12000, createdAt: '' }],
    })
    await db.journal.put({ date: '2026-12-02', text: 'Хороший день', mood: 5, createdAt: '', updatedAt: '' })

    const json = JSON.stringify(await buildBackup())
    expect(json).not.toContain('lastBackupAt')

    await db.habits.clear()
    await db.habitLogs.clear()
    await setSetting('theme', 'light')

    const parsed = parseBackup(json)
    expect(parsed.ok).toBe(true)
    if (!parsed.ok) return
    await restoreBackup(parsed.backup)

    expect(await db.habits.toArray()).toEqual([habit])
    expect(await db.habitLogs.count()).toBe(1)
    expect((await db.tasks.get('t1'))?.title).toBe('Купить молоко')
    expect((await db.workouts.get('w1'))?.exercises[0].sets[0].weight).toBe(60)
    expect((await db.goals.get('g1'))?.steps[0].price).toBe(12000)
    expect((await db.journal.get('2026-12-02'))?.mood).toBe(5)
    expect(await getSetting('theme')).toBe('dark')
    // дата последней копии на этом устройстве сохраняется
    expect(await getSetting('lastBackupAt')).toBe('2026-12-01T00:00:00.000Z')
  })

  it('файл версии 1 (без задач) открывается', () => {
    const r = parseBackup(
      '{"app":"the-app","version":1,"exportedAt":"","data":{"habits":[],"habitLogs":[],"settings":[]}}',
    )
    expect(r.ok).toBe(true)
    if (r.ok) {
      expect(r.backup.data.tasks).toEqual([])
      expect(r.backup.data.workouts).toEqual([])
      expect(r.backup.data.goals).toEqual([])
      expect(r.backup.data.journal).toEqual([])
    }
  })

  it('отклоняет чужие и повреждённые файлы', () => {
    expect(parseBackup('не json').ok).toBe(false)
    expect(parseBackup('{"app":"other"}').ok).toBe(false)
    expect(parseBackup('{"app":"the-app","version":99,"data":{}}').ok).toBe(false)
    expect(
      parseBackup('{"app":"the-app","version":1,"data":{"habits":[{"id":1}],"habitLogs":[],"settings":[]}}').ok,
    ).toBe(false)
  })

  it('напоминание раз в 7 дней', () => {
    const now = new Date('2026-12-10T12:00:00Z')
    const old = '2026-11-01T12:00:00Z'
    // данных нет — не напоминаем
    expect(needsBackupReminder(undefined, undefined, undefined, now)).toBe(false)
    // копий не было, данные появились 2 дня назад — ещё рано
    expect(needsBackupReminder(undefined, undefined, '2026-12-08T12:00:00Z', now)).toBe(false)
    // копий не было, данным больше недели — напоминаем
    expect(needsBackupReminder(undefined, undefined, old, now)).toBe(true)
    expect(needsBackupReminder('2026-12-05T12:00:00Z', undefined, old, now)).toBe(false)
    expect(needsBackupReminder('2026-12-01T12:00:00Z', undefined, old, now)).toBe(true)
    // нажали «Позже» — молчим до указанного времени
    expect(needsBackupReminder('2026-12-01T12:00:00Z', '2026-12-11T00:00:00Z', old, now)).toBe(false)
  })
})
