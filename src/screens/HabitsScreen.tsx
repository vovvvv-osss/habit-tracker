import { useState } from 'react'
import { moveHabit } from '../lib/actions'
import type { DateKey } from '../lib/dates'
import { computeStreaks, daysOn, scheduleLabel, targetLabel, type Habit } from '../lib/habits'
import { useHabitsData } from '../lib/hooks'
import { IconChevron, IconFlame, IconPlus } from '../components/Icons'
import { EmptyState } from '../components/ui'

export function HabitsScreen({
  today,
  onAdd,
  onOpen,
  onBack,
}: {
  today: DateKey
  onAdd: () => void
  onOpen: (h: Habit) => void
  onBack: () => void
}) {
  const data = useHabitsData()
  const [sorting, setSorting] = useState(false)
  if (!data) return null
  const { habits, archived } = data

  return (
    <div className="px-4">
      <div className="pt-3">
        <button onClick={onBack} className="-ml-2 flex min-h-11 items-center gap-0.5 px-1 text-[17px] text-accent">
          <IconChevron className="size-5 rotate-180" />
          Сегодня
        </button>
      </div>
      <header className="flex items-center justify-between gap-2 pt-1 pb-5">
        <h1 className="text-[34px] leading-tight font-bold tracking-tight">Привычки</h1>
        <div className="flex items-center gap-1">
          {habits.length > 1 && (
            <button
              onClick={() => setSorting((s) => !s)}
              className="min-h-11 rounded-full px-3 text-[16px] font-medium text-accent"
            >
              {sorting ? 'Готово' : 'Упорядочить'}
            </button>
          )}
          {!sorting && (
            <button
              onClick={onAdd}
              aria-label="Новая привычка"
              className="grid size-12 place-items-center rounded-full bg-accent text-white shadow-sm active:scale-95"
            >
              <IconPlus className="size-6" />
            </button>
          )}
        </div>
      </header>

      {habits.length === 0 ? (
        <EmptyState
          emoji="✅"
          title={archived.length ? 'Активных привычек нет' : 'Привычек пока нет'}
          text="Добавьте привычку, а отмечать её можно на экране «Сегодня»."
          action={{ label: 'Добавить привычку', onClick: onAdd }}
        />
      ) : (
        <ul className="flex flex-col gap-2.5">
          {habits.map((h, i) =>
            sorting ? (
              <li key={h.id} className="flex items-center gap-3 rounded-2xl bg-card py-2 pr-2 pl-3">
                <Emoji h={h} />
                <span className="min-w-0 flex-1 truncate text-[17px] font-semibold">{h.name}</span>
                <ArrowButton
                  label={`Поднять «${h.name}»`}
                  disabled={i === 0}
                  onClick={() => moveHabit(habits, i, -1)}
                  up
                />
                <ArrowButton
                  label={`Опустить «${h.name}»`}
                  disabled={i === habits.length - 1}
                  onClick={() => moveHabit(habits, i, 1)}
                />
              </li>
            ) : (
              <li key={h.id}>
                <HabitRow h={h} today={today} done={data.done.get(h.id)} onOpen={onOpen} />
              </li>
            ),
          )}
        </ul>
      )}

      {habits.length > 0 && !sorting && (
        <p className="mt-4 px-1 text-[14px] leading-snug text-mut">
          Серия считается только по дням из расписания. Пропуск запланированного дня обнуляет её, а сегодняшний день не
          обнуляет, пока он не закончился. Нажмите на привычку, чтобы увидеть статистику.
        </p>
      )}

      {archived.length > 0 && !sorting && (
        <section className="mt-8">
          <h2 className="mb-2 px-1 text-[20px] font-bold">Архив</h2>
          <ul className="flex flex-col gap-2.5 opacity-75">
            {archived.map((h) => (
              <li key={h.id}>
                <HabitRow h={h} today={today} done={data.done.get(h.id)} onOpen={onOpen} />
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  )
}

function Emoji({ h }: { h: Habit }) {
  return (
    <span
      className="grid size-12 shrink-0 place-items-center rounded-xl text-2xl"
      style={{ background: h.color + '26' }}
      aria-hidden
    >
      {h.emoji}
    </span>
  )
}

function HabitRow({
  h,
  today,
  done,
  onOpen,
}: {
  h: Habit
  today: DateKey
  done?: Set<DateKey>
  onOpen: (h: Habit) => void
}) {
  const { current, best } = computeStreaks(h, done ?? new Set(), today)
  const sub = h.archived ? 'В архиве' : scheduleLabel(daysOn(h, today) ?? [])
  return (
    <button
      onClick={() => onOpen(h)}
      className="flex w-full items-center gap-3 rounded-2xl bg-card py-3 pr-3 pl-3 text-left active:opacity-70"
    >
      <Emoji h={h} />
      <span className="min-w-0 flex-1">
        <span className="block truncate text-[17px] font-semibold">{h.name}</span>
        <span className="block truncate text-[14px] text-mut">
          {sub}
          {h.type === 'count' && ` · ${targetLabel(h)}`}
        </span>
      </span>
      <span className="text-right">
        <span className="flex items-center justify-end gap-1 text-[20px] font-bold tabular-nums">
          <IconFlame className="size-4" style={{ color: h.color }} />
          {current}
        </span>
        <span className="block text-[13px] whitespace-nowrap text-mut">лучшая {best}</span>
      </span>
      <IconChevron className="size-5 shrink-0 text-mut" />
    </button>
  )
}

function ArrowButton({
  label,
  disabled,
  onClick,
  up,
}: {
  label: string
  disabled: boolean
  onClick: () => void
  up?: boolean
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
