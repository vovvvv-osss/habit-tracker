import { useEffect, useRef, useState, type FormEvent } from 'react'
import type { DateKey } from '../lib/dates'
import {
  addStep,
  createGoal,
  deleteGoal,
  deleteStep,
  GOAL_EMOJI,
  updateGoal,
  updateStep,
  type Goal,
  type Step,
} from '../lib/goals'
import { releaseKeyboard } from '../lib/keyboard'
import { numText, parseNum } from '../lib/num'
import { firstGrapheme } from '../lib/text'
import { toast } from '../lib/toast'
import { Button, Sheet } from './ui'

const field = 'w-full rounded-2xl border border-line bg-card px-4 text-[17px] text-ink outline-none focus:border-accent'

/** Новая цель или изменение цели */
export function GoalForm({
  open,
  goal,
  today,
  onClose,
  onCreated,
  onDeleted,
}: {
  open: boolean
  goal?: Goal
  today: DateKey
  onClose: () => void
  onCreated?: (id: string) => void
  onDeleted?: () => void
}) {
  return (
    <Sheet open={open} onClose={onClose} title={goal ? 'Изменить цель' : 'Новая цель'}>
      {open && (
        <GoalBody
          key={goal?.id ?? 'new'}
          goal={goal}
          today={today}
          onClose={onClose}
          onCreated={onCreated}
          onDeleted={onDeleted}
        />
      )}
    </Sheet>
  )
}

