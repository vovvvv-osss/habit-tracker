import { useState } from 'react'
import { setHabitValue, toggleHabit } from '../lib/actions'
import { needsBackupReminder } from '../lib/backup'
import { setSetting } from '../lib/db'
import { daysBetween, formatLong, plural, toKey, type DateKey } from '../lib/dates'
import { computeStreaks, formatNum, isScheduled } from '../lib/habits'
import { XP } from '../lib/game'
import { upcomingSteps, type Step } from '../lib/goals'
import { xpBurst } from '../lib/xpBurst'
import { isStandalone, useFirstDataAt, useGame, useGoals, useHabitsData, useSetting, useTasks } from '../lib/hooks'
import { primeKeyboard } from '../lib/keyboard'
import { tasksForDay, upcomingTasks, type Task } from '../lib/tasks'
import { IconChevron, IconFlame, IconPlus, IconShare } from '../components/Icons'
import { CountSheet } from '../components/CountSheet'
import { TaskList, UpcomingTasks } from '../components/TaskList'
import { StepRow } from '../components/GoalParts'
import { StepSheet } from '../components/GoalSheets'
import { TaskSheet } from '../components/TaskSheet'
import { Button, CheckButton, CountButton, ProgressRing, EmptyState } from '../components/ui'

export function TodayScreen({
  today,
  onAddHabit,
  onBackup,
  onProgress,
  onOpenHabit,
  onAllHabits,
}: {
  today: DateKey
  onAddHabit: () => void
  onBackup: () => void
  onProgress: () => void
  /** Открыть статистику привычки */
  onOpenHabit: (id: string) => void
  /** Открыть список всех привычек */
  onAllHabits: () => void
}) {
  const game = useGame(today)
  const data = useHabitsData()
  const last = useSetting<string>('lastBackupAt')
  const snooze = useSetting<string | null>('backupSnoozeUntil')
  const allTasks = useTasks()
  const firstData = useFirstDataAt()
  const goals = useGoals()
  const [stepEdit, setStepEdit] = useState<{ goalId: string; step: Step } | null>(null)
  const [countId, setCountId] = useState<string | null>(null)
  const [taskSheet, setTaskSheet] = useState<{ open: boolean; task?: Task }>({ open: false })

  if (!data || !allTasks || !goals) return null
  const steps = upcomingSteps(goals, today)
  const list = data.habits.filter((h) => isScheduled(h, today))
  const tasks = tasksForDay(allTasks, today)
  const upcoming = upcomingTasks(allTasks, today)
  // % дня: привычки по расписанию + задачи на сегодня
  const total = list.length + tasks.length
  const doneCount = list.filter((h) => data.done.get(h.id)?.has(today)).length + tasks.filter((t) => t.done).length
  const pct = total ? doneCount / total : 0
  const daysSinceBackup = last.value ? daysBetween(toKey(new Date(last.value)), today) : 0
  const showBackup =
    last.loaded &&
    snooze.loaded &&
    firstData.loaded &&
    needsBackupReminder(last.value, snooze.value ?? undefined, firstData.value)

  return (
    <div className="px-4 pb-20">
      <header className="flex items-center justify-between gap-4 pt-4 pb-5">
        <div>
          <p className="text-[15px] font-medium text-mut first-letter:uppercase">{formatLong(today)}</p>
          <h1 className="text-[34px] leading-tight font-bold tracking-tight">Сегодня</h1>
          {total > 0 && (
            <p className="mt-0.5 text-[15px] text-mut">
              {doneCount === total ? 'Всё на сегодня выполнено' : `Выполнено ${doneCount} из ${total}`}
            </p>
          )}
        </div>
        <ProgressRing value={pct} size={76} stroke={8}>
          <span className="text-[19px] font-bold tabular-nums">{Math.round(pct * 100)}%</span>
        </ProgressRing>
      </header>

      {game && (
        <button
          onClick={onProgress}
          aria-label={`Уровень ${game.level.level}: ${game.level.into} из ${game.level.need} опыта. Открыть прогресс`}
          className="-mt-1 mb-5 flex w-full items-center gap-3 rounded-2xl bg-card px-4 py-3 text-left active:opacity-80"
        >
          <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-accent text-[17px] font-bold text-white tabular-nums">
            {game.level.level}
          </span>
          <span className="min-w-0 flex-1">
            <span className="flex justify-between text-[14px]">
              <span className="font-semibold">Уровень {game.level.level}</span>
              <span className="text-mut tabular-nums">
                {game.level.into} / {game.level.need} XP
              </span>
            </span>
            <span className="mt-1.5 block h-2 overflow-hidden rounded-full bg-line">
              <span
                className="block h-full rounded-full bg-accent transition-[width] duration-500"
                style={{ width: `${(game.level.into / game.level.need) * 100}%` }}
              />
            </span>
          </span>
          <IconChevron className="size-5 shrink-0 text-mut" />
        </button>
      )}

      {!isStandalone() && <InstallHint />}

      {showBackup && (
        <div className="mb-4 rounded-2xl bg-card p-4">
          <p className="font-semibold">Пора сделать резервную копию</p>
          <p className="mt-1 text-[15px] leading-snug text-mut">
            {last.value
              ? `Последняя копия была ${daysSinceBackup} ${plural(daysSinceBackup, ['день', 'дня', 'дней'])} назад.`
              : 'Копий ещё не было.'}{' '}
            iOS иногда удаляет данные сайтов, а копия в Файлах их сохранит.
          </p>
          <div className="mt-3 grid grid-cols-2 gap-2">
            <Button onClick={onBackup}>Сохранить</Button>
            <Button
              kind="secondary"
              onClick={() => setSetting('backupSnoozeUntil', new Date(Date.now() + 86_400_000).toISOString())}
            >
              Позже
            </Button>
          </div>
        </div>
      )}

      <section aria-label="Привычки на сегодня">
        <div className="mb-2 flex items-center justify-between px-1">
          <h2 className="text-[20px] font-bold">Привычки</h2>
          {data.habits.length + data.archived.length > 0 && (
            <button
              onClick={onAllHabits}
              className="-mr-2 flex min-h-11 items-center gap-0.5 px-2 text-[16px] font-medium text-accent"
            >
              Все
              <IconChevron className="size-4" />
            </button>
          )}
        </div>
        {data.habits.length === 0 ? (
          <EmptyState
            emoji="🌱"
            title="Начните с одной привычки"
            text="Маленькой и простой, например «Выпить стакан воды утром»."
            action={{ label: 'Добавить привычку', onClick: onAddHabit }}
          />
        ) : list.length === 0 ? (
          <p className="rounded-2xl bg-card p-5 text-mut">На сегодня по расписанию привычек нет. День отдыха!</p>
        ) : (
          <ul className="flex flex-col gap-2.5">
            {list.map((h) => {
              const done = data.done.get(h.id) ?? new Set<string>()
              const isDone = done.has(today)
              const value = data.logs.get(h.id)?.get(today)?.value ?? 0
              const { current } = computeStreaks(h, done, today)
              const streak = current > 0 ? `серия ${current}` : 'серия начнётся сегодня'
              const xpText = habitXpText(isDone ? current : current + 1)
              return (
                <li key={h.id} className="flex items-center gap-2 rounded-2xl bg-card py-2.5 pr-2.5 pl-3">
                  <span
                    className="mr-1 grid size-12 shrink-0 place-items-center rounded-xl text-2xl"
                    style={{ background: h.color + '26' }}
                    aria-hidden
                  >
                    {h.emoji}
                  </span>
                  <button
                    onClick={() => onOpenHabit(h.id)}
                    aria-label={`${h.name}: статистика`}
                    className="min-w-0 flex-1 self-stretch text-left active:opacity-60"
                  >
                    <span
                      className={`block truncate text-[17px] font-semibold transition-colors ${isDone ? 'text-mut' : ''}`}
                    >
                      {h.name}
                    </span>
                    <span className="flex items-center gap-1 truncate text-[14px] text-mut">
                      <IconFlame className="size-4 shrink-0" />
                      {h.type === 'count'
                        ? `${formatNum(value)} из ${formatNum(h.target)} ${h.unit} · ${streak}`
                        : streak}
                    </span>
                  </button>
                  {h.type === 'count' ? (
                    <>
                      {!isDone && (
                        <button
                          onClick={(e) => {
                            if (!isDone && value + 1 >= h.target) xpBurst(e.currentTarget, xpText)
                            void setHabitValue(h, today, value + 1)
                          }}
                          aria-label={`${h.name}: плюс один`}
                          className="grid size-11 shrink-0 place-items-center rounded-full text-[24px] font-medium active:scale-95"
                          style={{ background: h.color + '26', color: h.color }}
                        >
                          +
                        </button>
                      )}
                      <CountButton
                        value={value}
                        target={h.target}
                        color={h.color}
                        label={h.name}
                        onClick={() => setCountId(h.id)}
                      />
                    </>
                  ) : (
                    <CheckButton
                      done={isDone}
                      color={h.color}
                      label={h.name}
                      xp={xpText}
                      onToggle={() => toggleHabit(h, today)}
                    />
                  )}
                </li>
              )
            })}
          </ul>
        )}
      </section>

      <section aria-label="Задачи" className="mt-7">
        <h2 className="mb-2 px-1 text-[20px] font-bold">Задачи</h2>
        {tasks.length ? (
          <TaskList tasks={tasks} today={today} onOpen={(task) => setTaskSheet({ open: true, task })} />
        ) : (
          <p className="rounded-2xl bg-card p-4 text-[15px] text-mut">
            Задач на сегодня нет. Нажмите «+» внизу, чтобы добавить.
          </p>
        )}
        {upcoming.length > 0 && (
          <UpcomingTasks tasks={upcoming} today={today} onOpen={(task) => setTaskSheet({ open: true, task })} />
        )}
      </section>

      {steps.length > 0 && (
        <section aria-label="Шаги целей" className="mt-7">
          <h2 className="mb-2 px-1 text-[20px] font-bold">Шаги целей</h2>
          <ul className="flex flex-col gap-2">
            {steps.map(({ goal, step }) => (
              <StepRow
                key={step.id}
                goal={goal}
                step={step}
                today={today}
                showGoal
                onOpen={() => setStepEdit({ goalId: goal.id, step })}
              />
            ))}
          </ul>
          <p className="mt-2 px-1 text-[13px] text-mut">Шаги со сроком: просроченные и на ближайшую неделю.</p>
        </section>
      )}

      <StepSheet
        open={!!stepEdit}
        goalId={stepEdit?.goalId ?? ''}
        step={stepEdit?.step}
        today={today}
        onClose={() => setStepEdit(null)}
      />

      <button
        onClick={() => {
          primeKeyboard()
          setTaskSheet({ open: true })
        }}
        aria-label="Новая задача"
        style={{ right: 'max(16px, calc(50vw - 272px))', bottom: 'calc(76px + env(safe-area-inset-bottom))' }}
        className="fixed z-20 grid size-15 place-items-center rounded-full bg-accent text-white shadow-lg shadow-black/20 active:scale-95"
      >
        <IconPlus className="size-7" />
      </button>

      <TaskSheet
        open={taskSheet.open}
        task={taskSheet.task}
        today={today}
        onClose={() => setTaskSheet({ open: false })}
      />

      <CountSheet
        habit={data.habits.find((h) => h.id === countId)}
        value={(countId && data.logs.get(countId)?.get(today)?.value) || 0}
        xpText={(() => {
          const h = data.habits.find((x) => x.id === countId)
          return h ? habitXpText(computeStreaks(h, data.done.get(h.id) ?? new Set(), today).current + 1) : ''
        })()}
        date={today}
        onClose={() => setCountId(null)}
      />
    </div>
  )
}

function InstallHint() {
  return (
    <div className="mb-4 rounded-2xl border border-accent/40 bg-card p-4">
      <p className="font-semibold">Установите приложение на iPhone</p>
      <p className="mt-1 text-[15px] leading-snug text-mut">
        В Safari нажмите <IconShare className="inline size-4 align-[-2px]" /> «Поделиться» → «На экран „Домой“».
        Пользуйтесь приложением только через иконку: у Safari и у установленного приложения разные хранилища данных.
      </p>
    </div>
  )
}

/** «+10 XP», а если отметка доводит серию до 7 или 30 дней — с бонусом */
function habitXpText(nextStreak: number): string {
  const bonus = nextStreak === 7 ? XP.streak7 : nextStreak === 30 ? XP.streak30 : 0
  return bonus ? `+${XP.habit + bonus} XP · серия ${nextStreak}!` : `+${XP.habit} XP`
}
