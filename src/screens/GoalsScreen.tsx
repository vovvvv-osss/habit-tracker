import { useState } from 'react'
import { formatDayMonth, toKey, type DateKey } from '../lib/dates'
import { achievedAt, sortGoals } from '../lib/goals'
import { useGoals } from '../lib/hooks'
import { primeKeyboard } from '../lib/keyboard'
import { GoalCard } from '../components/GoalParts'
import { GoalForm } from '../components/GoalSheets'
import { IconChevron, IconPlus } from '../components/Icons'
import { Button } from '../components/ui'

export function GoalsScreen({ today, onOpen }: { today: DateKey; onOpen: (id: string) => void }) {
  const goals = useGoals()
  const [adding, setAdding] = useState(false)
  const [showDone, setShowDone] = useState(false)
  if (!goals) return null
  const { active, achieved } = sortGoals(goals)

  const add = () => {
    primeKeyboard()
    setAdding(true)
  }

  return (
    <div className="px-4">
      <header className="flex items-center justify-between pt-4 pb-5">
        <h1 className="text-[34px] leading-tight font-bold tracking-tight">Цели</h1>
        <button
          onClick={add}
          aria-label="Новая цель"
          className="grid size-12 place-items-center rounded-full bg-accent text-white shadow-sm active:scale-95"
        >
          <IconPlus className="size-6" />
        </button>
      </header>

      {goals.length === 0 ? (
        <div className="rounded-2xl bg-card p-6 text-center">
          <p className="text-4xl" aria-hidden>
            🎯
          </p>
          <p className="mt-2 text-[17px] font-semibold">Поставьте большую цель</p>
          <p className="mt-1 mb-4 text-[15px] leading-snug text-mut">
            Например, «Собрать хоккейную амуницию». Разбейте её на шаги — что купить или сделать, с ценой и сроком, — и
            отмечайте их по мере выполнения.
          </p>
          <Button onClick={add}>Новая цель</Button>
        </div>
      ) : (
        <>
          {active.length > 0 ? (
            <ul className="flex flex-col gap-2.5">
              {active.map((g) => (
                <li key={g.id}>
                  <GoalCard goal={g} today={today} onOpen={() => onOpen(g.id)} />
                </li>
              ))}
            </ul>
          ) : (
            <p className="rounded-2xl bg-card p-5 text-mut">Все цели достигнуты. Пора поставить новую!</p>
          )}

          {achieved.length > 0 && (
            <section className="mt-6">
              <button
                onClick={() => setShowDone((x) => !x)}
                aria-expanded={showDone}
                className="flex min-h-11 items-center gap-1 px-1 text-[17px] font-semibold"
              >
                <IconChevron className={`size-4 text-mut transition-transform ${showDone ? 'rotate-90' : ''}`} />
                Достигнуто · {achieved.length}
              </button>
              {showDone && (
                <ul className="mt-2 flex flex-col gap-2">
                  {achieved.map((g) => {
                    const at = achievedAt(g)
                    return (
                      <li key={g.id}>
                        <button
                          onClick={() => onOpen(g.id)}
                          className="flex w-full items-center gap-3 rounded-2xl bg-card p-3 text-left active:opacity-70"
                        >
                          <span className="grid size-11 shrink-0 place-items-center rounded-xl bg-accent/15 text-xl">
                            {g.emoji}
                          </span>
                          <span className="min-w-0 flex-1">
                            <span className="block font-semibold">{g.title}</span>
                            <span className="block text-[14px] text-mut">
                              {at ? `достигнута ${formatDayMonth(toKey(new Date(at)))}` : 'достигнута'}
                            </span>
                          </span>
                          <IconChevron className="size-5 shrink-0 text-mut" />
                        </button>
                      </li>
                    )
                  })}
                </ul>
              )}
            </section>
          )}
        </>
      )}

      <GoalForm open={adding} today={today} onClose={() => setAdding(false)} onCreated={onOpen} />
    </div>
  )
}
