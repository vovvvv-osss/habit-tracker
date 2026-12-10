import { useState } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { db } from '../lib/db'
import { formatShortDay, plural } from '../lib/dates'
import { primeKeyboard } from '../lib/keyboard'
import { countSets, createWorkout } from '../lib/sport'
import { IconChevron, IconPlus } from '../components/Icons'
import { NameSheet } from '../components/sport'
import { Button } from '../components/ui'

export function SportScreen({ onOpen }: { onOpen: (workoutId: string) => void }) {
  const workouts = useLiveQuery(() => db.workouts.orderBy('order').toArray(), [])
  const sessions = useLiveQuery(() => db.sessions.toArray(), [])
  const [adding, setAdding] = useState(false)

  if (!workouts || !sessions) return null
  const active = sessions.find((s) => !s.finishedAt)
  const lastDate = (id: string) =>
    sessions
      .filter((s) => s.workoutId === id && s.finishedAt)
      .map((s) => s.date)
      .sort()
      .at(-1)

  const add = () => {
    primeKeyboard()
    setAdding(true)
  }

  return (
    <div className="px-4">
      <header className="flex items-center justify-between pt-4 pb-5">
        <h1 className="text-[34px] leading-tight font-bold tracking-tight">Спорт</h1>
        <button
          onClick={add}
          aria-label="Новая тренировка"
          className="grid size-12 place-items-center rounded-full bg-accent text-white shadow-sm active:scale-95"
        >
          <IconPlus className="size-6" />
        </button>
      </header>

      {active && (
        <button
          onClick={() => onOpen(active.workoutId)}
          className="mb-4 flex w-full items-center gap-3 rounded-2xl bg-accent p-4 text-left text-white active:opacity-90"
        >
          <span className="flex-1">
            <span className="block text-[14px] opacity-85">Идёт тренировка</span>
            <span className="block text-[19px] font-bold">{active.name}</span>
            <span className="block text-[14px] opacity-85">
              Сделано {countSets(active.exercises).done} из {countSets(active.exercises).total} подходов
            </span>
          </span>
          <span className="text-[16px] font-semibold">Продолжить</span>
          <IconChevron className="size-5" />
        </button>
      )}

      {workouts.length === 0 ? (
        <div className="rounded-2xl bg-card p-6 text-center">
          <p className="text-4xl" aria-hidden>
            🏋️
          </p>
          <p className="mt-2 text-[17px] font-semibold">Создайте свою программу</p>
          <p className="mt-1 mb-4 text-[15px] leading-snug text-mut">
            Добавьте тренировку (например, «Понедельник — грудь»), впишите упражнения, веса и повторы. В следующий раз
            всё уже будет заполнено.
          </p>
          <Button onClick={add}>Новая тренировка</Button>
        </div>
      ) : (
        <ul className="flex flex-col gap-2.5">
          {workouts.map((w) => {
            const last = lastDate(w.id)
            return (
              <li key={w.id}>
                <button
                  onClick={() => onOpen(w.id)}
                  className="flex min-h-18 w-full items-center gap-3 rounded-2xl bg-card px-4 py-3 text-left active:opacity-70"
                >
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-[18px] font-semibold">{w.name}</span>
                    <span className="block text-[14px] text-mut">
                      {w.exercises.length} {plural(w.exercises.length, ['упражнение', 'упражнения', 'упражнений'])}
                      {' · '}
                      {last ? `последняя ${formatShortDay(last)}` : 'ещё не проводилась'}
                    </span>
                  </span>
                  {active?.workoutId === w.id && (
                    <span className="rounded-full bg-accent/15 px-2.5 py-1 text-[13px] font-semibold text-accent">
                      идёт
                    </span>
                  )}
                  <IconChevron className="size-5 shrink-0 text-mut" />
                </button>
              </li>
            )
          })}
        </ul>
      )}

      <NameSheet
        open={adding}
        title="Новая тренировка"
        placeholder="Например, Понедельник — грудь"
        actions={[
          {
            label: 'Создать',
            onSubmit: async (name) => {
              const id = await createWorkout(name)
              onOpen(id)
            },
          },
        ]}
        onClose={() => setAdding(false)}
      />
    </div>
  )
}
