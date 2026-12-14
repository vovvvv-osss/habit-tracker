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
  setsLabel,
  exerciseHistory,
  exerciseTitle,
  addSessionPartner,
  removeSessionPartner,
  startSession,
  mutateWorkout,
  type Exercise,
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

describe('прогресс по упражнению', () => {
  const sess = (id: string, date: string, exs: Session['exercises'], finished = true): Session => ({
    id,
    workoutId: 'w',
    name: 'W',
    date,
    startedAt: date + 'T18:00:00.000Z',
    finishedAt: finished ? date + 'T19:00:00.000Z' : undefined,
    exercises: exs,
  })
  const ex = (id: string, name: string, sets: [number | null, number | null, boolean?][]) => ({
    id,
    name,
    inProgram: true,
    sets: sets.map(([weight, reps, done], i) => ({ id: id + i, weight, reps, done })),
  })

  it('максимальный вес среди сделанных подходов, по дате; тренировки по id и по названию', () => {
    const list = [
      sess('2', '2026-12-08', [
        ex('bench', 'Жим лёжа', [
          [62.5, 10, true],
          [70, 3, false],
        ]),
      ]),
      sess('1', '2026-12-01', [
        ex('bench', 'Жим лежа', [
          [60, 10],
          [60, 8],
        ]),
      ]), // без галочек — все подходы
      sess('3', '2026-12-11', [ex('other', ' жим лёжа ', [[65, 8, true]])]), // другая тренировка, то же название
      sess('4', '2026-12-12', [ex('bench', 'Жим лёжа', [[100, 1, true]])], false), // ещё идёт — не считается
    ]
    const h = exerciseHistory(list, { id: 'bench', name: 'Жим лёжа' })
    expect(h.metric).toBe('weight')
    expect(h.points.map((p) => [p.date, p.value])).toEqual([
      ['2026-12-01', 60],
      ['2026-12-08', 62.5],
      ['2026-12-11', 65],
    ])
  })

  it('без веса — максимум повторов', () => {
    const list = [
      sess('1', '2026-12-01', [
        ex('pull', 'Подтягивания', [
          [null, 8, true],
          [null, 10, true],
        ]),
      ]),
    ]
    const h = exerciseHistory(list, { id: 'pull', name: 'Подтягивания' })
    expect(h.metric).toBe('reps')
    expect(h.points[0].value).toBe(10)
  })

  it('порядок упражнений: сдвиг вверх и вниз', () => {
    const list = [ex('a', 'A', []), ex('b', 'B', []), ex('c', 'C', [])]
    expect(editSets.move(list, 2, -1).map((e) => e.id)).toEqual(['a', 'c', 'b'])
    expect(editSets.move(list, 0, -1)).toBe(list)
  })
})

describe('суперсеты', () => {
  async function supersetProgram() {
    const id = await createWorkout('Пятница')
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
      ],
    }))
    await mutateWorkout(id, (w) => ({
      ...w,
      exercises: editSets.addPartner(w.exercises, 'bench', { id: 'fly', name: 'Разводка' }),
    }))
    return (await db.workouts.get(id))!
  }

  it('партнёр добавляется во все подходы; подписи и название', async () => {
    let w = await supersetProgram()
    const ex = w.exercises[0]
    expect(exerciseTitle(ex)).toBe('Жим лёжа + Разводка')
    expect(ex.sets.every((s) => s.extra?.length === 1)).toBe(true)
    await mutateWorkout(w.id, (x) => ({
      ...x,
      exercises: editSets.updatePart(x.exercises, 'bench', 'a', 1, { weight: 14, reps: 12 }),
    }))
    w = (await db.workouts.get(w.id))!
    expect(setsLabel(w.exercises[0])).toBe('60×10 + 14×12 · 60×8 + ×—')
    // новый подход копирует значения всех упражнений суперсета
    const added = editSets.add(w.exercises, 'bench', false)[0]
    expect(setLabel(added.sets[0], 1)).toBe('60×10 + 14×12')
    expect(setLabel(added.sets.at(-1)!, 1)).toBe('60×8 + ×—')
  })

  it('не больше трёх упражнений; убрать из суперсета — остаётся обычное упражнение', () => {
    let list: Exercise[] = [{ id: 'a', name: 'A', sets: [{ id: 's', weight: 1, reps: 1 }] }]
    list = editSets.addPartner(list, 'a', { id: 'b', name: 'B' })
    list = editSets.addPartner(list, 'a', { id: 'c', name: 'C' })
    list = editSets.addPartner(list, 'a', { id: 'd', name: 'D' }) // четвёртое не добавится
    expect(exerciseTitle(list[0])).toBe('A + B + C')
    list = editSets.updatePart(list, 'a', 's', 2, { reps: 5 })
    list = editSets.removePartner(list, 'a', 'b')
    expect(exerciseTitle(list[0])).toBe('A + C')
    expect(list[0].sets[0].extra).toEqual([{ weight: null, reps: 5 }])
    list = editSets.removePartner(list, 'a', 'c')
    expect(list[0].partners).toBeUndefined()
    expect(list[0].sets[0].extra).toBeUndefined()
  })

  it('тренировка с суперсетом: значения партнёра переходят в программу', async () => {
    const w = await supersetProgram()
    await startSession(w, DAY)
    let s = await active()
    s = {
      ...s,
      exercises: editSets.updatePart(s.exercises, 'bench', s.exercises[0].sets[0].id, 1, { weight: 16, reps: 10 }),
    }
    await db.sessions.put(s)
    await finishSession(s)
    const after = (await db.workouts.get(w.id))!
    expect(setsLabel(after.exercises[0])).toBe('60×10 + 16×10 · 60×8 + ×—')
  })

  it('партнёр «только сегодня» не попадает в программу; убранный «только сегодня» сохраняет значения', async () => {
    const w = await supersetProgram()
    await mutateWorkout(w.id, (x) => ({
      ...x,
      exercises: editSets.updatePart(x.exercises, 'bench', 'a', 1, { weight: 14, reps: 12 }),
    }))
    await startSession((await db.workouts.get(w.id))!, DAY)
    await removeSessionPartner(await active(), 'bench', 'fly', false)
    await addSessionPartner(await active(), 'bench', 'Отжимания', false)
    const s = await active()
    expect(exerciseTitle(s.exercises[0])).toBe('Жим лёжа + Отжимания')
    await finishSession(s)
    const after = (await db.workouts.get(w.id))!
    expect(exerciseTitle(after.exercises[0])).toBe('Жим лёжа + Разводка')
    expect(setLabel(after.exercises[0].sets[0], 1)).toBe('60×10 + 14×12')
  })

  it('добавить партнёра «в программу» во время тренировки', async () => {
    const w = await supersetProgram()
    await startSession(w, DAY)
    await addSessionPartner(await active(), 'bench', 'Отжимания', true)
    expect(exerciseTitle((await db.workouts.get(w.id))!.exercises[0])).toBe('Жим лёжа + Разводка + Отжимания')
  })

  it('график находит упражнение и внутри суперсета', async () => {
    const w = await supersetProgram()
    await startSession(w, DAY)
    let s = await active()
    s = {
      ...s,
      exercises: editSets.updatePart(s.exercises, 'bench', s.exercises[0].sets[0].id, 1, { weight: 18, reps: 10 }),
    }
    await db.sessions.put(s)
    await finishSession(s)
    const h = exerciseHistory(await db.sessions.toArray(), { id: 'fly', name: 'Разводка' })
    expect(h.points.map((p) => p.value)).toEqual([18])
  })
})
