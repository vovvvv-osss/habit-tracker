import { useState } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { db, newId } from '../lib/db'
import { formatShortDay, plural, type DateKey } from '../lib/dates'
import { primeKeyboard } from '../lib/keyboard'
import {
  addSessionExercise,
  cancelSession,
  countSets,
  duration,
  deleteWorkout,
  editSets,
  finishSession,
  mutateSession,
  mutateWorkout,
  newSet,
  removeSessionExercise,
  setLabel,
  startSession,
  type Exercise,
  type Session,
  type SessionExercise,
} from '../lib/sport'
import { toast } from '../lib/toast'
import { IconChevron } from '../components/Icons'
import { ActionSheet, ExerciseCard, NameSheet, type ExerciseHandlers } from '../components/sport'
import { ProgressSheet } from '../components/ProgressSheet'
import { Button } from '../components/ui'

const timeFmt = new Intl.DateTimeFormat('ru-RU', { hour: '2-digit', minute: '2-digit' })

type Dialog =
  | { kind: 'addExercise' }
  | { kind: 'rename'; ex: Exercise }
  | { kind: 'removeExercise'; ex: Exercise | SessionExercise }
  | { kind: 'finish' }
  | { kind: 'cancel' }
  | { kind: 'editWorkout' }
  | { kind: 'deleteWorkout' }
  | null

