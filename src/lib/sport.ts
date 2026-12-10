import { db, newId } from './db'
import type { DateKey } from './dates'

/** Подход: вес (кг, может быть пустым — свой вес) и повторы */
export interface WSet {
  id: string
  weight: number | null
  reps: number | null
  /** Отмечен ли подход во время тренировки */
  done?: boolean
}

export interface Exercise {
  id: string
  name: string
  sets: WSet[]
}

/** Тренировка из программы (шаблон). Веса и повторы = значения с прошлого раза */
export interface Workout {
  id: string
  name: string
  order: number
  exercises: Exercise[]
  createdAt: string
}

export interface SessionExercise extends Exercise {
  /** Есть ли упражнение в программе (false — добавлено «только сегодня») */
  inProgram: boolean
}

/** Проведённая (или идущая) тренировка */
export interface Session {
  id: string
  workoutId: string
  name: string
  date: DateKey
  startedAt: string
  /** Нет значения — тренировка ещё идёт */
  finishedAt?: string
  exercises: SessionExercise[]
}

export const newSet = (from?: WSet): WSet => ({ id: newId(), weight: from?.weight ?? null, reps: from?.reps ?? null })

/** «62,5» → 62.5; пусто или не число → null */
export function parseNum(text: string): number | null {
  const t = text.trim().replace(',', '.')
  if (!t) return null
  const n = Number(t)
  return Number.isFinite(n) && n >= 0 ? Math.round(n * 100) / 100 : null
}

/** Число для поля ввода: 62.5 → «62,5» */
export const numText = (n: number | null) => (n === null ? '' : String(n).replace('.', ','))

/** «60×10», для упражнений без веса — «×10» */
export const setLabel = (s: WSet) => `${s.weight === null ? '' : numText(s.weight)}×${s.reps ?? '—'}`

export const countSets = (exercises: Exercise[]) => {
  let done = 0
  let total = 0
  for (const e of exercises)
    for (const s of e.sets) {
      total++
      if (s.done) done++
    }
  return { done, total }
}

/** Новая тренировка по программе: упражнения и значения с прошлого раза, подходы не отмечены */
export function sessionFromWorkout(w: Workout, date: DateKey, now: string): Session {
  return {
    id: newId(),
    workoutId: w.id,
    name: w.name,
    date,
    startedAt: now,
    exercises: w.exercises.map((e) => ({
      id: e.id,
      name: e.name,
      inProgram: true,
      sets: e.sets.map((s) => ({ id: newId(), weight: s.weight, reps: s.reps, done: false })),
    })),
  }
}

/**
 * Программа после тренировки: у упражнений программы веса, повторы и число подходов
 * берутся из этой тренировки. Упражнения, убранные «только сегодня», остаются как были.
 */
export function workoutAfterSession(w: Workout, s: Session): Workout {
  const byId = new Map(s.exercises.filter((e) => e.inProgram).map((e) => [e.id, e]))
  return {
    ...w,
    exercises: w.exercises.map((e) => {
      const se = byId.get(e.id)
      return se ? { ...e, sets: se.sets.map((x) => ({ id: newId(), weight: x.weight, reps: x.reps })) } : e
    }),
  }
}

/** Длительность тренировки: «52 мин», «1 ч 5 мин» */
export function duration(s: Session): string {
  if (!s.finishedAt) return ''
  const min = Math.max(1, Math.round((Date.parse(s.finishedAt) - Date.parse(s.startedAt)) / 60_000))
  return min >= 60 ? `${Math.floor(min / 60)} ч ${min % 60} мин` : `${min} мин`
}

// ---------- Прогресс по упражнению ----------

export interface ProgressPoint {
  sessionId: string
  date: DateKey
  startedAt: string
  /** Максимальный вес (кг) или максимум повторов — см. metric */
  value: number
  /** Сделанные подходы (если галочек не было — все подходы с числами) */
  sets: WSet[]
}

/** Одинаковые названия: без учёта регистра, пробелов по краям и «ё/е» */
const sameName = (a: string, b: string) => {
  const n = (s: string) => s.trim().toLowerCase().replace(/ё/g, 'е')
  return n(a) === n(b)
}

/**
 * История упражнения по завершённым тренировкам.
 * Упражнение находится по id (переживает переименование) или по такому же названию
 * (например, присед и в понедельник, и в пятницу).
 * Метрика — максимальный вес; если вес нигде не указан — максимум повторов.
 */
export function exerciseHistory(
  sessions: Session[],
  ex: { id: string; name: string },
): { metric: 'weight' | 'reps'; points: ProgressPoint[] } {
  const rows: { s: Session; sets: WSet[] }[] = []
  for (const s of [...sessions].filter((x) => x.finishedAt).sort((a, b) => a.startedAt.localeCompare(b.startedAt))) {
    const all = s.exercises.filter((e) => e.id === ex.id || sameName(e.name, ex.name)).flatMap((e) => e.sets)
    const done = all.filter((x) => x.done)
    const sets = (done.length ? done : all).filter((x) => x.weight !== null || x.reps !== null)
    if (sets.length) rows.push({ s, sets })
  }
  const metric = rows.some((r) => r.sets.some((x) => (x.weight ?? 0) > 0)) ? 'weight' : 'reps'
  const points: ProgressPoint[] = []
  for (const { s, sets } of rows) {
    const vals = sets
      .map((x) => (metric === 'weight' ? x.weight : x.reps))
      .filter((v): v is number => v !== null && v > 0)
    if (vals.length)
      points.push({ sessionId: s.id, date: s.date, startedAt: s.startedAt, value: Math.max(...vals), sets })
  }
  return { metric, points }
}

