import { db, newId } from './db'
import { lastActiveDays, logId, withSchedule, type Habit } from './habits'
import type { DateKey } from './dates'

/** Отметить или снять отметку привычки «да/нет» за день */
export async function toggleHabit(h: Habit, date: DateKey): Promise<boolean> {
  const id = logId(h.id, date)
  const existing = await db.habitLogs.get(id)
  if (existing) {
    await db.habitLogs.delete(id)
    return false
  }
  await db.habitLogs.put({ id, habitId: h.id, date, value: h.target, target: h.target })
  return true
}

/** Записать значение количественной привычки за день (0 — удалить запись) */
export async function setHabitValue(h: Habit, date: DateKey, value: number): Promise<void> {
  const id = logId(h.id, date)
  const v = Math.max(0, Math.round(value * 100) / 100)
  if (v === 0) {
    await db.habitLogs.delete(id)
    return
  }
  await db.habitLogs.put({ id, habitId: h.id, date, value: v, target: h.target })
}

export interface HabitDraft {
  name: string
  emoji: string
  color: string
  days: number[]
  type: 'check' | 'count'
  target: number
  unit: string
}

export async function saveHabit(draft: HabitDraft, existing: Habit | undefined, today: DateKey): Promise<void> {
  const target = draft.type === 'check' ? 1 : draft.target
  const unit = draft.type === 'check' ? '' : draft.unit
  if (existing) {
    await db.transaction('rw', db.habits, db.habitLogs, async () => {
      await db.habits.update(existing.id, {
        name: draft.name,
        emoji: draft.emoji,
        color: draft.color,
        type: draft.type,
        target,
        unit,
        schedules: withSchedule(existing.schedules, draft.days, today),
      })
      // Новая цель действует с сегодняшнего дня: сегодняшняя запись пересчитывается, прошлые — нет
      const log = await db.habitLogs.get(logId(existing.id, today))
      if (log && log.target !== target) {
        await db.habitLogs.update(log.id, { target, value: draft.type === 'check' ? 1 : log.value })
      }
    })
    return
  }
  const last = await db.habits.orderBy('order').last()
  await db.habits.add({
    id: newId(),
    name: draft.name,
    emoji: draft.emoji,
    color: draft.color,
    type: draft.type,
    target,
    unit,
    schedules: [{ from: today, days: [...draft.days].sort((a, b) => a - b) }],
    order: (last?.order ?? -1) + 1,
    archived: false,
    createdAt: new Date().toISOString(),
    startDate: today,
  })
}

/**
 * Архив = пауза: с сегодняшнего дня у привычки нет запланированных дней,
 * поэтому время в архиве не портит ни серию, ни проценты. История сохраняется.
 */
export async function archiveHabit(h: Habit, today: DateKey): Promise<void> {
  await db.habits.update(h.id, { archived: true, schedules: withSchedule(h.schedules, [], today) })
}

export async function unarchiveHabit(h: Habit, today: DateKey): Promise<void> {
  const last = await db.habits.orderBy('order').last()
  await db.habits.update(h.id, {
    archived: false,
    schedules: withSchedule(h.schedules, lastActiveDays(h), today),
    order: (last?.order ?? -1) + 1,
  })
}

/** Сдвинуть привычку на одну позицию вверх (-1) или вниз (+1) среди переданного списка */
export async function moveHabit(list: Habit[], index: number, dir: -1 | 1): Promise<void> {
  const j = index + dir
  if (j < 0 || j >= list.length) return
  const next = [...list]
  ;[next[index], next[j]] = [next[j], next[index]]
  await db.transaction('rw', db.habits, async () => {
    await Promise.all(next.map((h, i) => db.habits.update(h.id, { order: i })))
  })
}

/** Удаляет привычку вместе со всей историей отметок */
export async function deleteHabit(id: string): Promise<void> {
  await db.transaction('rw', db.habits, db.habitLogs, async () => {
    await db.habitLogs.where('habitId').equals(id).delete()
    await db.habits.delete(id)
  })
}