export function WorkoutScreen({ workoutId, today, onBack }: { workoutId: string; today: DateKey; onBack: () => void }) {
  // null — тренировки нет (удалена), undefined — ещё загружается
  const workout = useLiveQuery(async () => (await db.workouts.get(workoutId)) ?? null, [workoutId])
  const sessions = useLiveQuery(() => db.sessions.toArray(), [])
  const [dialog, setDialog] = useState<Dialog>(null)
  const [chartEx, setChartEx] = useState<Exercise | null>(null)
  const [sorting, setSorting] = useState(false)
  const close = () => setDialog(null)

  if (workout === undefined || !sessions) return null
  if (workout === null) {
    return (
      <div className="px-4 pt-3">
        <Back onBack={onBack} />
        <p className="mt-6 text-mut">Тренировка не найдена.</p>
      </div>
    )
  }

  const active = sessions.find((s) => !s.finishedAt && s.workoutId === workoutId)
  const otherActive = sessions.find((s) => !s.finishedAt && s.workoutId !== workoutId)
  const history = sessions
    .filter((s) => s.finishedAt && s.workoutId === workoutId)
    .sort((a, b) => b.startedAt.localeCompare(a.startedAt))

  const openDialog = (d: Dialog) => {
    if (d && (d.kind === 'addExercise' || d.kind === 'rename' || d.kind === 'editWorkout')) primeKeyboard()
    setDialog(d)
  }

  // Изменения подходов: во время тренировки — в тренировке, иначе — в программе
  const h: ExerciseHandlers = active
    ? {
        onSetChange: (ex, set, patch) =>
          mutateSession(active.id, (s) => ({ ...s, exercises: editSets.update(s.exercises, ex, set, patch) })),
        onAddSet: (ex) => mutateSession(active.id, (s) => ({ ...s, exercises: editSets.add(s.exercises, ex, true) })),
        onRemoveSet: (ex, set) =>
          mutateSession(active.id, (s) => ({ ...s, exercises: editSets.remove(s.exercises, ex, set) })),
        onChart: setChartEx,
        onRemove: (ex) =>
          'inProgram' in ex && ex.inProgram
            ? setDialog({ kind: 'removeExercise', ex })
            : removeSessionExercise(active, ex.id, false),
      }
    : {
        onSetChange: (ex, set, patch) =>
          mutateWorkout(workoutId, (w) => ({ ...w, exercises: editSets.update(w.exercises, ex, set, patch) })),
        onAddSet: (ex) => mutateWorkout(workoutId, (w) => ({ ...w, exercises: editSets.add(w.exercises, ex, false) })),
        onRemoveSet: (ex, set) =>
          mutateWorkout(workoutId, (w) => ({ ...w, exercises: editSets.remove(w.exercises, ex, set) })),
        onRemove: (ex) => setDialog({ kind: 'removeExercise', ex }),
        onRename: (ex) => openDialog({ kind: 'rename', ex }),
        onChart: setChartEx,
      }

  const exercises = active ? active.exercises : workout.exercises
  const sets = countSets(active?.exercises ?? [])

  return (
    <div className="px-4 pb-6">
      <div className="flex items-center justify-between pt-3">
        <Back onBack={onBack} />
        {!active && (
          <button
            onClick={() => openDialog({ kind: 'editWorkout' })}
            className="min-h-11 px-2 text-[17px] font-medium text-accent"
          >
            Изменить
          </button>
        )}
      </div>

      <header className="pt-1 pb-4">
        <h1 className="text-[28px] leading-tight font-bold tracking-tight">{workout.name}</h1>
        <p className="mt-0.5 text-[15px] text-mut">
          {active
            ? `Идёт тренировка · начата в ${timeFmt.format(new Date(active.startedAt))}`
            : `${workout.exercises.length} ${plural(workout.exercises.length, ['упражнение', 'упражнения', 'упражнений'])}` +
              (history[0] ? ` · последняя ${formatShortDay(history[0].date)}` : '')}
        </p>
      </header>

      {active ? (
        <div className="mb-4 rounded-2xl bg-card p-4">
          <div className="flex items-baseline justify-between">
            <span className="text-[15px] text-mut">Сделано подходов</span>
            <span className="text-[20px] font-bold tabular-nums">
              {sets.done} из {sets.total}
            </span>
          </div>
          <div className="mt-2 h-2.5 overflow-hidden rounded-full bg-line">
            <div
              className="h-full rounded-full bg-accent transition-[width] duration-300"
              style={{ width: `${sets.total ? (sets.done / sets.total) * 100 : 0}%` }}
            />
          </div>
        </div>
      ) : (
        <div className="mb-4">
          <Button
            onClick={async () => {
              await startSession(workout, today)
              window.scrollTo(0, 0)
            }}
            disabled={!workout.exercises.length || !!otherActive}
          >
            Начать тренировку
          </Button>
          {otherActive ? (
            <p className="mt-2 px-1 text-[14px] text-mut">Сначала завершите тренировку «{otherActive.name}».</p>
          ) : !workout.exercises.length ? (
            <p className="mt-2 px-1 text-[14px] text-mut">Добавьте упражнения, чтобы начать.</p>
          ) : (
            <p className="mt-2 px-1 text-[14px] leading-snug text-mut">
              Веса и повторы ниже — с прошлого раза. Их можно поправить и здесь, и во время тренировки.
            </p>
          )}
        </div>
      )}

      {exercises.length > 0 && (
        <div className="mb-2 flex items-center justify-between px-1">
          <h2 className="text-[20px] font-bold">Упражнения</h2>
          {!active && exercises.length > 1 && (
            <button onClick={() => setSorting((x) => !x)} className="min-h-11 px-2 text-[16px] font-medium text-accent">
              {sorting ? 'Готово' : 'Упорядочить'}
            </button>
          )}
        </div>
      )}

      {exercises.length > 0 &&
        (sorting && !active ? (
          <ul className="flex flex-col gap-2">
            {workout.exercises.map((ex, i) => (
              <li key={ex.id} className="flex min-h-14 items-center gap-2 rounded-2xl bg-card py-1.5 pr-2 pl-4">
                <span className="min-w-0 flex-1 truncate text-[17px] font-semibold">{ex.name}</span>
                <MoveButton
                  label={`Поднять «${ex.name}»`}
                  up
                  disabled={i === 0}
                  onClick={() =>
                    mutateWorkout(workoutId, (w) => ({ ...w, exercises: editSets.move(w.exercises, i, -1) }))
                  }
                />
                <MoveButton
                  label={`Опустить «${ex.name}»`}
                  disabled={i === workout.exercises.length - 1}
                  onClick={() =>
                    mutateWorkout(workoutId, (w) => ({ ...w, exercises: editSets.move(w.exercises, i, 1) }))
                  }
                />
              </li>
            ))}
          </ul>
        ) : (
          <ul className="flex flex-col gap-2.5">
            {exercises.map((ex) => (
              <ExerciseCard key={ex.id} ex={ex} session={!!active} h={h} />
            ))}
          </ul>
        ))}

      {!sorting && (
        <div className="mt-3">
          <Button kind="secondary" onClick={() => openDialog({ kind: 'addExercise' })}>
            + Упражнение
          </Button>
        </div>
      )}

      {active && (
        <div className="mt-6 flex flex-col gap-2.5">
          <Button onClick={() => setDialog({ kind: 'finish' })}>Завершить тренировку</Button>
          <button
            onClick={() => setDialog({ kind: 'cancel' })}
            className="min-h-11 text-[16px] font-medium text-danger"
          >
            Отменить тренировку
          </button>
        </div>
      )}

      {!active && history.length > 0 && <History sessions={history} />}

      {/* ---------- панели ---------- */}
      <ProgressSheet ex={chartEx} onClose={() => setChartEx(null)} />
      <NameSheet
        open={dialog?.kind === 'addExercise'}
        title="Новое упражнение"
        placeholder="Например, жим лёжа"
        hint={active ? 'Добавить только в сегодняшнюю тренировку или ещё и в программу?' : undefined}
        actions={
          active
            ? [
                { label: 'Только сегодня', kind: 'secondary', onSubmit: (n) => addSessionExercise(active, n, false) },
                { label: 'Добавить в программу', onSubmit: (n) => addSessionExercise(active, n, true) },
              ]
            : [
                {
                  label: 'Добавить',
                  onSubmit: (n) =>
                    mutateWorkout(workoutId, (w) => ({
                      ...w,
                      exercises: [...w.exercises, { id: newId(), name: n, sets: [newSet()] }],
                    })),
                },
              ]
        }
        onClose={close}
      />
      <NameSheet
        open={dialog?.kind === 'rename'}
        title="Переименовать упражнение"
        initial={dialog?.kind === 'rename' ? dialog.ex.name : ''}
        placeholder="Название"
        actions={[
          {
            label: 'Сохранить',
            onSubmit: async (n) => {
              if (dialog?.kind !== 'rename') return
              await mutateWorkout(workoutId, (w) => ({
                ...w,
                exercises: editSets.rename(w.exercises, dialog.ex.id, n),
              }))
            },
          },
        ]}
        onClose={close}
      />
      <NameSheet
        open={dialog?.kind === 'editWorkout'}
        title="Тренировка"
        initial={workout.name}
        placeholder="Название тренировки"
        actions={[
          { label: 'Сохранить', onSubmit: (n) => mutateWorkout(workoutId, (w) => ({ ...w, name: n })) },
          {
            label: 'Удалить тренировку',
            kind: 'danger',
            onSubmit: () => {
              // панель названия закроется, после этого откроется вопрос об удалении
              setTimeout(() => setDialog({ kind: 'deleteWorkout' }), 50)
            },
          },
        ]}
        onClose={close}
      />
      <ActionSheet
        open={dialog?.kind === 'deleteWorkout'}
        title="Удалить тренировку?"
        text={`«${workout.name}» и вся её история будут удалены. Отменить это будет нельзя.`}
        actions={[
          {
            label: 'Удалить',
            kind: 'danger',
            onClick: async () => {
              onBack()
              await deleteWorkout(workoutId)
              toast('Тренировка удалена')
            },
          },
          { label: 'Отмена', onClick: () => {} },
        ]}
        onClose={close}
      />
      <ActionSheet
        open={dialog?.kind === 'removeExercise'}
        title={dialog?.kind === 'removeExercise' ? `Убрать «${dialog.ex.name}»?` : ''}
        text={active ? undefined : 'Упражнение удалится из программы.'}
        actions={
          dialog?.kind !== 'removeExercise'
            ? []
            : active
              ? [
                  { label: 'Только сегодня', onClick: () => removeSessionExercise(active, dialog.ex.id, false) },
                  {
                    label: 'Убрать из программы',
                    kind: 'danger',
                    onClick: () => removeSessionExercise(active, dialog.ex.id, true),
                  },
                ]
              : [
                  {
                    label: 'Удалить упражнение',
                    kind: 'danger',
                    onClick: () =>
                      mutateWorkout(workoutId, (w) => ({
                        ...w,
                        exercises: w.exercises.filter((e) => e.id !== dialog.ex.id),
                      })),
                  },
                  { label: 'Отмена', onClick: () => {} },
                ]
        }
        onClose={close}
      />
      <ActionSheet
        open={dialog?.kind === 'finish'}
        title="Завершить тренировку?"
        text={
          <>
            Отмечено {sets.done} из {sets.total} подходов. Веса и повторы сохранятся и подставятся в следующий раз.
          </>
        }
        actions={[
          {
            label: 'Завершить',
            kind: 'primary',
            onClick: async () => {
              if (active) await finishSession(active)
              toast('Тренировка сохранена')
            },
          },
          { label: 'Продолжить тренировку', onClick: () => {} },
        ]}
        onClose={close}
      />
      <ActionSheet
        open={dialog?.kind === 'cancel'}
        title="Отменить тренировку?"
        text="Сегодняшняя тренировка не сохранится, программа не изменится."
        actions={[
          {
            label: 'Отменить тренировку',
            kind: 'danger',
            onClick: async () => {
              if (active) await cancelSession(active.id)
              toast('Тренировка отменена')
            },
          },
          { label: 'Назад к тренировке', onClick: () => {} },
        ]}
        onClose={close}
      />
    </div>
  )
}

