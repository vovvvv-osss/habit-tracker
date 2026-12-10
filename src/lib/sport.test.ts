import 'fake-indexeddb/auto'
import { beforeEach, describe, expect, it } from 'vitest'
import { db } from './db'
import {
  addSessionExercise,
  countSets,
  createWorkout,
  editSets,
  finishSession,
  parseNum,
  removeSessionExercise,
  setLabel,
  startSession,
  mutateWorkout,
  type Session,
} from './sport'

const DAY = '2026-12-10'

beforeEach(async () => {
  await Promise.all([db.workouts.clear(), db.sessions.clear()])
})

async function program() {
  const id = await createWorkout('Понедельник — грудь')
  await mutateWorkout(id, (w) => ({
    ...w,
    exercises: [
      {
        id: 'bench',
        name: 'Жим лёжа',
        sets: [
          { id: 'a', weight: 60, reps: 10 },
          { id: 'b', weight: 60, reps: 8 },
        ],
      },
      { id: 'dips', name: 'Брусья', sets: [{ id: 'c', weight: null, reps: 12 }] },
    ],
  }))
  return (await db.workouts.get(id))!
}
const active = async () => (await db.sessions.toArray()).find((s) => !s.finishedAt) as Session

describe('спорт', () => {
  it('числа: запятая, пусто, мусор', () => {
    expect(parseNum('62,5')).toBe(62.5)
    expect(parseNum('')).toBeNull()
    expect(parseNum('abc')).toBeNull()
    expect(setLabel({ id: '', weight: 62.5, reps: 8 })).toBe('62,5×8')
    expect(setLabel({ id: '', weight: null, reps: 12 })).toBe('×12')
  })

  it('тренировка начинается со значений с прошлого раза, подходы не отмечены', async () => {
    const w = await program()
    await startSession(w, DAY)
    const s = await active()
    expect(s.exercises.map((e) => e.sets.map((x) => [x.weight, x.reps, x.done]))).toEqual([
      [
        [60, 10, false],
        [60, 8, false],
      ],
      [[null, 12, false]],
    ])
  })

  it('после завершения новые веса и повторы становятся основой следующей тренировки', async () => {
    const w = await program()
    await startSession(w, DAY)
    let s = await active()
    const bench = s.exercises[0]
    s = { ...s, exercises: editSets.update(s.exercises, 'bench', bench.sets[0].id, { weight: 62.5, done: true }) }
    s = { ...s, exercises: editSets.add(s.exercises, 'bench', true) } // третий подход
    await db.sessions.put(s)
    expect(countSets(s.exercises)).toEqual({ done: 1, total: 4 })
    await finishSession(s)

    const after = (await db.workouts.get(w.id))!
    expect(after.exercises[0].sets.map((x) => [x.weight, x.reps])).toEqual([
      [62.5, 10],
      [60, 8],
      [60, 8],
    ])
    expect((await db.sessions.get(s.id))?.finishedAt).toBeTruthy()

    // следующая тренировка
    await startSession(after, '2026-12-17')
    const next = await active()
    expect(next.exercises[0].sets[0].weight).toBe(62.5)
  })

  it('упражнение «только сегодня» не попадает в программу, «в программу» — попадает', async () => {
    const w = await program()
    await startSession(w, DAY)
    await addSessionExercise(await active(), 'Разводка', false)
    await addSessionExercise(await active(), 'Отжимания', true)
    const s = await active()
    expect(s.exercises.map((e) => e.name)).toEqual(['Жим лёжа', 'Брусья', 'Разводка', 'Отжимания'])
    await finishSession(s)
    expect((await db.workouts.get(w.id))!.exercises.map((e) => e.name)).toEqual(['Жим лёжа', 'Брусья', 'Отжимания'])
  })

  it('убрать «только сегодня» — в программе остаётся без изменений; «из программы» — удаляется', async () => {
    const w = await program()
    await startSession(w, DAY)
    await removeSessionExercise(await active(), 'dips', false)
    let prog = (await db.workouts.get(w.id))!
    expect(prog.exercises.map((e) => e.id)).toEqual(['bench', 'dips'])
    await finishSession(await active())
    prog = (await db.workouts.get(w.id))!
    expect(prog.exercises.find((e) => e.id === 'dips')?.sets[0].reps).toBe(12)

    await startSession(prog, '2026-12-17')
    await removeSessionExercise(await active(), 'dips', true)
    expect((await db.workouts.get(w.id))!.exercises.map((e) => e.id)).toEqual(['bench'])
  })
})
