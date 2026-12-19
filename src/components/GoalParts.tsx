import { useState } from 'react'
import type { DateKey } from '../lib/dates'
import { XP } from '../lib/game'
import { budget, dueLabel, progress, toggleStep, type Goal, type Step } from '../lib/goals'
import { xpBurst } from '../lib/xpBurst'
import { formatMoney } from '../lib/num'
import { toast } from '../lib/toast'
import { IconCheck, IconChevron } from './Icons'

/** Тонкая полоса прогресса */
export function Bar({ value }: { value: number }) {
  return (
    <div className="h-2 overflow-hidden rounded-full bg-line">
      <div
        className="h-full rounded-full bg-accent transition-[width] duration-300"
        style={{ width: `${Math.round(Math.max(0, Math.min(1, value)) * 100)}%` }}
      />
    </div>
  )
}

/** «Куплено на 18 500 ₽ из 45 000 ₽» */
export function BudgetText({ goal }: { goal: Goal }) {
  const b = budget(goal)
  if (!b) return null
  return (
    <span className="tabular-nums">
      Куплено на {formatMoney(b.spent)} из {formatMoney(b.total)}
    </span>
  )
}

/** Карточка цели в списке */
export function GoalCard({ goal, today, onOpen }: { goal: Goal; today: DateKey; onOpen: () => void }) {
  const p = progress(goal)
  const due = goal.deadline ? dueLabel(goal.deadline, today) : null
  return (
    <button onClick={onOpen} className="flex w-full flex-col gap-2 rounded-2xl bg-card p-4 text-left active:opacity-70">
      <span className="flex items-center gap-3">
        <span className="grid size-12 shrink-0 place-items-center rounded-xl bg-accent/15 text-2xl" aria-hidden>
          {goal.emoji}
        </span>
        <span className="min-w-0 flex-1">
          <span className="block text-[17px] leading-snug font-semibold">{goal.title}</span>
          <span className={`block text-[14px] ${due?.late ? 'font-medium text-danger' : 'text-mut'}`}>
            {due ? due.text : 'без срока'}
          </span>
        </span>
        <IconChevron className="size-5 shrink-0 text-mut" />
      </span>
      <Bar value={p.pct} />
      <span className="flex flex-wrap justify-between gap-x-3 text-[14px] text-mut">
        <span className="tabular-nums">
          {p.total ? `${p.done} из ${p.total} · ${Math.round(p.pct * 100)}%` : 'Шагов пока нет'}
        </span>
        <BudgetText goal={goal} />
      </span>
    </button>
  )
}

/** Шаг с галочкой: на экране цели и на «Сегодня» */
export function StepRow({
  goal,
  step,
  today,
  showGoal,
  onOpen,
}: {
  goal: Goal
  step: Step
  today: DateKey
  /** Показать, к какой цели относится шаг (для «Сегодня») */
  showGoal?: boolean
  onOpen: () => void
}) {
  const [bump, setBump] = useState(0)
  const due = step.due && !step.done ? dueLabel(step.due, today) : null
  const meta = [
    showGoal ? `${goal.emoji} ${goal.title}` : '',
    typeof step.price === 'number' ? formatMoney(step.price) : '',
  ].filter(Boolean)
  return (
    <li className="flex min-h-14 items-center rounded-2xl bg-card pr-3 pl-1.5">
      <button
        onClick={async (e) => {
          setBump((b) => b + 1)
          const el = e.currentTarget
          const wasDone = step.done
          const achieved = await toggleStep(goal.id, step.id)
          if (!wasDone) xpBurst(el, achieved ? `+${XP.step + XP.goal} XP 🏆` : `+${XP.step} XP`)
          if (achieved) toast(`Цель «${goal.title}» достигнута!`)
        }}
        aria-pressed={step.done}
        aria-label={`${step.title}: ${step.done ? 'выполнено, нажмите, чтобы снять' : 'отметить выполненным'}`}
        className="grid size-12 shrink-0 place-items-center"
      >
        <span
          key={bump}
          className={`grid size-7 place-items-center rounded-lg border-2 transition-colors ${
            step.done ? 'border-accent bg-accent' : 'border-mut/60'
          } ${bump ? 'anim-pop' : ''}`}
        >
          <IconCheck className={`size-4.5 text-white ${step.done ? 'opacity-100' : 'opacity-0'}`} />
        </span>
      </button>
      <button onClick={onOpen} className="min-w-0 flex-1 py-2.5 text-left">
        <span className={`block text-[17px] leading-snug break-words ${step.done ? 'text-mut line-through' : ''}`}>
          {step.title}
        </span>
        {(meta.length > 0 || due) && (
          <span className="block text-[13px] text-mut">
            {meta.join(' · ')}
            {meta.length > 0 && due && ' · '}
            {due && <span className={due.late ? 'font-medium text-danger' : ''}>{due.text}</span>}
          </span>
        )}
      </button>
    </li>
  )
}
