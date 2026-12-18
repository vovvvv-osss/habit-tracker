import { useState } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { db } from '../lib/db'
import { formatDayMonth, toKey, type DateKey } from '../lib/dates'
import { achievedAt, budget, dueLabel, isAchieved, progress, type Step } from '../lib/goals'
import { primeKeyboard } from '../lib/keyboard'
import { formatMoney } from '../lib/num'
import { Bar, StepRow } from '../components/GoalParts'
import { GoalForm, StepSheet } from '../components/GoalSheets'
import { IconChevron } from '../components/Icons'
import { Button, ProgressRing } from '../components/ui'

export function GoalScreen({ goalId, today, onBack }: { goalId: string; today: DateKey; onBack: () => void }) {
  // null — цели нет (удалена), undefined — ещё загружается
  const goal = useLiveQuery(async () => (await db.goals.get(goalId)) ?? null, [goalId])
  const [editing, setEditing] = useState(false)
  const [stepSheet, setStepSheet] = useState<{ open: boolean; step?: Step }>({ open: false })

  if (goal === undefined) return null
  if (goal === null) {
    return (
      <div className="px-4 pt-3">
        <Back onBack={onBack} />
        <p className="mt-6 text-mut">Цель не найдена.</p>
      </div>
    )
  }

  const p = progress(goal)
  const b = budget(goal)
  const achieved = isAchieved(goal)
  const due = goal.deadline ? dueLabel(goal.deadline, today) : null
  const at = achievedAt(goal)

  return (
    <div className="px-4 pb-6">
      <div className="flex items-center justify-between pt-3">
        <Back onBack={onBack} />
        <button
          onClick={() => {
            setEditing(true)
          }}
          className="min-h-11 px-2 text-[17px] font-medium text-accent"
        >
          Изменить
        </button>
      </div>

      <header className="flex items-center gap-4 pt-2 pb-4">
        <span className="grid size-16 shrink-0 place-items-center rounded-2xl bg-accent/15 text-4xl" aria-hidden>
          {goal.emoji}
        </span>
        <div className="min-w-0">
          <h1 className="text-[26px] leading-tight font-bold tracking-tight">{goal.title}</h1>
          <p className={`text-[15px] ${!achieved && due?.late ? 'font-medium text-danger' : 'text-mut'}`}>
            {achieved
              ? `Цель достигнута${at ? ' ' + formatDayMonth(toKey(new Date(at))) : ''}`
              : due
                ? due.text
                : 'без срока'}
          </p>
        </div>
      </header>

      <section className="flex items-center gap-4 rounded-2xl bg-card p-4" aria-label="Прогресс">
        <ProgressRing value={p.pct} size={76} stroke={8}>
          <span className="text-[18px] font-bold tabular-nums">{Math.round(p.pct * 100)}%</span>
        </ProgressRing>
        <div className="min-w-0 flex-1">
          <p className="text-[17px] font-semibold tabular-nums">
            {p.total ? `${p.done} из ${p.total} шагов` : 'Шагов пока нет'}
          </p>
          {b && (
            <div className="mt-2">
              <p className="text-[15px] tabular-nums">
                Куплено на <b>{formatMoney(b.spent)}</b> из {formatMoney(b.total)}
              </p>
              <div className="mt-1.5">
                <Bar value={b.total ? b.spent / b.total : 0} />
              </div>
              {b.total > b.spent && (
                <p className="mt-1 text-[14px] text-mut tabular-nums">Осталось {formatMoney(b.total - b.spent)}</p>
              )}
            </div>
          )}
        </div>
      </section>

      {goal.why && (
        <section className="mt-3 rounded-2xl border-l-4 border-accent bg-card px-4 py-3">
          <p className="text-[14px] font-medium text-mut">Зачем мне это</p>
          <p className="mt-0.5 text-[17px] leading-snug">{goal.why}</p>
        </section>
      )}
      {goal.description && (
        <p className="mt-3 px-1 text-[15px] leading-relaxed whitespace-pre-line text-mut">{goal.description}</p>
      )}

      <section className="mt-6" aria-label="Шаги">
        <h2 className="mb-2 px-1 text-[20px] font-bold">Шаги</h2>
        {goal.steps.length ? (
          <ul className="flex flex-col gap-2">
            {goal.steps.map((s) => (
              <StepRow
                key={s.id}
                goal={goal}
                step={s}
                today={today}
                onOpen={() => {
                  setStepSheet({ open: true, step: s })
                }}
              />
            ))}
          </ul>
        ) : (
          <p className="rounded-2xl bg-card p-4 text-[15px] leading-snug text-mut">
            Разбейте цель на шаги: что купить или сделать. У шага можно указать цену и срок — шаги с близким сроком
            появятся на экране «Сегодня».
          </p>
        )}
        <div className="mt-3">
          <Button
            kind="secondary"
            onClick={() => {
              primeKeyboard()
              setStepSheet({ open: true })
            }}
          >
            + Шаг
          </Button>
        </div>
      </section>

      <GoalForm open={editing} goal={goal} today={today} onClose={() => setEditing(false)} onDeleted={onBack} />
      <StepSheet
        open={stepSheet.open}
        goalId={goal.id}
        step={stepSheet.step}
        today={today}
        onClose={() => setStepSheet({ open: false })}
      />
    </div>
  )
}

function Back({ onBack }: { onBack: () => void }) {
  return (
    <button onClick={onBack} className="-ml-2 flex min-h-11 items-center gap-0.5 px-1 text-[17px] text-accent">
      <IconChevron className="size-5 rotate-180" />
      Цели
    </button>
  )
}
