import { useState, type CSSProperties } from 'react'
import { archiveHabit, deleteHabit, unarchiveHabit } from '../lib/actions'
import { WEEKDAYS_SHORT, fromKey, type DateKey } from '../lib/dates'
import {
  computeStreaks,
  daysOn,
  formatNum,
  isScheduled,
  lastActiveDays,
  scheduleLabel,
  targetLabel,
  type Habit,
  type HabitLog,
} from '../lib/habits'
import { useHabitsData } from '../lib/hooks'
import { monthGrid, monthTitle, periodRates, ratePct, type Rate } from '../lib/stats'
import { toast } from '../lib/toast'
import { IconChevron, IconFlame } from '../components/Icons'
import { Button, ProgressRing } from '../components/ui'

export function HabitDetailScreen({
  habitId,
  today,
  backLabel = 'Привычки',
  onBack,
  onEdit,
}: {
  habitId: string
  today: DateKey
  /** Подпись кнопки «назад»: откуда открыли привычку */
  backLabel?: string
  onBack: () => void
  onEdit: (h: Habit) => void
}) {
  const data = useHabitsData()
  const [month, setMonth] = useState(() => {
    const d = fromKey(today)
    return { y: d.getFullYear(), m: d.getMonth() }
  })
  const [confirmDelete, setConfirmDelete] = useState(false)

  if (!data) return null
  const h = [...data.habits, ...data.archived].find((x) => x.id === habitId)
  if (!h) {
    return (
      <div className="px-4 pt-4">
        <BackButton onBack={onBack} label={backLabel} />
        <p className="mt-6 text-mut">Привычка не найдена.</p>
      </div>
    )
  }

  const done = data.done.get(h.id) ?? new Set<DateKey>()
  const logs = data.logs.get(h.id) ?? new Map<DateKey, HabitLog>()
  const { current, best } = computeStreaks(h, done, today)
  const rates = periodRates(h, done, today)
  const days = h.archived ? lastActiveDays(h) : (daysOn(h, today) ?? [])

  const shift = (n: number) =>
    setMonth(({ y, m }) => {
      const d = new Date(y, m + n, 1)
      return { y: d.getFullYear(), m: d.getMonth() }
    })
  const todayDate = fromKey(today)
  const isCurrentMonth = month.y === todayDate.getFullYear() && month.m === todayDate.getMonth()
  const startDate = fromKey(h.startDate)
  const isStartMonth = month.y === startDate.getFullYear() && month.m === startDate.getMonth()

  return (
    <div className="px-4 pb-4">
      <div className="flex items-center justify-between pt-3">
        <BackButton onBack={onBack} label={backLabel} />
        {!h.archived && (
          <button onClick={() => onEdit(h)} className="min-h-11 px-2 text-[17px] font-medium text-accent">
            Изменить
          </button>
        )}
      </div>

      <header className="flex items-center gap-4 pt-2 pb-5">
        <span
          className="grid size-16 shrink-0 place-items-center rounded-2xl text-4xl"
          style={{ background: h.color + '26' }}
          aria-hidden
        >
          {h.emoji}
        </span>
        <div className="min-w-0">
          <h1 className="text-[26px] leading-tight font-bold tracking-tight">{h.name}</h1>
          <p className="text-[15px] text-mut">
            {h.archived ? 'В архиве' : scheduleLabel(days)}
            {h.type === 'count' && ` · ${targetLabel(h)}`}
          </p>
        </div>
      </header>

      <div className="grid grid-cols-2 gap-2.5">
        <StreakCard label="Текущая серия" value={current} color={h.color} />
        <StreakCard label="Лучшая серия" value={best} color={h.color} />
      </div>

      <section className="mt-2.5 grid grid-cols-3 gap-2.5" aria-label="Процент выполнения">
        <RateCard label="Неделя" rate={rates.week} color={h.color} />
        <RateCard label="Месяц" rate={rates.month} color={h.color} />
        <RateCard label="Всё время" rate={rates.all} color={h.color} />
      </section>

      <section className="mt-2.5 rounded-2xl bg-card p-3" aria-label="Календарь">
        <div className="mb-2 flex items-center justify-between">
          <button
            onClick={() => shift(-1)}
            disabled={isStartMonth}
            aria-label="Предыдущий месяц"
            className="grid size-11 place-items-center rounded-full text-accent disabled:opacity-25"
          >
            <IconChevron className="size-5 rotate-180" />
          </button>
          <h2 className="text-[17px] font-semibold">{monthTitle(month.y, month.m)}</h2>
          <button
            onClick={() => shift(1)}
            disabled={isCurrentMonth}
            aria-label="Следующий месяц"
            className="grid size-11 place-items-center rounded-full text-accent disabled:opacity-25"
          >
            <IconChevron className="size-5" />
          </button>
        </div>
        <div className="grid grid-cols-7 gap-y-1 text-center">
          {WEEKDAYS_SHORT.map((w) => (
            <div key={w} className="pb-1 text-[12px] font-medium text-mut">
              {w}
            </div>
          ))}
          {monthGrid(month.y, month.m)
            .flat()
            .map((d, i) =>
              d ? <DayCell key={d} h={h} date={d} today={today} log={logs.get(d)} /> : <div key={'e' + i} />,
            )}
        </div>
        <div className="mt-3 flex flex-wrap justify-center gap-x-4 gap-y-1 text-[13px] text-mut">
          <Legend style={{ background: h.color }}>выполнено</Legend>
          {h.type === 'count' && <Legend style={{ background: h.color + '59' }}>частично</Legend>}
          <Legend style={{ boxShadow: 'inset 0 0 0 1.5px var(--line)' }}>пропущено</Legend>
        </div>
      </section>

      <div className="mt-6 flex flex-col gap-2.5">
        {h.archived ? (
          <>
            <Button
              onClick={async () => {
                await unarchiveHabit(h, today)
                toast('Привычка возвращена')
              }}
            >
              Вернуть из архива
            </Button>
            {confirmDelete ? (
              <div className="rounded-2xl bg-card p-4">
                <p className="mb-3">Удалить «{h.name}» вместе со всей историей? Отменить это будет нельзя.</p>
                <div className="grid grid-cols-2 gap-2">
                  <Button kind="secondary" onClick={() => setConfirmDelete(false)}>
                    Отмена
                  </Button>
                  <Button
                    kind="danger"
                    onClick={async () => {
                      await deleteHabit(h.id)
                      toast('Привычка удалена')
                      onBack()
                    }}
                  >
                    Удалить
                  </Button>
                </div>
              </div>
            ) : (
              <Button kind="danger" onClick={() => setConfirmDelete(true)}>
                Удалить привычку
              </Button>
            )}
          </>
        ) : (
          <>
            <Button
              kind="secondary"
              onClick={async () => {
                await archiveHabit(h, today)
                toast('Привычка в архиве')
                onBack()
              }}
            >
              Отправить в архив
            </Button>
            <p className="px-1 text-[14px] leading-snug text-mut">
              В архиве привычка не показывается на «Сегодня». История и серия сохраняются: дни в архиве серию не
              обнуляют.
            </p>
          </>
        )}
      </div>
    </div>
  )
}

