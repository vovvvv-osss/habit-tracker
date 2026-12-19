import { db, type Setting } from './db'
import { plural } from './dates'
import type { Goal } from './goals'
import type { Habit, HabitLog } from './habits'
import type { JournalEntry } from './journal'
import type { Session, Workout } from './sport'
import type { Task } from './tasks'

export const BACKUP_APP = 'the-app'
/**
 * Версия формата файла. Повышать при изменении структуры данных и добавлять миграцию в parseBackup.
 * 1 — привычки; 2 — + задачи; 3 — + спорт (тренировки и история); 4 — + цели; 5 — + дневник
 */
export const BACKUP_VERSION = 5

/** Эти настройки относятся к самому устройству и в копию не попадают */
const DEVICE_KEYS = ['lastBackupAt', 'backupSnoozeUntil']

export interface Backup {
  app: string
  version: number
  exportedAt: string
  data: {
    habits: Habit[]
    habitLogs: HabitLog[]
    settings: Setting[]
    tasks: Task[]
    workouts: Workout[]
    sessions: Session[]
    goals: Goal[]
    journal: JournalEntry[]
  }
}

export async function buildBackup(): Promise<Backup> {
  const [habits, habitLogs, settings, tasks, workouts, sessions, goals, journal] = await Promise.all([
    db.habits.toArray(),
    db.habitLogs.toArray(),
    db.settings.toArray(),
    db.tasks.toArray(),
    db.workouts.toArray(),
    db.sessions.toArray(),
    db.goals.toArray(),
    db.journal.toArray(),
  ])
  return {
    app: BACKUP_APP,
    version: BACKUP_VERSION,
    exportedAt: new Date().toISOString(),
    data: {
      habits,
      habitLogs,
      settings: settings.filter((s) => !DEVICE_KEYS.includes(s.key)),
      tasks,
      workouts,
      sessions,
      goals,
      journal,
    },
  }
}

export const backupFileName = (b: Backup) => `the-app-backup-${b.exportedAt.slice(0, 10)}.json`

type ParseResult = { ok: true; backup: Backup } | { ok: false; error: string }

const isObj = (x: unknown): x is Record<string, unknown> => typeof x === 'object' && x !== null && !Array.isArray(x)
const DATE_RE = /^\d{4}-\d{2}-\d{2}$/

/** Проверяет файл резервной копии, прежде чем что-либо менять в базе */
export function parseBackup(text: string): ParseResult {
  let raw: unknown
  try {
    raw = JSON.parse(text)
  } catch {
    return { ok: false, error: 'Это не JSON-файл или он повреждён.' }
  }
  if (!isObj(raw) || raw.app !== BACKUP_APP) {
    return { ok: false, error: 'Это не резервная копия The app.' }
  }
  if (typeof raw.version !== 'number' || raw.version < 1) {
    return { ok: false, error: 'Неизвестная версия файла.' }
  }
  if (raw.version > BACKUP_VERSION) {
    return { ok: false, error: 'Файл создан более новой версией приложения. Обновите приложение.' }
  }
  const data = raw.data
  if (!isObj(data) || !Array.isArray(data.habits) || !Array.isArray(data.habitLogs) || !Array.isArray(data.settings)) {
    return { ok: false, error: 'В файле не хватает данных.' }
  }
  const habitsOk = data.habits.every(
    (h) =>
      isObj(h) &&
      typeof h.id === 'string' &&
      typeof h.name === 'string' &&
      typeof h.startDate === 'string' &&
      DATE_RE.test(h.startDate) &&
      Array.isArray(h.schedules) &&
      h.schedules.length > 0,
  )
  const logsOk = data.habitLogs.every(
    (l) =>
      isObj(l) &&
      typeof l.id === 'string' &&
      typeof l.habitId === 'string' &&
      typeof l.date === 'string' &&
      DATE_RE.test(l.date) &&
      typeof l.value === 'number',
  )
  const settingsOk = data.settings.every((s) => isObj(s) && typeof s.key === 'string')
  // Миграция: в версии 1 задач ещё не было
  const tasks = raw.version >= 2 ? data.tasks : []
  const tasksOk =
    Array.isArray(tasks) &&
    tasks.every(
      (t) =>
        isObj(t) &&
        typeof t.id === 'string' &&
        typeof t.title === 'string' &&
        typeof t.date === 'string' &&
        DATE_RE.test(t.date) &&
        typeof t.done === 'boolean',
    )
  // Миграция: в версиях 1–2 спорта ещё не было
  const workouts = raw.version >= 3 ? data.workouts : []
  const sessions = raw.version >= 3 ? data.sessions : []
  const exercisesOk = (list: unknown) =>
    Array.isArray(list) &&
    list.every((e) => isObj(e) && typeof e.id === 'string' && typeof e.name === 'string' && Array.isArray(e.sets))
  const sportOk =
    Array.isArray(workouts) &&
    workouts.every(
      (w) => isObj(w) && typeof w.id === 'string' && typeof w.name === 'string' && exercisesOk(w.exercises),
    ) &&
    Array.isArray(sessions) &&
    sessions.every(
      (x) =>
        isObj(x) &&
        typeof x.id === 'string' &&
        typeof x.workoutId === 'string' &&
        typeof x.date === 'string' &&
        DATE_RE.test(x.date) &&
        exercisesOk(x.exercises),
    )
  // Миграция: в версиях 1–3 целей ещё не было
  const goals = raw.version >= 4 ? data.goals : []
  const goalsOk =
    Array.isArray(goals) &&
    goals.every(
      (g) =>
        isObj(g) &&
        typeof g.id === 'string' &&
        typeof g.title === 'string' &&
        Array.isArray(g.steps) &&
        g.steps.every((s) => isObj(s) && typeof s.id === 'string' && typeof s.title === 'string'),
    )
  // Миграция: в версиях 1–4 дневника ещё не было
  const journal = raw.version >= 5 ? data.journal : []
  const journalOk =
    Array.isArray(journal) &&
    journal.every((j) => isObj(j) && typeof j.date === 'string' && DATE_RE.test(j.date) && typeof j.text === 'string')
  if (!habitsOk || !logsOk || !settingsOk || !tasksOk || !sportOk || !goalsOk || !journalOk) {
    return { ok: false, error: 'Файл повреждён: некоторые записи имеют неверный формат.' }
  }
  const backup = raw as unknown as Backup
  return {
    ok: true,
    backup: {
      ...backup,
      data: {
        ...backup.data,
        tasks: tasks as Task[],
        workouts: workouts as Workout[],
        sessions: sessions as Session[],
        goals: goals as Goal[],
        journal: journal as JournalEntry[],
      },
    },
  }
}

