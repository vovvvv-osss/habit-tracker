import { useEffect, useMemo, useState } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { db, setSetting } from './db'
import { todayKey, type DateKey } from './dates'
import { achievements, computeXp, levelFor } from './game'
import type { Goal } from './goals'
import { isLogDone, type Habit, type HabitLog } from './habits'
import type { Task } from './tasks'

/** Текущая дата; обновляется после полуночи и при возвращении в приложение */
export function useToday(): DateKey {
  const [today, setToday] = useState(todayKey)
  useEffect(() => {
    const update = () => setToday(todayKey())
    const timer = setInterval(update, 30_000)
    document.addEventListener('visibilitychange', update)
    window.addEventListener('focus', update)
    return () => {
      clearInterval(timer)
      document.removeEventListener('visibilitychange', update)
      window.removeEventListener('focus', update)
    }
  }, [])
  return today
}

export interface HabitsData {
  /** Активные привычки по порядку */
  habits: Habit[]
  archived: Habit[]
  /** Записи по привычкам: habitId → (дата → запись) */
  logs: Map<string, Map<DateKey, HabitLog>>
  /** Для каждой привычки — множество выполненных дат */
  done: Map<string, Set<DateKey>>
}

export function useHabitsData(): HabitsData | undefined {
  const habits = useLiveQuery(() => db.habits.orderBy('order').toArray(), [])
  const logs = useLiveQuery(() => db.habitLogs.toArray(), [])
  return useMemo(() => {
    if (!habits || !logs) return undefined
    const byHabit = new Map<string, Map<DateKey, HabitLog>>()
    const done = new Map<string, Set<DateKey>>()
    for (const l of logs) {
      let m = byHabit.get(l.habitId)
      if (!m) byHabit.set(l.habitId, (m = new Map()))
      m.set(l.date, l)
      if (!isLogDone(l)) continue
      let s = done.get(l.habitId)
      if (!s) done.set(l.habitId, (s = new Set()))
      s.add(l.date)
    }
    return {
      habits: habits.filter((h) => !h.archived),
      archived: habits.filter((h) => h.archived),
      logs: byHabit,
      done,
    }
  }, [habits, logs])
}

/** Все цели (обновляется само при изменениях) */
export function useGoals(): Goal[] | undefined {
  return useLiveQuery(() => db.goals.toArray(), [])
}

/** Все задачи (обновляется само при изменениях) */
export function useTasks(): Task[] | undefined {
  return useLiveQuery(() => db.tasks.toArray(), [])
}

/** Значение настройки из базы (undefined, пока грузится) */
export function useSetting<T>(key: string): { loaded: boolean; value: T | undefined } {
  const row = useLiveQuery(async () => ({ v: (await db.settings.get(key))?.value }), [key])
  return { loaded: row !== undefined, value: row?.v as T | undefined }
}

export type ThemeMode = 'system' | 'light' | 'dark'

export function useTheme(): [ThemeMode, (m: ThemeMode) => void] {
  const { value } = useSetting<ThemeMode>('theme')
  const mode: ThemeMode = value ?? 'system'
  useEffect(() => {
    const mq = matchMedia('(prefers-color-scheme: dark)')
    const apply = () => {
      const dark = mode === 'dark' || (mode === 'system' && mq.matches)
      document.documentElement.classList.toggle('dark', dark)
      document.querySelector('meta[name="theme-color"]')?.setAttribute('content', dark ? '#000000' : '#F2F3F7')
    }
    apply()
    try {
      localStorage.setItem('theme', mode)
    } catch {
      /* localStorage может быть недоступен */
    }
    mq.addEventListener('change', apply)
    return () => mq.removeEventListener('change', apply)
  }, [mode])
  return [mode, (m) => void setSetting('theme', m)]
}

export type PersistStatus = 'checking' | 'persisted' | 'not-persisted' | 'unsupported'

/** Просит браузер не удалять данные приложения */
export function usePersistentStorage(): PersistStatus {
  const supported = !!navigator.storage?.persist && !!navigator.storage?.persisted
  const [status, setStatus] = useState<PersistStatus>(supported ? 'checking' : 'unsupported')
  useEffect(() => {
    const s = navigator.storage
    if (!supported) return
    s.persisted()
      .then((ok) => (ok ? true : s.persist()))
      .then((ok) => setStatus(ok ? 'persisted' : 'not-persisted'))
      .catch(() => setStatus('not-persisted'))
  }, [supported])
  return status
}

/** Открыто ли как установленное приложение (с экрана «Домой») */
export function isStandalone(): boolean {
  return (
    matchMedia('(display-mode: standalone)').matches ||
    (navigator as Navigator & { standalone?: boolean }).standalone === true
  )
}

/** Опыт, уровень и достижения — пересчитываются сами при любой отметке */
export function useGame(today: DateKey) {
  const data = useHabitsData()
  const tasks = useTasks()
  const goals = useGoals()
  const sessions = useLiveQuery(() => db.sessions.toArray(), [])
  const journal = useLiveQuery(() => db.journal.toArray(), [])
  return useMemo(() => {
    if (!data || !tasks || !goals || !sessions || !journal) return undefined
    const input = {
      habits: [...data.habits, ...data.archived],
      done: data.done,
      tasks,
      goals,
      sessions,
      journal,
      today,
    }
    const xp = computeXp(input)
    const level = levelFor(xp.total)
    return { xp, level, achievements: achievements(input, level.level) }
  }, [data, tasks, goals, sessions, journal, today])
}

/** Когда в приложении появились первые данные — для напоминания о резервной копии */
export function useFirstDataAt(): { loaded: boolean; value: string | undefined } {
  const v = useLiveQuery(async () => {
    const lists = await Promise.all([
      db.habits.toArray(),
      db.tasks.toArray(),
      db.goals.toArray(),
      db.workouts.toArray(),
      db.journal.toArray(),
    ])
    const dates = lists
      .flat()
      .map((x) => x.createdAt)
      .filter(Boolean)
      .sort()
    return { first: dates[0] }
  }, [])
  return { loaded: v !== undefined, value: v?.first }
}