function BackButton({ onBack, label }: { onBack: () => void; label: string }) {
  return (
    <button onClick={onBack} className="-ml-2 flex min-h-11 items-center gap-0.5 px-1 text-[17px] text-accent">
      <IconChevron className="size-5 rotate-180" />
      {label}
    </button>
  )
}

function StreakCard({ label, value, color }: { label: string; value: number; color: string }) {
  return (
    <div className="rounded-2xl bg-card p-4">
      <p className="text-[14px] text-mut">{label}</p>
      <p className="mt-1 flex items-center gap-1.5 text-[30px] leading-none font-bold tabular-nums">
        <IconFlame className="size-6" style={{ color }} />
        {value}
      </p>
    </div>
  )
}

function RateCard({ label, rate, color }: { label: string; rate: Rate; color: string }) {
  const pct = ratePct(rate)
  return (
    <div className="flex flex-col items-center rounded-2xl bg-card px-1 py-3">
      <ProgressRing value={pct === null ? 0 : pct / 100} size={64} stroke={6} color={color}>
        <span className="text-[14px] font-bold tabular-nums">{pct === null ? '—' : `${pct}%`}</span>
      </ProgressRing>
      <p className="mt-1.5 text-[14px] font-medium">{label}</p>
      <p className="text-[12px] text-mut tabular-nums">{rate.total ? `${rate.done} из ${rate.total}` : 'нет дней'}</p>
    </div>
  )
}

function DayCell({ h, date, today, log }: { h: Habit; date: DateKey; today: DateKey; log?: HabitLog }) {
  const n = fromKey(date).getDate()
  const outside = date < h.startDate || date > today
  const scheduled = isScheduled(h, date)
  const isDone = !!log && log.value >= log.target
  const partial = !!log && !isDone
  const missed = !outside && scheduled && !log && date !== today

  let style: CSSProperties = {}
  let cls = 'text-ink'
  if (isDone) {
    style = { background: h.color }
    cls = 'text-white font-semibold'
  } else if (partial) {
    style = { background: h.color + '59' }
    cls = 'font-semibold'
  } else if (missed) {
    style = { boxShadow: 'inset 0 0 0 1.5px var(--line)' }
  } else if (outside || !scheduled) {
    cls = 'text-mut opacity-50'
  }
  if (date === today && !isDone) style = { ...style, boxShadow: `inset 0 0 0 2px ${h.color}` }

  const state = isDone ? 'выполнено' : partial ? `частично: ${formatNum(log!.value)}` : missed ? 'пропущено' : ''
  return (
    <div className="grid place-items-center py-0.5" aria-label={`${n}${state ? ', ' + state : ''}`}>
      <span className={`grid size-9 place-items-center rounded-full text-[15px] tabular-nums ${cls}`} style={style}>
        {n}
      </span>
    </div>
  )
}

function Legend({ style, children }: { style: CSSProperties; children: string }) {
  return (
    <span className="flex items-center gap-1.5">
      <span className="inline-block size-3 rounded-full" style={style} />
      {children}
    </span>
  )
}
