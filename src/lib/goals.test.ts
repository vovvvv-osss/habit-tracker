import 'fake-indexeddb/auto'
import { beforeEach, describe, expect, it } from 'vitest'
import { db } from './db'
import {
  addStep,
  budget,
  createGoal,
  dueLabel,
  isAchieved,
  progress,
  sortGoals,
  toggleStep,
  updateGoal,
  updateStep,
  upcomingSteps,
  type Goal,
} from './goals'

const TODAY = '2026-12-18'

beforeEach(async () => {
  await db.goals.clear()
})

const goal = (id: string, steps: Partial<Goal['steps'][number]>[], extra: Partial<Goal> = {}): Goal => ({
  id,
  title: id,
  emoji: '🎯',
  why: '',
  description: '',
  order: 0,
  createdAt: '',
  steps: steps.map((s, i) => ({ id: id + i, title: 's' + i, done: false, createdAt: '', ...s })),
  ...extra,
})

describe('цели', () => {
  it('прогресс и бюджет', () => {
    const g = goal('hockey', [
      { done: true, price: 12000 },
      { done: true, price: 6500 },
      { price: 26500 },
      {}, // без цены
    ])
    expect(progress(g)).toEqual({ done: 2, total: 4, pct: 0.5 })
    expect(budget(g)).toEqual({ spent: 18500, total: 45000 })
    expect(budget(goal('x', [{}, {}]))).toBeNull()
  })

  it('цель достигнута, когда выполнены все шаги; пустая — нет', () => {
    expect(isAchieved(goal('a', [{ done: true }, { done: true }]))).toBe(true)
    expect(isAchieved(goal('b', [{ done: true }, {}]))).toBe(false)
    expect(isAchieved(goal('c', []))).toBe(false)
  })

  it('подписи срока', () => {
    expect(dueLabel('2027-03-01', TODAY)).toEqual({ text: 'до 1 марта · 73 дня', late: false })
    expect(dueLabel(TODAY, TODAY)).toEqual({ text: 'срок сегодня', late: true })
    expect(dueLabel('2026-12-13', TODAY)).toEqual({ text: 'просрочено на 5 дней', late: true })
  })

  it('порядок: активные по сроку, без срока в конце; достигнутые отдельно', () => {
    const list = [
      goal('без срока', [{}]),
      goal('март', [{}], { deadline: '2027-03-01' }),
      goal('январь', [{}], { deadline: '2027-01-10' }),
      goal('готово', [{ done: true, doneAt: '2026-12-10T00:00:00Z' }]),
    ]
    const { active, achieved } = sortGoals(list)
    expect(active.map((g) => g.id)).toEqual(['январь', 'март', 'без срока'])
    expect(achieved.map((g) => g.id)).toEqual(['готово'])
  })

  it('шаги на «Сегодня»: просроченные и ближайшие 7 дней, без выполненных', () => {
    const g = goal('g', [
      { title: 'шлем', due: '2026-12-15' },
      { title: 'клюшка', due: '2026-12-25' },
      { title: 'коньки', due: '2026-12-26' },
      { title: 'перчатки', due: '2026-12-20', done: true },
      { title: 'гамаши' },
    ])
    expect(upcomingSteps([g], TODAY).map((x) => x.step.title)).toEqual(['шлем', 'клюшка'])
  })

  it('шаги: добавить, изменить (убрать цену и срок), отметить — цель достигнута', async () => {
    const id = await createGoal({ title: 'Амуниция', emoji: '🏒', why: 'Играть в лиге', description: '' })
    await addStep(id, { title: 'Шлем', price: 12000, due: '2026-12-20' })
    let g = (await db.goals.get(id))!
    expect(g.steps[0]).toMatchObject({ title: 'Шлем', price: 12000, due: '2026-12-20', done: false })
    await updateStep(id, g.steps[0].id, { title: 'Шлем Bauer' })
    g = (await db.goals.get(id))!
    expect(g.steps[0].price).toBeUndefined()
    expect(g.steps[0].due).toBeUndefined()
    expect(await toggleStep(id, g.steps[0].id)).toBe(true)
    g = (await db.goals.get(id))!
    expect(g.steps[0].doneAt).toBeTruthy()
    expect(await toggleStep(id, g.steps[0].id)).toBe(false)
    g = (await db.goals.get(id))!
    expect(g.steps[0].doneAt).toBeUndefined()
  })

  it('изменение цели: срок можно убрать', async () => {
    const id = await createGoal({ title: 'A', emoji: '🎯', why: '', description: '', deadline: '2027-01-01' })
    await updateGoal(id, { title: 'B', emoji: '🎯', why: '', description: '' })
    const g = (await db.goals.get(id))!
    expect(g.title).toBe('B')
    expect(g.deadline).toBeUndefined()
  })
})
