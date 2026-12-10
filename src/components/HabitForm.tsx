import { useState, type FormEvent } from 'react'
import { deleteHabit, saveHabit } from '../lib/actions'
import { WEEKDAYS_SHORT, type DateKey } from '../lib/dates'
import { ALL_DAYS, daysOn, HABIT_COLORS, HABIT_EMOJI, type Habit } from '../lib/habits'
import { toast } from '../lib/toast'
import { Button, Segmented, Sheet } from './ui'

/** Первый символ строки с учётом составных эмодзи (флаги, ✍️ и т. п.) */
function firstGrapheme(s: string): string {
  const seg = (Intl as unknown as { Segmenter?: typeof Intl.Segmenter }).Segmenter
  if (seg) return [...new seg('ru', { granularity: 'grapheme' }).segment(s)][0]?.segment ?? ''
  return [...s][0] ?? ''
}

export function HabitForm({
  open,
  habit,
  today,
  onClose,
  onDeleted,
}: {
  open: boolean
  habit?: Habit
  today: DateKey
  onClose: () => void
  onDeleted?: () => void
}) {
  return (
    <Sheet open={open} onClose={onClose} title={habit ? 'Изменить привычку' : 'Новая привычка'}>
      {/* key пересоздаёт форму с чистыми полями при каждом открытии */}
      {open && (
        <HabitFormBody key={habit?.id ?? 'new'} habit={habit} today={today} onClose={onClose} onDeleted={onDeleted} />
      )}
    </Sheet>
  )
}

