import 'fake-indexeddb/auto'
import { beforeEach, describe, expect, it } from 'vitest'
import { archiveHabit, moveHabit, saveHabit, setHabitValue, unarchiveHabit } from './actions'
import { addDays } from './dates'
import { db } from './db'
import { computeStreaks, isLogDone, isScheduled, logId, type Habit } from './habits'

const MON = '2026-12-07'

beforeEach(async () => {
  await Promise.all([db.habits.clear(), db.habitLogs.clear()])
})

async function create(name: string, extra: Partial<Parameters<typeof saveHabit>[0]> = {}, day = MON) {
  await saveHabit(
    { name, emoji: '📚', color: '#000', days: [1, 2, 3, 4, 5, 6, 7], type: 'check', target: 1, unit: '', ...extra },
    undefined,
    day,
  )
  return (await db.habits.toArray()).find((h) => h.name === name) as Habit
}

describe('количественные привычки', () => {
  it('выполнена, когда достигнута цель', async () => {
    const h = await create('Чтение', { type: 'count', target: 20, unit: 'страниц' })
    await setHabitValue(h, MON, 12)
    let log = await db.habitLogs.get(logId(h.id, MON))
    expect(log && isLogDone(log)).toBe(false)
    await setHabitValue(h, MON, 20)
    log = await db.habitLogs.get(logId(h.id, MON))
    expect(log && isLogDone(log)).toBe(true)
  })

  it('ноль удаляет запись', async () => {
    const h = await create('Чтение', { type: 'count', target: 20 })
    await setHabitValue(h, MON, 5)
    await setHabitValue(h, MON, 0)
    expect(await db.habitLogs.count()).toBe(0)
  })

  it('новая цель меняет только сегодняшний день', async () => {
    const h = await create('Чтение', { type: 'count', target: 20 })
    const tue = addDays(MON, 1)
    await setHabitValue(h, MON, 20)
    await setHabitValue(h, tue, 20)
    await saveHabit(
      { name: 'Чтение', emoji: '📚', color: '#000', days: [1, 2, 3, 4, 5, 6, 7], type: 'count', target: 30, unit: '' },
      h,
      tue,
    )
    const mon = await db.habitLogs.get(logId(h.id, MON))
    const today = await db.habitLogs.get(logId(h.id, tue))
    expect(mon && isLogDone(mon)).toBe(true) // вчера цель была 20 — выполнено
    expect(today && isLogDone(today)).toBe(false) // сегодня цель 30 — ещё нет
  })
})

describe('архив', () => {
  it('время в архиве не обнуляет серию, после возврата расписание прежнее', async () => {
    let h = await create('Вода')
    for (let i = 0; i < 3; i++)
      await db.habitLogs.put({
        id: logId(h.id, addDays(MON, i)),
        habitId: h.id,
        date: addDays(MON, i),
        value: 1,
        target: 1,
      })
    await archiveHabit(h, addDays(MON, 3))
    h = (await db.habits.get(h.id))!
    expect(h.archived).toBe(true)
    expect(isScheduled(h, addDays(MON, 5))).toBe(false)

    await unarchiveHabit(h, addDays(MON, 7))
    h = (await db.habits.get(h.id))!
    expect(h.archived).toBe(false)
    expect(isScheduled(h, addDays(MON, 7))).toBe(true)
    const done = new Set([MON, addDays(MON, 1), addDays(MON, 2)])
    expect(computeStreaks(h, done, addDays(MON, 7)).current).toBe(3)
  })
})

describe('порядок', () => {
  it('стрелка вверх меняет местами соседей', async () => {
    await create('А')
    await create('Б')
    await create('В')
    const list = await db.habits.orderBy('order').toArray()
    await moveHabit(list, 2, -1)
    const names = (await db.habits.orderBy('order').toArray()).map((h) => h.name)
    expect(names).toEqual(['А', 'В', 'Б'])
  })
})
