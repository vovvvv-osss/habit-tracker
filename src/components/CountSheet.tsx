import { useState } from 'react'
import { setHabitValue } from '../lib/actions'
import type { DateKey } from '../lib/dates'
import { formatNum, type Habit } from '../lib/habits'
import { IconCheck } from './Icons'
import { xpBurst } from '../lib/xpBurst'
import { Button, ProgressRing, Sheet } from './ui'

/** Ввод значения количественной привычки за день: число или кнопки − / + */
export function CountSheet({
  habit,
  value,
  date,
  xpText,
  onClose,
}: {
  habit?: Habit
  value: number
  date: DateKey
  /** Что показать при достижении цели, например «+10 XP» */
  xpText: string
  onClose: () => void
}) {
  return (
    <Sheet open={!!habit} onClose={onClose} title={habit?.name ?? ''}>
      {habit && <CountBody key={habit.id} habit={habit} value={value} date={date} xpText={xpText} onClose={onClose} />}
    </Sheet>
  )
}

function CountBody({
  habit,
  value,
  date,
  xpText,
  onClose,
}: {
  habit: Habit
  value: number
  date: DateKey
  xpText: string
  onClose: () => void
}) {
  const [text, setText] = useState(value ? String(value).replace('.', ',') : '')
  const num = Number(text.replace(',', '.')) || 0
  const done = num >= habit.target

  const set = (v: number, el?: Element) => {
    const n = Math.max(0, Math.round(v * 100) / 100)
    if (!done && n >= habit.target && el && xpText) xpBurst(el, xpText)
    setText(n ? String(n).replace('.', ',') : '')
    void setHabitValue(habit, date, n)
  }

  const stepBtn =
    'grid size-16 shrink-0 place-items-center rounded-full text-[32px] font-medium leading-none active:scale-95'

  return (
    <div className="flex flex-col items-center gap-5 pt-2">
      <div data-count-ring>
        <ProgressRing value={num / habit.target} size={150} stroke={12} color={habit.color}>
          <div className="text-center">
            {done ? (
              <IconCheck className="mx-auto size-10" />
            ) : (
              <span className="text-[34px] leading-none font-bold tabular-nums">{formatNum(num)}</span>
            )}
            <span className="mt-1 block text-[14px] text-mut">
              из {formatNum(habit.target)} {habit.unit}
            </span>
          </div>
        </ProgressRing>
      </div>

      <div className="flex w-full items-center justify-center gap-4">
        <button
          type="button"
          onClick={(e) => set(num - 1, e.currentTarget)}
          aria-label="Минус один"
          className={stepBtn}
          style={{ background: habit.color + '26', color: habit.color }}
        >
          −
        </button>
        <label className="w-28">
          <span className="sr-only">Значение за сегодня</span>
          <input
            value={text}
            onChange={(e) => {
              const t = e.target.value.replace(/[^0-9.,]/g, '')
              setText(t)
              void setHabitValue(habit, date, Number(t.replace(',', '.')) || 0)
            }}
            inputMode="decimal"
            placeholder="0"
            className="h-16 w-full rounded-2xl border border-line bg-card text-center text-[28px] font-bold tabular-nums outline-none focus:border-accent"
          />
        </label>
        <button
          type="button"
          onClick={(e) => set(num + 1, e.currentTarget)}
          aria-label="Плюс один"
          className={stepBtn}
          style={{ background: habit.color, color: '#fff' }}
        >
          +
        </button>
      </div>

      <div className="grid w-full grid-cols-2 gap-2">
        <Button
          kind="secondary"
          onClick={() => set(habit.target, document.querySelector('[data-count-ring]') ?? undefined)}
          disabled={done}
        >
          Вся цель: {formatNum(habit.target)}
        </Button>
        <Button kind="secondary" onClick={() => set(0)} disabled={!num}>
          Сбросить
        </Button>
      </div>
      <Button onClick={onClose}>Готово</Button>
    </div>
  )
}
