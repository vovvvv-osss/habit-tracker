import { isEarned, XP } from '../lib/game'
import { useGame } from '../lib/hooks'
import type { DateKey } from '../lib/dates'
import { IconChevron } from '../components/Icons'
import { Bar } from '../components/GoalParts'

const fmt = new Intl.NumberFormat('ru-RU')

export function ProgressScreen({ today, onBack }: { today: DateKey; onBack: () => void }) {
  const game = useGame(today)
  if (!game) return null
  const { xp, level, achievements } = game
  const earned = achievements.filter(isEarned).length

  const rows: [string, number, string][] = [
    ['Привычки', xp.habits, `${XP.habit} за выполненный день`],
    ['Серии', xp.streaks, `+${XP.streak7} за 7 дней подряд, +${XP.streak30} за 30`],
    ['Задачи', xp.tasks, `${XP.task} за задачу`],
    ['Шаги целей', xp.steps, `${XP.step} за шаг`],
    ['Достигнутые цели', xp.goals, `+${XP.goal} за цель`],
    ['Тренировки', xp.workouts, `${XP.workout} за тренировку`],
    ['Дневник', xp.journal, `${XP.journal} за запись`],
  ]

  return (
    <div className="px-4 pb-6">
      <div className="pt-3">
        <button onClick={onBack} className="-ml-2 flex min-h-11 items-center gap-0.5 px-1 text-[17px] text-accent">
          <IconChevron className="size-5 rotate-180" />
          Ещё
        </button>
      </div>
      <h1 className="pt-1 pb-4 text-[34px] leading-tight font-bold tracking-tight">Прогресс</h1>

      <section className="rounded-2xl bg-accent p-5 text-white" aria-label="Уровень">
        <p className="text-[15px] opacity-85">Уровень</p>
        <p className="text-[56px] leading-none font-bold tabular-nums">{level.level}</p>
        <div className="mt-4 h-2.5 overflow-hidden rounded-full bg-white/25">
          <div className="h-full rounded-full bg-white" style={{ width: `${(level.into / level.need) * 100}%` }} />
        </div>
        <p className="mt-2 flex justify-between text-[14px] tabular-nums opacity-90">
          <span>
            {fmt.format(level.into)} из {fmt.format(level.need)} XP
          </span>
          <span>
            ещё {fmt.format(level.need - level.into)} до {level.level + 1} уровня
          </span>
        </p>
        <p className="mt-1 text-[14px] opacity-85 tabular-nums">Всего опыта: {fmt.format(xp.total)} XP</p>
      </section>

      <section className="mt-6" aria-label="Откуда опыт">
        <h2 className="mb-2 px-1 text-[20px] font-bold">Откуда опыт</h2>
        <ul className="divide-y divide-line overflow-hidden rounded-2xl bg-card">
          {rows.map(([name, value, hint]) => (
            <li key={name} className="flex items-center gap-3 px-4 py-2.5">
              <span className="min-w-0 flex-1">
                <span className="block text-[16px]">{name}</span>
                <span className="block text-[13px] text-mut">{hint}</span>
              </span>
              <span className="font-semibold tabular-nums">{fmt.format(value)}</span>
            </li>
          ))}
        </ul>
        <p className="mt-2 px-1 text-[13px] leading-snug text-mut">
          Опыт считается по отметкам: если снять отметку, опыт за неё тоже уйдёт.
        </p>
      </section>

      <section className="mt-6" aria-label="Достижения">
        <h2 className="mb-2 px-1 text-[20px] font-bold">
          Достижения{' '}
          <span className="text-mut tabular-nums">
            · {earned} из {achievements.length}
          </span>
        </h2>
        <ul className="grid grid-cols-2 gap-2.5">
          {achievements.map((a) => {
            const ok = isEarned(a)
            return (
              <li
                key={a.id}
                className={`flex flex-col gap-1.5 rounded-2xl p-3.5 ${ok ? 'bg-card' : 'bg-card/60'}`}
                aria-label={`${a.title}: ${ok ? 'получено' : `${a.current} из ${a.target}`}`}
              >
                <span className={`text-[32px] leading-none ${ok ? '' : 'opacity-30 grayscale'}`} aria-hidden>
                  {a.emoji}
                </span>
                <span className={`text-[15px] leading-tight font-semibold ${ok ? '' : 'text-mut'}`}>{a.title}</span>
                <span className="text-[13px] leading-snug text-mut">{a.description}</span>
                {ok ? (
                  <span className="text-[13px] font-semibold text-accent">Получено</span>
                ) : (
                  <span className="mt-auto">
                    <Bar value={a.current / a.target} />
                    <span className="mt-1 block text-[13px] text-mut tabular-nums">
                      {a.current} из {a.target}
                    </span>
                  </span>
                )}
              </li>
            )
          })}
        </ul>
      </section>
    </div>
  )
}
