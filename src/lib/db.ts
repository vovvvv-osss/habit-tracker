import Dexie, { type EntityTable } from 'dexie'
import type { Goal } from './goals'
import type { Habit, HabitLog } from './habits'
import type { JournalEntry } from './journal'
import type { Session, Workout } from './sport'
import type { Task } from './tasks'

export interface Setting {
  key: string
  value: unknown
}

export type AppDB = Dexie & {
  habits: EntityTable<Habit, 'id'>
  habitLogs: EntityTable<HabitLog, 'id'>
  settings: EntityTable<Setting, 'key'>
  tasks: EntityTable<Task, 'id'>
  workouts: EntityTable<Workout, 'id'>
  sessions: EntityTable<Session, 'id'>
  goals: EntityTable<Goal, 'id'>
  journal: EntityTable<JournalEntry, 'date'>
}

/**
 * База данных на устройстве (IndexedDB).
 * Меняя структуру, добавляйте новую версию db.version(N) — старые данные при этом сохраняются.
 */
export const db = new Dexie('the-app') as AppDB

db.version(1).stores({
  habits: 'id, order',
  habitLogs: 'id, habitId, date',
  settings: 'key',
})

// Этап 3: задачи на день
db.version(2).stores({
  tasks: 'id, date',
})

// Этап 4: спорт — тренировки программы и проведённые тренировки
db.version(3).stores({
  workouts: 'id, order',
  sessions: 'id, workoutId, date',
})

// Цели с шагами (шаги хранятся внутри цели)
db.version(4).stores({
  goals: 'id, order',
})

// Дневник: одна запись на день, ключ — дата
db.version(5).stores({
  journal: 'date',
})

export async function getSetting<T>(key: string): Promise<T | undefined> {
  return (await db.settings.get(key))?.value as T | undefined
}

export async function setSetting(key: string, value: unknown): Promise<void> {
  await db.settings.put({ key, value })
}

export const newId = () =>
  typeof crypto !== 'undefined' && 'randomUUID' in crypto
    ? crypto.randomUUID()
    : Date.now().toString(36) + Math.random().toString(36).slice(2)
