import { useState } from 'react'
import { addDays, formatDayMonth, formatShortDay, type DateKey } from '../lib/dates'
import { XP } from '../lib/game'
import { isCarried, toggleTask, type Task } from '../lib/tasks'
import { xpBurst } from '../lib/xpBurst'
import { IconCheck, IconChevron } from './Icons'

export function TaskList({ tasks, today, onOpen }: { tasks: Task[]; today: DateKey; onOpen: (t: Task) => void }) {
  return (
    <ul className="flex flex-col gap-2">
      {tasks.map((t) => (
        <TaskRow key={t.id} t={t} today={today} onOpen={onOpen} />
      ))}
    </ul>
  )
}

function TaskRow({ t, today, onOpen }: { t: Task; today: DateKey; onOpen: (t: Task) => void }) {
  const [bump, setBump] = useState(0)
  const carried = isCarried(t, today) && !t.done
  return (
    <li className="flex min-h-14 items-center rounded-2xl bg-card pr-3 pl-1.5">
      <button
        onClick={(e) => {
          setBump((b) => b + 1)
          if (!t.done) xpBurst(e.currentTarget, `+${XP.task} XP`)
          void toggleTask(t, today)
        }}
        aria-pressed={t.done}
        aria-label={`${t.title}: ${t.done ? 'выполнено, нажмите, чтобы снять' : 'отметить выполненной'}`}
        className="grid size-12 shrink-0 place-items-center"
      >
        <span
          key={bump}
          className={`grid size-7 place-items-center rounded-lg border-2 transition-colors ${
            t.done ? 'border-accent bg-accent' : 'border-mut/60'
          } ${bump ? 'anim-pop' : ''}`}
        >
          <IconCheck className={`size-4.5 text-white ${t.done ? 'opacity-100' : 'opacity-0'}`} />
        </span>
      </button>
      <button onClick={() => onOpen(t)} className="min-w-0 flex-1 py-2.5 text-left">
        <span className={`block text-[17px] leading-snug break-words ${t.done ? 'text-mut line-through' : ''}`}>
          {t.title}
        </span>
        {carried && <span className="block text-[13px] text-[#d97706]">перенесено с {formatDayMonth(t.date)}</span>}
      </button>
    </li>
  )
}

/** Свёрнутый список задач на будущие дни */
export function UpcomingTasks({ tasks, today, onOpen }: { tasks: Task[]; today: DateKey; onOpen: (t: Task) => void }) {
  const [open, setOpen] = useState(false)
  const tomorrow = addDays(today, 1)
  const groups = new Map<DateKey, Task[]>()
  for (const t of tasks) groups.set(t.date, [...(groups.get(t.date) ?? []), t])
  return (
    <div className="mt-3">
      <button
        onClick={() => setOpen((o) => !o)}
        aria-expanded={open}
        className="flex min-h-11 items-center gap-1 px-1 text-[15px] font-medium text-mut"
      >
        <IconChevron className={`size-4 transition-transform ${open ? 'rotate-90' : ''}`} />
        Запланировано · {tasks.length}
      </button>
      {open &&
        [...groups].map(([date, list]) => (
          <div key={date} className="mt-2">
            <p className="mb-1.5 px-1 text-[14px] font-semibold text-mut first-letter:uppercase">
              {date === tomorrow ? 'Завтра' : formatShortDay(date)}
            </p>
            <TaskList tasks={list} today={today} onOpen={onOpen} />
          </div>
        ))}
    </div>
  )
}
