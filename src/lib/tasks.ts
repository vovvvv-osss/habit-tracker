import { db, newId } from './db'
import type { DateKey } from './dates'

export interface Task {
  id: string
  title: string
  /** На какой день задача запланирована */
  date: DateKey
  done: boolean
  /** В какой день задачу отметили выполненной */
  doneDate?: DateKey
  createdAt: string
}

/**
 * Задачи, которые видны в день `day`:
 * запланированные на этот день, невыполненные с прошлых дней (перенос) и выполненные в этот день.
 */
export function tasksForDay(tasks: Task[], day: DateKey): Task[] {
  return tasks
    .filter((t) => t.date === day || (!t.done && t.date < day) || (t.done && t.doneDate === day))
    .sort((a, b) => (a.date === b.date ? a.createdAt.localeCompare(b.createdAt) : a.date.localeCompare(b.date)))
}

/** Перенесена ли задача с прошлого дня */
export const isCarried = (t: Task, day: DateKey) => t.date < day

/** Запланированные на будущие дни и ещё не выполненные */
export function upcomingTasks(tasks: Task[], day: DateKey): Task[] {
  return tasks
    .filter((t) => t.date > day && !t.done)
    .sort((a, b) => (a.date === b.date ? a.createdAt.localeCompare(b.createdAt) : a.date.localeCompare(b.date)))
}

export async function addTask(title: string, date: DateKey): Promise<void> {
  await db.tasks.add({ id: newId(), title, date, done: false, createdAt: new Date().toISOString() })
}

export async function updateTask(t: Task, changes: { title: string; date: DateKey }): Promise<void> {
  await db.tasks.put({ ...t, ...changes })
}

export async function toggleTask(t: Task, today: DateKey): Promise<void> {
  if (t.done) {
    const rest = { ...t, done: false }
    delete rest.doneDate
    await db.tasks.put(rest)
  } else {
    await db.tasks.put({ ...t, done: true, doneDate: today })
  }
}

export async function deleteTask(id: string): Promise<void> {
  await db.tasks.delete(id)
}