function GoalBody({
  goal,
  today,
  onClose,
  onCreated,
  onDeleted,
}: {
  goal?: Goal
  today: DateKey
  onClose: () => void
  onCreated?: (id: string) => void
  onDeleted?: () => void
}) {
  const [title, setTitle] = useState(goal?.title ?? '')
  const [emoji, setEmoji] = useState(goal?.emoji ?? GOAL_EMOJI[0])
  const [why, setWhy] = useState(goal?.why ?? '')
  const [description, setDescription] = useState(goal?.description ?? '')
  const [deadline, setDeadline] = useState(goal?.deadline ?? '')
  const [confirmDelete, setConfirmDelete] = useState(false)
  const [error, setError] = useState('')
  const input = useRef<HTMLInputElement>(null)

  useEffect(() => {
    if (!goal) input.current?.focus()
    releaseKeyboard()
  }, [goal])

  async function submit(e: FormEvent) {
    e.preventDefault()
    const t = title.trim()
    if (!t) return setError('Напишите, какая у вас цель')
    const draft = { title: t, emoji, why: why.trim(), description: description.trim(), deadline: deadline || undefined }
    if (goal) {
      await updateGoal(goal.id, draft)
      toast('Сохранено')
    } else {
      const id = await createGoal(draft)
      toast('Цель создана')
      onCreated?.(id)
    }
    onClose()
  }

  return (
    <form onSubmit={submit} className="flex flex-col gap-5 pt-2">
      <div className="flex items-center gap-3">
        <span className="grid size-14 shrink-0 place-items-center rounded-2xl bg-accent/15 text-3xl" aria-hidden>
          {emoji}
        </span>
        <label className="flex-1">
          <span className="sr-only">Цель</span>
          <input
            ref={input}
            value={title}
            onChange={(e) => {
              setTitle(e.target.value)
              setError('')
            }}
            maxLength={80}
            placeholder="Например, собрать хоккейную амуницию"
            enterKeyHint="next"
            className={`h-14 ${field}`}
          />
        </label>
      </div>

      <fieldset>
        <legend className="mb-2 font-semibold">Иконка</legend>
        <div className="grid grid-cols-8 gap-1.5">
          {GOAL_EMOJI.map((e) => (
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

      <label className="block">
        <span className="mb-2 block font-semibold">Зачем мне это</span>
        <textarea
          value={why}
          onChange={(e) => setWhy(e.target.value)}
          rows={2}
          maxLength={300}
          placeholder="Например, играть в любительской лиге с осени"
          className={`min-h-20 py-3 ${field}`}
        />
      </label>

      <label className="block">
        <span className="mb-2 block font-semibold">
          Описание <span className="font-normal text-mut">— необязательно</span>
        </span>
        <textarea
          value={description}
          onChange={(e) => setDescription(e.target.value)}
          rows={2}
          maxLength={1000}
          placeholder="Детали, ссылки, размеры…"
          className={`min-h-20 py-3 ${field}`}
        />
      </label>

      <div>
        <span className="mb-2 block font-semibold">
          Срок <span className="font-normal text-mut">— необязательно</span>
        </span>
        <div className="flex gap-2">
          <input
            type="date"
            value={deadline}
            min={goal?.deadline && goal.deadline < today ? goal.deadline : today}
            onChange={(e) => setDeadline(e.target.value)}
            aria-label="Срок цели"
            className={`h-12 flex-1 ${field}`}
          />
          {deadline && (
            <button
              type="button"
              onClick={() => setDeadline('')}
              className="min-h-12 rounded-2xl border border-line px-3 text-[15px] font-semibold"
            >
              Без срока
            </button>
          )}
        </div>
      </div>

      {error && (
        <p role="alert" className="-mt-2 font-medium text-danger">
          {error}
        </p>
      )}

      <Button type="submit">{goal ? 'Сохранить' : 'Создать цель'}</Button>

      {goal &&
        (confirmDelete ? (
          <div className="rounded-2xl bg-card p-4">
            <p className="mb-3">Удалить цель «{goal.title}» вместе со всеми шагами? Отменить это будет нельзя.</p>
            <div className="grid grid-cols-2 gap-2">
              <Button kind="secondary" onClick={() => setConfirmDelete(false)}>
                Отмена
              </Button>
              <Button
                kind="danger"
                onClick={async () => {
                  await deleteGoal(goal.id)
                  toast('Цель удалена')
                  onDeleted?.()
                  onClose()
                }}
              >
                Удалить
              </Button>
            </div>
          </div>
        ) : (
          <Button kind="danger" onClick={() => setConfirmDelete(true)}>
            Удалить цель
          </Button>
        ))}
    </form>
  )
}

/**
 * Новый шаг или изменение шага. Новые шаги можно вводить подряд:
 * после «Добавить» поля очищаются, панель остаётся открытой.
 */
export function StepSheet({
  open,
  goalId,
  step,
  today,
  onClose,
}: {
  open: boolean
  goalId: string
  step?: Step
  today: DateKey
  onClose: () => void
}) {
  return (
    <Sheet open={open} onClose={onClose} title={step ? 'Шаг' : 'Новый шаг'}>
      {open && <StepBody key={step?.id ?? 'new'} goalId={goalId} step={step} today={today} onClose={onClose} />}
    </Sheet>
  )
}

function StepBody({
  goalId,
  step,
  today,
  onClose,
}: {
  goalId: string
  step?: Step
  today: DateKey
  onClose: () => void
}) {
  const [title, setTitle] = useState(step?.title ?? '')
  const [price, setPrice] = useState(numText(step?.price))
  const [due, setDue] = useState(step?.due ?? '')
  const [added, setAdded] = useState<string[]>([])
  const [error, setError] = useState('')
  const input = useRef<HTMLInputElement>(null)

  useEffect(() => {
    if (!step) input.current?.focus()
    releaseKeyboard()
  }, [step])

  async function submit(e: FormEvent) {
    e.preventDefault()
    const t = title.trim()
    if (!t) return setError('Напишите, что нужно сделать или купить')
    const p = parseNum(price)
    if (price.trim() && p === null) return setError('Цена — это число, например 12 000')
    const draft = { title: t, price: p ?? undefined, due: due || undefined }
    if (step) {
      await updateStep(goalId, step.id, draft)
      toast('Сохранено')
      onClose()
      return
    }
    await addStep(goalId, draft)
    setAdded((a) => [...a, t])
    setTitle('')
    setPrice('')
    setDue('')
    input.current?.focus()
  }

  return (
    <form onSubmit={submit} className="flex flex-col gap-4 pt-2">
      <label>
        <span className="sr-only">Шаг</span>
        <input
          ref={input}
          value={title}
          onChange={(e) => {
            setTitle(e.target.value)
            setError('')
          }}
          maxLength={120}
          placeholder="Например, купить шлем"
          enterKeyHint="done"
          className={`h-14 ${field}`}
        />
      </label>
      <div className="grid grid-cols-2 gap-2">
        <label className="text-[15px] text-mut">
          Цена, ₽ <span className="text-[13px]">— необяз.</span>
          <input
            value={price}
            onChange={(e) => {
              setPrice(e.target.value.replace(/[^0-9.,\s]/g, ''))
              setError('')
            }}
            inputMode="decimal"
            placeholder="0"
            className={`mt-1 h-12 tabular-nums ${field}`}
          />
        </label>
        <label className="text-[15px] text-mut">
          Срок <span className="text-[13px]">— необяз.</span>
          <input
            type="date"
            value={due}
            min={step?.due && step.due < today ? step.due : today}
            onChange={(e) => setDue(e.target.value)}
            className={`mt-1 h-12 ${field}`}
          />
        </label>
      </div>
      {due && (
        <button type="button" onClick={() => setDue('')} className="-mt-2 self-end text-[15px] font-medium text-accent">
          Убрать срок
        </button>
      )}
      {error && (
        <p role="alert" className="-mt-1 font-medium text-danger">
          {error}
        </p>
      )}
      <Button type="submit">{step ? 'Сохранить' : 'Добавить'}</Button>
      {!step && added.length > 0 && (
        <p className="text-center text-[14px] text-mut" role="status">
          Добавлено: {added.join(', ')}. Можно вписать следующий шаг или нажать «Закрыть».
        </p>
      )}
      {step && (
        <Button
          kind="danger"
          onClick={async () => {
            await deleteStep(goalId, step.id)
            toast('Шаг удалён')
            onClose()
          }}
        >
          Удалить шаг
        </Button>
      )}
    </form>
  )
}
