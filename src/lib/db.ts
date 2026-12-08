import Dexie, { type EntityTable } from 'dexie'
import type { Habit, HabitLog } from './habits'

export interface Setting {
  key: string
  value: unknown
}

export type AppDB = Dexie & {
  habits: EntityTable<Habit, 'id'>
  habitLogs: EntityTable<HabitLog, 'id'>
  settings: EntityTable<Setting, 'key'>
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
