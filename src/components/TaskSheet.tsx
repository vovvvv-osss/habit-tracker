import { useEffect, useRef, useState, type FormEvent } from 'react'
import { addDays, formatDayMonth, type DateKey } from '../lib/dates'
import { releaseKeyboard } from '../lib/keyboard'
import { addTask, deleteTask, updateTask, type Task } from '../lib/tasks'
import { toast } from '../lib/toast'
import { Button, Segmented, Sheet } from './ui'

type When = 'today' | 'tomorrow' | 'date'

/** Новая задача или изменение существующей */
export function TaskSheet({
  open,
  task,
  today,
  onClose,
}: {
  open: boolean
  task?: Task
  today: DateKey
  onClose: () => void
}) {
  return (
    <Sheet open={open} onClose={onClose} title={task ? 'Задача' : 'Новая задача'}>
      {open && <TaskBody key={task?.id ?? 'new'} task={task} today={today} onClose={onClose} />}
    </Sheet>
  )
}

function TaskBody({ task, today, onClose }: { task?: Task; today: DateKey; onClose: () => void }) {
  const tomorrow = addDays(today, 1)
  const initialWhen: When = !task || task.date <= today ? 'today' : task.date === tomorrow ? 'tomorrow' : 'date'
  const [title, setTitle] = useState(task?.title ?? '')
  const [when, setWhen] = useState<When>(initialWhen)
  const [date, setDate] = useState(task && task.date > tomorrow ? task.date : addDays(today, 2))
  const [error, setError] = useState('')
  const input = useRef<HTMLInputElement>(null)

  useEffect(() => {
    if (!task) input.current?.focus()
    releaseKeyboard()
  }, [task])

  // Перенесённая задача без изменения дня остаётся «перенесённой»
  const keepOldDate = !!task && task.date < today && when === 'today'
  const finalDate = keepOldDate ? task!.date : when === 'today' ? today : when === 'tomorrow' ? tomorrow : date

  async function submit(e: FormEvent) {
    e.preventDefault()
    const t = title.trim()
    if (!t) return setError('Напишите, что нужно сделать')
    if (when === 'date' && (!date || date < today)) return setError('Выберите дату не раньше сегодняшней')
    if (task) {
      await updateTask(task, { title: t, date: finalDate })
      toast('Сохранено')
    } else {
      await addTask(t, finalDate)
      toast(when === 'today' ? 'Задача добавлена' : `Задача на ${formatDayMonth(finalDate)}`)
    }
    onClose()
  }

  return (
    <form onSubmit={submit} className="flex flex-col gap-5 pt-2">
      <label>
        <span className="sr-only">Задача</span>
        <input
          ref={input}
          value={title}
          onChange={(e) => {
            setTitle(e.target.value)
            setError('')
          }}
          maxLength={120}
          placeholder="Что нужно сделать?"
          enterKeyHint="done"
          className="h-14 w-full rounded-2xl border border-line bg-card px-4 text-[17px] outline-none focus:border-accent"
        />
      </label>

      <fieldset>
        <legend className="mb-2 font-semibold">Когда</legend>
        <Segmented
          value={when}
          options={[
            ['today', 'Сегодня'],
            ['tomorrow', 'Завтра'],
            ['date', 'Другой день'],
          ]}
          onChange={(w) => {
            setWhen(w)
            setError('')
          }}
        />
        {when === 'date' && (
          <label className="mt-3 block text-[15px] text-mut">
            Дата
            <input
              type="date"
              value={date}
              min={today}
              onChange={(e) => {
                setDate(e.target.value)
                setError('')
              }}
              className="mt-1 h-12 w-full rounded-xl border border-line bg-card px-3 text-[17px] text-ink outline-none focus:border-accent"
            />
          </label>
        )}
        {keepOldDate && <p className="mt-2 text-[14px] text-mut">Задача перенесена с {formatDayMonth(task!.date)}.</p>}
      </fieldset>

      {error && (
        <p role="alert" className="-mt-2 font-medium text-danger">
          {error}
        </p>
      )}

      <Button type="submit">{task ? 'Сохранить' : 'Добавить'}</Button>
      {task && (
        <Button
          kind="danger"
          onClick={async () => {
            await deleteTask(task.id)
            toast('Задача удалена')
            onClose()
          }}
        >
          Удалить задачу
        </Button>
      )}
    </form>
  )
}
