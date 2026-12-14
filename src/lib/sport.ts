import { db, newId } from './db'
import type { DateKey } from './dates'

/** Вес (кг, может быть пустым — свой вес) и повторы */
export interface Values {
  weight: number | null
  reps: number | null
}

/** Подход. В суперсете extra[k] — значения k-го упражнения-партнёра */
export interface WSet extends Values {
  id: string
  /** Отмечен ли подход во время тренировки (одна галочка на весь суперсет) */
  done?: boolean
  extra?: Values[]
}

/** Упражнение-партнёр в суперсете */
export interface Partner {
  id: string
  name: string
}

/**
 * Упражнение. Если есть partners — это суперсет: сначала основное упражнение,
 * сразу за ним партнёры (не больше двух: всего до трёх упражнений).
 */
export interface Exercise {
  id: string
  name: string
  sets: WSet[]
  partners?: Partner[]
}

/** Всего упражнений в суперсете — не больше */
export const SUPERSET_MAX = 3

const EMPTY: Values = { weight: null, reps: null }

/** Значения k-го упражнения подхода: 0 — основное, 1.. — партнёры */
export const partValues = (s: WSet, k: number): Values =>
  k === 0 ? { weight: s.weight, reps: s.reps } : (s.extra?.[k - 1] ?? EMPTY)

/** Все упражнения суперсета по порядку (для обычного упражнения — одно) */
export const parts = (e: Exercise): Partner[] => [{ id: e.id, name: e.name }, ...(e.partners ?? [])]

/** «Жим лёжа + Разводка» */
export const exerciseTitle = (e: Exercise) =>
  parts(e)
    .map((p) => p.name)
    .join(' + ')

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

/** Новый подход: значения копируются из from (если есть), для каждого партнёра — свои */
export const newSet = (from?: WSet, partners = 0): WSet => {
  const set: WSet = { id: newId(), weight: from?.weight ?? null, reps: from?.reps ?? null }
  if (partners) set.extra = Array.from({ length: partners }, (_, k) => ({ ...(from?.extra?.[k] ?? EMPTY) }))
  return set
}

/** «62,5» → 62.5; пусто или не число → null */
export function parseNum(text: string): number | null {
  const t = text.trim().replace(',', '.')
  if (!t) return null
  const n = Number(t)
  return Number.isFinite(n) && n >= 0 ? Math.round(n * 100) / 100 : null
}

/** Число для поля ввода: 62.5 → «62,5» */
export const numText = (n: number | null) => (n === null ? '' : String(n).replace('.', ','))

const valuesLabel = (v: Values) => `${v.weight === null ? '' : numText(v.weight)}×${v.reps ?? '—'}`

/** «60×10», без веса — «×10», суперсет — «60×10 + 14×12» */
export const setLabel = (s: WSet, partners = 0) =>
  Array.from({ length: partners + 1 }, (_, k) => valuesLabel(partValues(s, k))).join(' + ')

/** Подписи всех подходов упражнения: «60×10 · 60×8» */
export const setsLabel = (e: Exercise) => e.sets.map((s) => setLabel(s, e.partners?.length ?? 0)).join(' · ')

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
      ...(e.partners?.length ? { partners: e.partners.map((p) => ({ ...p })) } : {}),
      sets: e.sets.map((s) => ({ ...newSet(s, e.partners?.length ?? 0), done: false })),
    })),
  }
}

/**
 * Программа после тренировки: у упражнений программы веса, повторы и число подходов
 * берутся из этой тренировки. Упражнения, убранные «только сегодня», остаются как были.
 * В суперсетах значения берутся только для партнёров из программы; партнёр, убранный
 * «только сегодня», сохраняет прежние значения, а добавленный «только сегодня» в программу не попадает.
 */
