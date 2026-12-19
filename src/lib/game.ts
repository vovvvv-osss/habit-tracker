import { addDays, type DateKey } from './dates'
import { isAchieved, type Goal } from './goals'
import { computeStreaks, isScheduled, type Habit } from './habits'
import { exerciseHistory, parts, type Session } from './sport'
import { hasContent, type JournalEntry } from './journal'
import type { Task } from './tasks'

/** Сколько опыта за что. Чтобы поменять награды — меняйте только эти числа */
export const XP = {
  habit: 10,
  task: 5,
  step: 20,
  goal: 100,
  workout: 30,
  streak7: 50,
  streak30: 200,
  journal: 5,
}

/** Всё, из чего считается игра. Опыт и достижения не хранятся — вычисляются из отметок */
export interface GameInput {
  habits: Habit[]
  /** Для каждой привычки — выполненные даты */
  done: Map<string, Set<DateKey>>
  tasks: Task[]
  goals: Goal[]
  sessions: Session[]
  journal: JournalEntry[]
  today: DateKey
}

/** Уровень по опыту: до 2-го — 100 XP, каждый следующий требует на 25 больше */
export function levelFor(xp: number): { level: number; into: number; need: number } {
  let level = 1
  let need = 100
  let left = xp
  while (left >= need) {
    left -= need
    level++
    need += 25
  }
  return { level, into: left, need }
}

/**
 * Сколько раз серии привычки доходили до 7 и до 30 дней.
 * Серия считается по запланированным дням; пропуск запланированного дня обнуляет её.
 */
export function streakMilestones(h: Habit, done: Set<DateKey>, today: DateKey): { s7: number; s30: number } {
  let run = 0
  let s7 = 0
  let s30 = 0
  for (let d = h.startDate; d <= today; d = addDays(d, 1)) {
    if (!isScheduled(h, d)) continue
    if (done.has(d)) {
      run++
      if (run === 7) s7++
      if (run === 30) s30++
    } else if (d !== today) run = 0
  }
  return { s7, s30 }
}

export interface XpBreakdown {
  habits: number
  tasks: number
  steps: number
  goals: number
  workouts: number
  streaks: number
  journal: number
  total: number
}

export function computeXp(g: GameInput): XpBreakdown {
  let habitDays = 0
  let s7 = 0
  let s30 = 0
  for (const h of g.habits) {
    const d = g.done.get(h.id) ?? new Set<DateKey>()
    habitDays += d.size
    const m = streakMilestones(h, d, g.today)
    s7 += m.s7
    s30 += m.s30
  }
  const b = {
    habits: habitDays * XP.habit,
    tasks: g.tasks.filter((t) => t.done).length * XP.task,
    steps: g.goals.reduce((a, x) => a + x.steps.filter((s) => s.done).length, 0) * XP.step,
    goals: g.goals.filter(isAchieved).length * XP.goal,
    workouts: g.sessions.filter((s) => s.finishedAt).length * XP.workout,
    streaks: s7 * XP.streak7 + s30 * XP.streak30,
    journal: g.journal.filter(hasContent).length * XP.journal,
  }
  return { ...b, total: b.habits + b.tasks + b.steps + b.goals + b.workouts + b.streaks + b.journal }
}

/** Дни, когда были выполнены все привычки по расписанию (и была хотя бы одна) */
export function perfectDays(g: GameInput): number {
  if (!g.habits.length) return 0
  const start = g.habits.map((h) => h.startDate).sort()[0]
  let n = 0
  for (let d = start; d <= g.today; d = addDays(d, 1)) {
    const list = g.habits.filter((h) => isScheduled(h, d))
    if (list.length && list.every((h) => g.done.get(h.id)?.has(d))) n++
  }
  return n
}

/** Сколько раз в упражнениях был поставлен новый рекорд веса (или повторов) */
export function recordCount(sessions: Session[]): number {
  const names = new Map<string, { id: string; name: string }>()
  for (const s of sessions)
    for (const e of s.exercises)
      for (const p of parts(e)) {
        const key = p.name.trim().toLowerCase().replace(/ё/g, 'е')
        if (!names.has(key)) names.set(key, p)
      }
  let n = 0
  for (const ex of names.values()) {
    const { points } = exerciseHistory(sessions, ex)
    let best = -Infinity
    points.forEach((p, i) => {
      if (i > 0 && p.value > best) n++
      best = Math.max(best, p.value)
    })
  }
  return n
}

export interface Achievement {
  id: string
  emoji: string
  title: string
  description: string
  current: number
  target: number
}

export const isEarned = (a: Achievement) => a.current >= a.target

/** 12 достижений; каждое — счётчик и цель, поэтому видно и прогресс к нему */
export function achievements(g: GameInput, level: number): Achievement[] {
  let bestStreak = 0
  let habitDays = 0
  for (const h of g.habits) {
    const d = g.done.get(h.id) ?? new Set<DateKey>()
    habitDays += d.size
    bestStreak = Math.max(bestStreak, computeStreaks(h, d, g.today).best)
  }
  const workouts = g.sessions.filter((s) => s.finishedAt)
  const a = (id: string, emoji: string, title: string, description: string, current: number, target: number) => ({
    id,
    emoji,
    title,
    description,
    current: Math.min(current, target),
    target,
  })
  return [
    a('first-step', '👣', 'Первый шаг', 'Отметить привычку первый раз', habitDays, 1),
    a('streak-7', '🔥', 'Неделя силы', 'Серия 7 дней у любой привычки', bestStreak, 7),
    a('streak-30', '🌋', 'Месяц дисциплины', 'Серия 30 дней у любой привычки', bestStreak, 30),
    a('perfect-day', '⭐', 'Идеальный день', 'Выполнить за день все привычки', perfectDays(g), 1),
    a('hundred', '💯', 'Сотня', '100 отметок привычек', habitDays, 100),
    a('first-workout', '🏋️', 'Первая тренировка', 'Завершить тренировку', workouts.length, 1),
    a('workouts-12', '🦾', 'Железная дюжина', 'Завершить 12 тренировок', workouts.length, 12),
    a('record', '📈', 'Рекорд', 'Поднять больше, чем раньше, в любом упражнении', recordCount(workouts), 1),
    a('tasks-50', '✅', 'Делу время', 'Выполнить 50 задач', g.tasks.filter((t) => t.done).length, 50),
    a('goal', '🏆', 'Цель достигнута', 'Выполнить все шаги цели', g.goals.filter(isAchieved).length, 1),
    a('journal-30', '📖', 'Летописец', '30 записей в дневнике', g.journal.filter(hasContent).length, 30),
    a('level-10', '👑', 'Десятый уровень', 'Дойти до 10 уровня', level, 10),
  ]
}