function MoveButton({
  label,
  up,
  disabled,
  onClick,
}: {
  label: string
  up?: boolean
  disabled: boolean
  onClick: () => void
}) {
  return (
    <button
      onClick={onClick}
      disabled={disabled}
      aria-label={label}
      className="grid size-11 shrink-0 place-items-center rounded-full bg-bg text-ink active:scale-95 disabled:opacity-25"
    >
      <IconChevron className={`size-5 ${up ? '-rotate-90' : 'rotate-90'}`} />
    </button>
  )
}

function Back({ onBack }: { onBack: () => void }) {
  return (
    <button onClick={onBack} className="-ml-2 flex min-h-11 items-center gap-0.5 px-1 text-[17px] text-accent">
      <IconChevron className="size-5 rotate-180" />
      Спорт
    </button>
  )
}

function History({ sessions }: { sessions: Session[] }) {
  const [open, setOpen] = useState<string | null>(null)
  return (
    <section className="mt-8">
      <h2 className="mb-2 px-1 text-[20px] font-bold">История</h2>
      <ul className="flex flex-col gap-2">
        {sessions.map((s) => {
          const c = countSets(s.exercises)
          const isOpen = open === s.id
          return (
            <li key={s.id} className="rounded-2xl bg-card">
              <button
                onClick={() => setOpen(isOpen ? null : s.id)}
                aria-expanded={isOpen}
                className="flex min-h-14 w-full items-center gap-3 px-4 py-2.5 text-left"
              >
                <span className="flex-1">
                  <span className="block font-semibold first-letter:uppercase">{formatShortDay(s.date)}</span>
                  <span className="block text-[14px] text-mut">
                    {duration(s)} · {c.done} из {c.total} подходов
                  </span>
                </span>
                <IconChevron className={`size-5 text-mut transition-transform ${isOpen ? 'rotate-90' : ''}`} />
              </button>
              {isOpen && (
                <ul className="px-4 pb-3 text-[15px]">
                  {s.exercises.map((e) => (
                    <li key={e.id} className="flex gap-3 border-t border-line py-2">
                      <span className="min-w-0 flex-1">{e.name}</span>
                      <span className="text-right text-mut tabular-nums">
                        {e.sets.length ? e.sets.map(setLabel).join(' · ') : '—'}
                      </span>
                    </li>
                  ))}
                </ul>
              )}
            </li>
          )
        })}
      </ul>
      <p className="mt-2 px-1 text-[13px] text-mut">Запись «60×10» — 60 кг на 10 повторов.</p>
    </section>
  )
}