export function workoutAfterSession(w: Workout, s: Session): Workout {
  const byId = new Map(s.exercises.filter((e) => e.inProgram).map((e) => [e.id, e]))
  return {
    ...w,
    exercises: w.exercises.map((e) => {
      const se = byId.get(e.id)
      if (!se) return e
      const tp = e.partners ?? []
      const sp = se.partners ?? []
      const sets = se.sets.map((x, i): WSet => {
        const set: WSet = { id: newId(), weight: x.weight, reps: x.reps }
        if (tp.length) {
          const old = e.sets[i] ?? e.sets.at(-1)
          set.extra = tp.map((p, k) => {
            const j = sp.findIndex((q) => q.id === p.id)
            return { ...(j >= 0 ? partValues(x, j + 1) : (old?.extra?.[k] ?? EMPTY)) }
          })
        }
        return set
      })
      return { ...e, sets }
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
    // упражнение может быть и основным, и партнёром в суперсете
    const all: WSet[] = []
    for (const e of s.exercises)
      parts(e).forEach((p, k) => {
        if (p.id === ex.id || sameName(p.name, ex.name))
          for (const x of e.sets) all.push({ id: x.id, ...partValues(x, k), done: x.done })
      })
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

/** Добавить упражнение в суперсет во время тренировки: только сегодня или ещё и в программу */
export async function addSessionPartner(s: Session, exId: string, name: string, toProgram: boolean): Promise<void> {
  const partner = { id: newId(), name }
  const inProgram = s.exercises.find((e) => e.id === exId)?.inProgram
  await db.transaction('rw', db.workouts, db.sessions, async () => {
    await mutateSession(s.id, (x) => ({ ...x, exercises: editSets.addPartner(x.exercises, exId, partner) }))
    if (toProgram && inProgram)
      await mutateWorkout(s.workoutId, (w) => ({ ...w, exercises: editSets.addPartner(w.exercises, exId, partner) }))
  })
}

/** Убрать упражнение из суперсета во время тренировки: только сегодня или ещё и из программы */
export async function removeSessionPartner(
  s: Session,
  exId: string,
  partnerId: string,
  fromProgram: boolean,
): Promise<void> {
  await db.transaction('rw', db.workouts, db.sessions, async () => {
    await mutateSession(s.id, (x) => ({ ...x, exercises: editSets.removePartner(x.exercises, exId, partnerId) }))
    if (fromProgram)
      await mutateWorkout(s.workoutId, (w) => ({
        ...w,
        exercises: editSets.removePartner(w.exercises, exId, partnerId),
      }))
  })
}

/** Изменения внутри списка упражнений (общие для программы и тренировки) */
export const editSets = {
  update<T extends Exercise>(list: T[], exId: string, setId: string, patch: Partial<WSet>): T[] {
    return list.map((e) =>
      e.id === exId ? { ...e, sets: e.sets.map((s) => (s.id === setId ? { ...s, ...patch } : s)) } : e,
    )
  },
  /** Изменить значения k-го упражнения подхода (0 — основное, 1.. — партнёры) или галочку */
  updatePart<T extends Exercise>(list: T[], exId: string, setId: string, k: number, patch: Partial<Values>): T[] {
    return list.map((e) => {
      if (e.id !== exId) return e
      const n = e.partners?.length ?? 0
      return {
        ...e,
        sets: e.sets.map((s) => {
          if (s.id !== setId) return s
          if (k === 0) return { ...s, ...patch }
          const extra = Array.from({ length: n }, (_, i) => ({ ...(s.extra?.[i] ?? EMPTY) }))
          extra[k - 1] = { ...extra[k - 1], ...patch }
          return { ...s, extra }
        }),
      }
    })
  },
  add<T extends Exercise>(list: T[], exId: string, withDone: boolean): T[] {
    return list.map((e) => {
      if (e.id !== exId) return e
      const set = newSet(e.sets.at(-1), e.partners?.length ?? 0)
      return { ...e, sets: [...e.sets, withDone ? { ...set, done: false } : set] }
    })
  },
  /** Добавить упражнение в суперсет (у всех подходов появляются пустые значения для него) */
  addPartner<T extends Exercise>(list: T[], exId: string, partner: Partner): T[] {
    return list.map((e) => {
      if (e.id !== exId || parts(e).length >= SUPERSET_MAX) return e
      const n = e.partners?.length ?? 0
      return {
        ...e,
        partners: [...(e.partners ?? []), partner],
        sets: e.sets.map((s) => ({
          ...s,
          extra: [...Array.from({ length: n }, (_, i) => ({ ...(s.extra?.[i] ?? EMPTY) })), { ...EMPTY }],
        })),
      }
    })
  },
  /** Убрать упражнение из суперсета */
  removePartner<T extends Exercise>(list: T[], exId: string, partnerId: string): T[] {
    return list.map((e) => {
      const k = e.id === exId ? (e.partners ?? []).findIndex((p) => p.id === partnerId) : -1
      if (k < 0) return e
      const partners = e.partners!.filter((_, i) => i !== k)
      const sets = e.sets.map((s) => {
        const { extra, ...rest } = s
        const left = (extra ?? []).filter((_, i) => i !== k)
        return partners.length ? { ...rest, extra: left } : rest
      })
      if (partners.length) return { ...e, partners, sets }
      const { partners: _drop, ...plain } = e
      void _drop
      return { ...plain, sets } as T
    })
  },
  /** Переименовать основное упражнение или партнёра по id */
  renamePart<T extends Exercise>(list: T[], exId: string, partId: string, name: string): T[] {
    return list.map((e) => {
      if (e.id !== exId) return e
      if (partId === e.id) return { ...e, name }
      return { ...e, partners: (e.partners ?? []).map((p) => (p.id === partId ? { ...p, name } : p)) }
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
