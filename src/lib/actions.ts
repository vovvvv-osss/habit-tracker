import { db, newId } from './db'
import { logId, withSchedule, type Habit } from './habits'
import type { DateKey } from './dates'

/** Отметить или снять отметку привычки за день */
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

export interface HabitDraft {
  name: string
  emoji: string
  color: string
  days: number[]
}

export async function saveHabit(draft: HabitDraft, existing: Habit | undefined, today: DateKey): Promise<void> {
  if (existing) {
    await db.habits.update(existing.id, {
      name: draft.name,
      emoji: draft.emoji,
      color: draft.color,
      schedules: withSchedule(existing.schedules, draft.days, today),
    })
    return
  }
  const last = await db.habits.orderBy('order').last()
  await db.habits.add({
    id: newId(),
    name: draft.name,
    emoji: draft.emoji,
    color: draft.color,
    type: 'check',
    target: 1,
    unit: '',
    schedules: [{ from: today, days: [...draft.days].sort((a, b) => a - b) }],
    order: (last?.order ?? -1) + 1,
    archived: false,
    createdAt: new Date().toISOString(),
    startDate: today,
  })
}

/** Удаляет привычку вместе со всей историей отметок */
export async function deleteHabit(id: string): Promise<void> {
  await db.transaction('rw', db.habits, db.habitLogs, async () => {
    await db.habitLogs.where('habitId').equals(id).delete()
    await db.habits.delete(id)
  })
}