/** Полностью заменяет данные на устройстве данными из копии */
export async function restoreBackup(b: Backup): Promise<void> {
  const tables = [db.habits, db.habitLogs, db.settings, db.tasks, db.workouts, db.sessions, db.goals, db.journal]
  await db.transaction('rw', tables, async () => {
    const keep = await db.settings.where('key').anyOf(DEVICE_KEYS).toArray()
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
    await db.goals.bulkPut(b.data.goals)
    await db.journal.bulkPut(b.data.journal)
    await db.workouts.bulkPut(b.data.workouts)
    await db.sessions.bulkPut(b.data.sessions)
    await db.habits.bulkPut(b.data.habits)
    await db.habitLogs.bulkPut(b.data.habitLogs)
    await db.tasks.bulkPut(b.data.tasks)
    await db.settings.bulkPut(b.data.settings.filter((s) => !DEVICE_KEYS.includes(s.key)))
    await db.settings.bulkPut(keep)
  })
}

/**
 * Напоминать о копии раз в неделю: если с последней копии прошло больше 7 дней.
 * Если копий ещё не было — считаем от момента появления первых данных.
 */
export function needsBackupReminder(
  lastBackupAt: string | undefined,
  snoozeUntil: string | undefined,
  firstDataAt: string | undefined,
  now = new Date(),
): boolean {
  if (!firstDataAt) return false
  if (snoozeUntil && new Date(snoozeUntil) > now) return false
  const since = lastBackupAt ?? firstDataAt
  return now.getTime() - new Date(since).getTime() > 7 * 86_400_000
}

/** «3 привычки, 120 отметок, 5 задач, 3 тренировки в программе, 10 в истории» */
export function summary(b: Backup) {
  const h = b.data.habits.length
  const l = b.data.habitLogs.length
  const t = b.data.tasks.length
  const w = b.data.workouts.length
  const s = b.data.sessions.filter((x) => x.finishedAt).length
  const g = b.data.goals.length
  const j = b.data.journal.length
  return (
    `${h} ${plural(h, ['привычка', 'привычки', 'привычек'])}, ${l} ${plural(l, ['отметка', 'отметки', 'отметок'])}, ` +
    `${t} ${plural(t, ['задача', 'задачи', 'задач'])}, ${w} ${plural(w, ['тренировка', 'тренировки', 'тренировок'])} ` +
    `в программе, ${s} в истории, ${g} ${plural(g, ['цель', 'цели', 'целей'])}, ` +
    `${j} ${plural(j, ['запись', 'записи', 'записей'])} в дневнике`
  )
}