function HabitFormBody({
  habit,
  today,
  onClose,
  onDeleted,
}: {
  habit?: Habit
  today: DateKey
  onClose: () => void
  onDeleted?: () => void
}) {
  const initialDays = habit ? (daysOn(habit, today) ?? ALL_DAYS) : ALL_DAYS
  const [name, setName] = useState(habit?.name ?? '')
  const [emoji, setEmoji] = useState(habit?.emoji ?? HABIT_EMOJI[0])
  const [color, setColor] = useState(
    () => habit?.color ?? HABIT_COLORS[Math.floor(Math.random() * HABIT_COLORS.length)],
  )
  const [mode, setMode] = useState<'daily' | 'days'>(initialDays.length === 7 ? 'daily' : 'days')
  const [days, setDays] = useState<number[]>(initialDays.length === 7 ? [1, 2, 3, 4, 5] : initialDays)
  const [type, setType] = useState<'check' | 'count'>(habit?.type ?? 'check')
  const [target, setTarget] = useState(habit?.type === 'count' ? String(habit.target).replace('.', ',') : '')
  const [unit, setUnit] = useState(habit?.unit ?? '')
  const [confirmDelete, setConfirmDelete] = useState(false)
  const [error, setError] = useState('')

  const finalDays = mode === 'daily' ? ALL_DAYS : days
  const targetChanged =
    !!habit && (type !== habit.type || (type === 'count' && Number(target.replace(',', '.')) !== habit.target))
  const scheduleChanged = !!habit && [...finalDays].sort().join() !== [...initialDays].sort().join()

  async function submit(e: FormEvent) {
    e.preventDefault()
    const n = name.trim()
    if (!n) return setError('Введите название')
    if (!finalDays.length) return setError('Выберите хотя бы один день')
    const t = Number(target.replace(',', '.'))
    if (type === 'count' && !(t > 0)) return setError('Укажите цель на день — число больше нуля')
    await saveHabit({ name: n, emoji, color, days: finalDays, type, target: t, unit: unit.trim() }, habit, today)
    toast(habit ? 'Сохранено' : 'Привычка добавлена')
    onClose()
  }

  async function remove() {
    if (!habit) return
    await deleteHabit(habit.id)
    toast('Привычка удалена')
    onDeleted?.()
    onClose()
  }

  const toggleDay = (d: number) => setDays((cur) => (cur.includes(d) ? cur.filter((x) => x !== d) : [...cur, d]))

  return (
    <form onSubmit={submit} className="flex flex-col gap-6 pt-2">
      <div className="flex items-center gap-3">
        <span
          className="grid size-14 shrink-0 place-items-center rounded-2xl text-3xl"
          style={{ background: color + '26' }}
          aria-hidden
        >
          {emoji}
        </span>
        <label className="flex-1">
          <span className="sr-only">Название</span>
          <input
            value={name}
            onChange={(e) => {
              setName(e.target.value)
              setError('')
            }}
            maxLength={60}
            placeholder="Например, выпить воды"
            autoFocus={!habit}
            enterKeyHint="done"
            className="h-14 w-full rounded-2xl border border-line bg-card px-4 text-[17px] outline-none focus:border-accent"
          />
        </label>
      </div>

      <fieldset>
        <legend className="mb-2 font-semibold">Как отмечать</legend>
        <Segmented
          value={type}
          options={[
            ['check', 'Галочка'],
            ['count', 'Количество'],
          ]}
          onChange={(v) => {
            setType(v)
            setError('')
          }}
        />
        {type === 'count' && (
          <div className="mt-3 grid grid-cols-[minmax(0,1fr)_minmax(0,1.4fr)] gap-2">
            <label className="text-[15px] text-mut">
              Цель на день
              <input
                value={target}
                onChange={(e) => {
                  setTarget(e.target.value.replace(/[^0-9.,]/g, ''))
                  setError('')
                }}
                inputMode="decimal"
                placeholder="20"
                className="mt-1 h-12 w-full rounded-xl border border-line bg-card px-3 text-[17px] text-ink outline-none focus:border-accent"
              />
            </label>
            <label className="text-[15px] text-mut">
              Единица
              <input
                value={unit}
                onChange={(e) => setUnit(e.target.value)}
                maxLength={16}
                placeholder="страниц"
                className="mt-1 h-12 w-full rounded-xl border border-line bg-card px-3 text-[17px] text-ink outline-none focus:border-accent"
              />
            </label>
          </div>
        )}
        {type === 'check' && <p className="mt-2 text-[14px] text-mut">Одно нажатие — выполнено.</p>}
        {type === 'count' && (
          <p className="mt-2 text-[14px] text-mut">Привычка выполнена, когда за день набрано не меньше цели.</p>
        )}
        {targetChanged && (
          <p className="mt-1 text-[14px] text-mut">Новая цель начнёт действовать с сегодняшнего дня.</p>
        )}
      </fieldset>

      <fieldset>
        <legend className="mb-2 font-semibold">Иконка</legend>
        <div className="grid grid-cols-8 gap-1.5">
          {HABIT_EMOJI.map((e) => (
            <button
              type="button"
              key={e}
              onClick={() => setEmoji(e)}
              aria-label={`Иконка ${e}`}
              aria-pressed={emoji === e}
              className={`grid aspect-square place-items-center rounded-xl text-2xl ${
                emoji === e ? 'bg-card ring-2 ring-accent' : 'bg-card/60'
              }`}
            >
              {e}
            </button>
          ))}
        </div>
        <label className="mt-2 flex items-center gap-3 text-[15px] text-mut">
          Или свой эмодзи:
          <input
            value=""
            onChange={(e) => {
              const g = firstGrapheme(e.target.value.trim())
              if (g) setEmoji(g)
            }}
            placeholder="😀"
            className="h-11 w-16 rounded-xl border border-line bg-card text-center text-xl outline-none focus:border-accent"
          />
        </label>
      </fieldset>

      <fieldset>
        <legend className="mb-2 font-semibold">Цвет</legend>
        <div className="flex flex-wrap gap-2.5">
          {HABIT_COLORS.map((c) => (
            <button
              type="button"
              key={c}
              onClick={() => setColor(c)}
              aria-label={`Цвет ${c}`}
              aria-pressed={color === c}
              className="grid size-11 place-items-center rounded-full"
              style={{ background: c, boxShadow: color === c ? `0 0 0 3px var(--bg), 0 0 0 5px ${c}` : undefined }}
            />
          ))}
        </div>
      </fieldset>

      <fieldset>
        <legend className="mb-2 font-semibold">Расписание</legend>
        <Segmented
          value={mode}
          options={[
            ['daily', 'Каждый день'],
            ['days', 'По дням недели'],
          ]}
          onChange={(m) => {
            setMode(m)
            setError('')
          }}
        />
        {mode === 'days' && (
          <div className="mt-3 grid grid-cols-7 gap-1.5">
            {WEEKDAYS_SHORT.map((w, i) => {
              const on = days.includes(i + 1)
              return (
                <button
                  type="button"
                  key={w}
                  onClick={() => {
                    toggleDay(i + 1)
                    setError('')
                  }}
                  aria-pressed={on}
                  className={`min-h-11 rounded-xl text-[15px] font-semibold ${
                    on ? 'text-white' : 'border border-line bg-card text-ink'
                  }`}
                  style={on ? { background: color } : undefined}
                >
                  {w}
                </button>
              )
            })}
          </div>
        )}
        {scheduleChanged && (
          <p className="mt-2 text-[14px] text-mut">Новое расписание начнёт действовать с сегодняшнего дня.</p>
        )}
      </fieldset>

      {error && (
        <p role="alert" className="-mt-2 font-medium text-danger">
          {error}
        </p>
      )}

      <Button type="submit">{habit ? 'Сохранить' : 'Добавить привычку'}</Button>

      {habit &&
        (confirmDelete ? (
          <div className="rounded-2xl bg-card p-4">
            <p className="mb-3">
              Удалить «{habit.name}»? Вся история отметок этой привычки тоже удалится. Отменить это будет нельзя.
            </p>
            <div className="grid grid-cols-2 gap-2">
              <Button kind="secondary" onClick={() => setConfirmDelete(false)}>
                Отмена
              </Button>
              <Button kind="danger" onClick={remove}>
                Удалить
              </Button>
            </div>
          </div>
        ) : (
          <Button kind="danger" onClick={() => setConfirmDelete(true)}>
            Удалить привычку
          </Button>
        ))}
    </form>
  )
}
