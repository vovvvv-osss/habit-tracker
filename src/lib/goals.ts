import { addDays, daysBetween, formatDayMonth, plural, type DateKey } from './dates'
import { db, newId } from './db'

/** Шаг цели: что сделать или купить */
export interface Step {
  id: string
  title: string
  done: boolean
  /** Когда отмечен выполненным (ISO) */
  doneAt?: string
  /** Необязательный срок шага */
  due?: DateKey
  /** Необязательная цена, ₽ */
  price?: number
  createdAt: string
}

/** Большая цель: шаги, срок, «зачем мне это» */
export interface Goal {
  id: string
  title: string
  emoji: string
  why: string
  description: string
  /** Необязательный срок цели */
  deadline?: DateKey
  steps: Step[]
  order: number
  createdAt: string
}

export const GOAL_EMOJI = [
  '🎯',
  '🏒',
  '🏆',
  '💰',
  '🏠',
  '🚗',
  '✈️',
  '📚',
  '🎓',
  '💪',
  '🧠',
  '❤️',
  '🎸',
  '💻',
  '🌱',
  '🏃',
]

export function progress(g: Goal) {
  const total = g.steps.length
  const done = g.steps.filter((s) => s.done).length
  return { done, total, pct: total ? done / total : 0 }
}

/** Цель достигнута, когда выполнены все её шаги */
export const isAchieved = (g: Goal) => g.steps.length > 0 && g.steps.every((s) => s.done)

/** Когда выполнен последний шаг */
export const achievedAt = (g: Goal) =>
  g.steps
    .map((s) => s.doneAt ?? '')
    .sort()
    .at(-1)

/** Бюджет по шагам с ценой; null — ни у одного шага нет цены */
export function budget(g: Goal): { spent: number; total: number } | null {
  const priced = g.steps.filter((s) => typeof s.price === 'number')
  if (!priced.length) return null
  const sum = (list: Step[]) => Math.round(list.reduce((a, s) => a + (s.price ?? 0), 0) * 100) / 100
  return { spent: sum(priced.filter((s) => s.done)), total: sum(priced) }
}

/** «до 1 марта · 73 дня», «срок сегодня», «просрочено на 5 дней» */
export function dueLabel(due: DateKey, today: DateKey): { text: string; late: boolean } {
  const n = daysBetween(today, due)
  if (n < 0) return { text: `просрочено на ${-n} ${plural(-n, ['день', 'дня', 'дней'])}`, late: true }
  if (n === 0) return { text: 'срок сегодня', late: true }
  return { text: `до ${formatDayMonth(due)} · ${n} ${plural(n, ['день', 'дня', 'дней'])}`, late: false }
}

/** Активные цели — по сроку (без срока — в конце), достигнутые — отдельно, свежие сверху */
export function sortGoals(goals: Goal[]) {
  const active = goals
    .filter((g) => !isAchieved(g))
    .sort((a, b) => (a.deadline ?? '9999').localeCompare(b.deadline ?? '9999') || a.order - b.order)
  const achieved = goals.filter(isAchieved).sort((a, b) => (achievedAt(b) ?? '').localeCompare(achievedAt(a) ?? ''))
  return { active, achieved }
}

/** Шаги для «Сегодня»: невыполненные со сроком — просроченные и на ближайшие 7 дней */
export function upcomingSteps(goals: Goal[], today: DateKey, days = 7): { goal: Goal; step: Step }[] {
  const limit = addDays(today, days)
  return goals
    .flatMap((goal) => goal.steps.map((step) => ({ goal, step })))
    .filter(({ step }) => !step.done && step.due && step.due <= limit)
    .sort((a, b) => a.step.due!.localeCompare(b.step.due!))
}

// ---------- Изменения в базе ----------

export interface GoalDraft {
  title: string
  emoji: string
  why: string
  description: string
  deadline?: DateKey
}

export async function createGoal(d: GoalDraft): Promise<string> {
  const last = await db.goals.orderBy('order').last()
  const id = newId()
  await db.goals.add({ id, ...d, steps: [], order: (last?.order ?? -1) + 1, createdAt: new Date().toISOString() })
  return id
}

export async function mutateGoal(id: string, fn: (g: Goal) => Goal): Promise<void> {
  await db.transaction('rw', db.goals, async () => {
    const g = await db.goals.get(id)
    if (g) await db.goals.put(fn(structuredClone(g)))
  })
}

export async function updateGoal(id: string, d: GoalDraft): Promise<void> {
  await mutateGoal(id, (g) => {
    const next = { ...g, ...d }
    if (!d.deadline) delete next.deadline
    return next
  })
}

export async function deleteGoal(id: string): Promise<void> {
  await db.goals.delete(id)
}

export interface StepDraft {
  title: string
  due?: DateKey
  price?: number
}

const applyStep = (s: Step, d: StepDraft): Step => {
  const next: Step = { ...s, title: d.title }
  if (d.due) next.due = d.due
  else delete next.due
  if (typeof d.price === 'number') next.price = d.price
  else delete next.price
  return next
}

export async function addStep(goalId: string, d: StepDraft): Promise<void> {
  const step = applyStep({ id: newId(), title: '', done: false, createdAt: new Date().toISOString() }, d)
  await mutateGoal(goalId, (g) => ({ ...g, steps: [...g.steps, step] }))
}

export async function updateStep(goalId: string, stepId: string, d: StepDraft): Promise<void> {
  await mutateGoal(goalId, (g) => ({ ...g, steps: g.steps.map((s) => (s.id === stepId ? applyStep(s, d) : s)) }))
}

export async function deleteStep(goalId: string, stepId: string): Promise<void> {
  await mutateGoal(goalId, (g) => ({ ...g, steps: g.steps.filter((s) => s.id !== stepId) }))
}

/** Отметить или снять отметку шага. Возвращает true, если после этого цель достигнута */
export async function toggleStep(goalId: string, stepId: string): Promise<boolean> {
  let achieved = false
  await mutateGoal(goalId, (g) => {
    const next = {
      ...g,
      steps: g.steps.map((s) => {
        if (s.id !== stepId) return s
        if (s.done) {
          const rest = { ...s, done: false }
          delete rest.doneAt
          return rest
        }
        return { ...s, done: true, doneAt: new Date().toISOString() }
      }),
    }
    achieved = isAchieved(next)
    return next
  })
  return achieved
}
