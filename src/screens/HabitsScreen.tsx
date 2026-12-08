import type { DateKey } from '../lib/dates'
import { computeStreaks, daysOn, scheduleLabel, type Habit } from '../lib/habits'
import { useHabitsData } from '../lib/hooks'
import { IconChevron, IconFlame, IconPlus } from '../components/Icons'
import { Button } from '../components/ui'

export function HabitsScreen({
  today,
  onAdd,
  onEdit,
}: {
  today: DateKey
  onAdd: () => void
  onEdit: (h: Habit) => void
}) {
  const data = useHabitsData()
  if (!data) return null

  return (
    <div className="px-4">
      <header className="flex items-center justify-between pt-4 pb-5">
        <h1 className="text-[34px] leading-tight font-bold tracking-tight">Привычки</h1>
        <button
          onClick={onAdd}
          aria-label="Новая привычка"
          className="grid size-12 place-items-center rounded-full bg-accent text-white shadow-sm active:scale-95"
        >
          <IconPlus className="size-6" />
        </button>
      </header>

      {data.habits.length === 0 ? (
        <div className="rounded-2xl bg-card p-6 text-center">
          <p className="text-[17px] font-semibold">Привычек пока нет</p>
          <p className="mt-1 mb-4 text-[15px] text-mut">Добавьте первую, а отмечать её можно на экране «Сегодня».</p>
          <Button onClick={onAdd}>Добавить привычку</Button>
        </div>
      ) : (
        <ul className="flex flex-col gap-2.5">
          {data.habits.map((h) => {
            const { current, best } = computeStreaks(h, data.done.get(h.id) ?? new Set(), today)
            return (
              <li key={h.id}>
                <button
                  onClick={() => onEdit(h)}
                  className="flex w-full items-center gap-3 rounded-2xl bg-card py-3 pr-3 pl-3 text-left active:opacity-70"
                >
                  <span
                    className="grid size-12 shrink-0 place-items-center rounded-xl text-2xl"
                    style={{ background: h.color + '26' }}
                    aria-hidden
                  >
                    {h.emoji}
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-[17px] font-semibold">{h.name}</span>
                    <span className="block text-[14px] text-mut">{scheduleLabel(daysOn(h, today) ?? [])}</span>
                  </span>
                  <span className="text-right">
                    <span className="flex items-center justify-end gap-1 text-[20px] font-bold tabular-nums">
                      <IconFlame className="size-4" style={{ color: h.color }} />
                      {current}
                    </span>
                    <span className="block text-[13px] text-mut">лучшая {best}</span>
                  </span>
                  <IconChevron className="size-5 shrink-0 text-mut" />
                </button>
              </li>
            )
          })}
        </ul>
      )}
      {data.habits.length > 0 && (
        <p className="mt-4 px-1 text-[14px] leading-snug text-mut">
          Серия считается только по дням из расписания. Пропуск запланированного дня обнуляет её, а сегодняшний день не
          обнуляет, пока он не закончился.
        </p>
      )}
    </div>
  )
}