// ---------- Изменения в базе ----------

export async function createWorkout(name: string): Promise<string> {
  const last = await db.workouts.orderBy('order').last()
  const id = newId()
  await db.workouts.add({
    id,
    name,
    order: (last?.order ?? -1) + 1,
    exercises: [],
    createdAt: new Date().toISOString(),
  })
  return id
}

/** Удаляет тренировку из программы вместе с её историей */
export async function deleteWorkout(id: string): Promise<void> {
  await db.transaction('rw', db.workouts, db.sessions, async () => {
    await db.sessions.where('workoutId').equals(id).delete()
    await db.workouts.delete(id)
  })
}

/** Прочитать, изменить и сохранить тренировку программы одной операцией */
export async function mutateWorkout(id: string, fn: (w: Workout) => Workout): Promise<void> {
  await db.transaction('rw', db.workouts, async () => {
    const w = await db.workouts.get(id)
    if (w) await db.workouts.put(fn(structuredClone(w)))
  })
}

export async function mutateSession(id: string, fn: (s: Session) => Session): Promise<void> {
  await db.transaction('rw', db.sessions, async () => {
    const s = await db.sessions.get(id)
    if (s) await db.sessions.put(fn(structuredClone(s)))
  })
}

export async function startSession(w: Workout, today: DateKey): Promise<void> {
  await db.sessions.add(sessionFromWorkout(w, today, new Date().toISOString()))
}

/** Завершить: тренировка уходит в историю, значения становятся основой следующего раза */
export async function finishSession(s: Session): Promise<void> {
  await db.transaction('rw', db.workouts, db.sessions, async () => {
    const w = await db.workouts.get(s.workoutId)
    if (w) await db.workouts.put(workoutAfterSession(w, s))
    await db.sessions.update(s.id, { finishedAt: new Date().toISOString() })
  })
}

export async function cancelSession(id: string): Promise<void> {
  await db.sessions.delete(id)
}

/** Добавить упражнение во время тренировки: только сегодня или ещё и в программу */
export async function addSessionExercise(s: Session, name: string, toProgram: boolean): Promise<void> {
  const id = newId()
  await db.transaction('rw', db.workouts, db.sessions, async () => {
    await mutateSession(s.id, (x) => ({
      ...x,
      exercises: [...x.exercises, { id, name, inProgram: toProgram, sets: [{ ...newSet(), done: false }] }],
    }))
    if (toProgram)
      await mutateWorkout(s.workoutId, (w) => ({ ...w, exercises: [...w.exercises, { id, name, sets: [newSet()] }] }))
  })
}

/** Убрать упражнение во время тренировки: только сегодня или ещё и из программы */
export async function removeSessionExercise(s: Session, exerciseId: string, fromProgram: boolean): Promise<void> {
  await db.transaction('rw', db.workouts, db.sessions, async () => {
    await mutateSession(s.id, (x) => ({ ...x, exercises: x.exercises.filter((e) => e.id !== exerciseId) }))
    if (fromProgram)
      await mutateWorkout(s.workoutId, (w) => ({ ...w, exercises: w.exercises.filter((e) => e.id !== exerciseId) }))
  })
}

/** Изменения внутри списка упражнений (общие для программы и тренировки) */
export const editSets = {
  update<T extends Exercise>(list: T[], exId: string, setId: string, patch: Partial<WSet>): T[] {
    return list.map((e) =>
      e.id === exId ? { ...e, sets: e.sets.map((s) => (s.id === setId ? { ...s, ...patch } : s)) } : e,
    )
  },
  add<T extends Exercise>(list: T[], exId: string, withDone: boolean): T[] {
    return list.map((e) => {
      if (e.id !== exId) return e
      const set = newSet(e.sets.at(-1))
      return { ...e, sets: [...e.sets, withDone ? { ...set, done: false } : set] }
    })
  },
  remove<T extends Exercise>(list: T[], exId: string, setId: string): T[] {
    return list.map((e) => (e.id === exId ? { ...e, sets: e.sets.filter((s) => s.id !== setId) } : e))
  },
  rename<T extends Exercise>(list: T[], exId: string, name: string): T[] {
    return list.map((e) => (e.id === exId ? { ...e, name } : e))
  },
  /** Сдвинуть упражнение вверх (-1) или вниз (+1) */
  move<T extends Exercise>(list: T[], index: number, dir: -1 | 1): T[] {
    const j = index + dir
    if (j < 0 || j >= list.length) return list
    const next = [...list]
    ;[next[index], next[j]] = [next[j], next[index]]
    return next
  },
}
