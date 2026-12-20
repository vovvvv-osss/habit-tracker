import { useCallback, useState, type ComponentType } from 'react'
import { ExportSheet } from './components/Backup'
import { HabitForm } from './components/HabitForm'
import { IconGoals, IconJournal, IconMore, IconSport, IconToday } from './components/Icons'
import { GameWatcher } from './components/GameWatcher'
import { Toaster, XpBursts } from './components/ui'
import type { Habit } from './lib/habits'
import { usePersistentStorage, useTheme, useToday } from './lib/hooks'
import { GoalScreen } from './screens/GoalScreen'
import { GoalsScreen } from './screens/GoalsScreen'
import { HabitDetailScreen } from './screens/HabitDetailScreen'
import { HabitsScreen } from './screens/HabitsScreen'
import { JournalScreen } from './screens/JournalScreen'
import { MoreScreen } from './screens/MoreScreen'
import { ProgressScreen } from './screens/ProgressScreen'
import { SportScreen } from './screens/SportScreen'
import { TodayScreen } from './screens/TodayScreen'
import { WorkoutScreen } from './screens/WorkoutScreen'

type Tab = 'today' | 'journal' | 'sport' | 'goals' | 'more'

const TABS: { id: Tab; label: string; Icon: ComponentType<{ className?: string }> }[] = [
  { id: 'today', label: 'Сегодня', Icon: IconToday },
  { id: 'journal', label: 'Дневник', Icon: IconJournal },
  { id: 'sport', label: 'Спорт', Icon: IconSport },
  { id: 'goals', label: 'Цели', Icon: IconGoals },
  { id: 'more', label: 'Ещё', Icon: IconMore },
]

export default function App() {
  const [tab, setTab] = useState<Tab>('today')
  const today = useToday()
  const persist = usePersistentStorage()
  useTheme()

  // Привычки живут внутри «Сегодня»: список всех привычек и экран привычки — подэкраны
  const [todayView, setTodayView] = useState<'main' | 'habits'>('main')
  const [detail, setDetail] = useState<{ id: string; from: 'main' | 'habits' } | null>(null)
  const openHabit = (id: string, from: 'main' | 'habits') => {
    setDetail({ id, from })
    window.scrollTo(0, 0)
  }
  const [workoutId, setWorkoutId] = useState<string | null>(null)
  const [goalId, setGoalId] = useState<string | null>(null)
  const [moreView, setMoreView] = useState<'main' | 'progress'>('main')
  const openProgress = () => {
    setTab('more')
    setMoreView('progress')
    window.scrollTo(0, 0)
  }
  const [form, setForm] = useState<{ open: boolean; habit?: Habit }>({ open: false })
  const [exportOpen, setExportOpen] = useState(false)
  const closeForm = useCallback(() => setForm({ open: false }), [])
  const closeExport = useCallback(() => setExportOpen(false), [])
  const addHabit = () => setForm({ open: true })

  return (
    <div className="mx-auto min-h-dvh max-w-xl pt-safe pb-[calc(84px+env(safe-area-inset-bottom))]">
      {/* key меняется при переходе между экранами — новый экран мягко появляется */}
      <main key={[tab, todayView, detail?.id, workoutId, goalId, moreView].join('|')} className="anim-screen">
        {tab === 'today' &&
          (detail ? (
            <HabitDetailScreen
              habitId={detail.id}
              today={today}
              backLabel={detail.from === 'habits' ? 'Привычки' : 'Сегодня'}
              onBack={() => setDetail(null)}
              onEdit={(habit) => setForm({ open: true, habit })}
            />
          ) : todayView === 'habits' ? (
            <HabitsScreen
              today={today}
              onAdd={addHabit}
              onBack={() => {
                setTodayView('main')
                window.scrollTo(0, 0)
              }}
              onOpen={(h) => openHabit(h.id, 'habits')}
            />
          ) : (
            <TodayScreen
              today={today}
              onAddHabit={addHabit}
              onBackup={() => setExportOpen(true)}
              onProgress={openProgress}
              onOpenHabit={(id) => openHabit(id, 'main')}
              onAllHabits={() => {
                setTodayView('habits')
                window.scrollTo(0, 0)
              }}
            />
          ))}
        {tab === 'journal' && <JournalScreen today={today} />}
        {tab === 'sport' &&
          (workoutId ? (
            <WorkoutScreen workoutId={workoutId} today={today} onBack={() => setWorkoutId(null)} />
          ) : (
            <SportScreen
              onOpen={(id) => {
                setWorkoutId(id)
                window.scrollTo(0, 0)
              }}
            />
          ))}
        {tab === 'goals' &&
          (goalId ? (
            <GoalScreen goalId={goalId} today={today} onBack={() => setGoalId(null)} />
          ) : (
            <GoalsScreen
              today={today}
              onOpen={(id) => {
                setGoalId(id)
                window.scrollTo(0, 0)
              }}
            />
          ))}
        {tab === 'more' &&
          (moreView === 'progress' ? (
            <ProgressScreen today={today} onBack={() => setMoreView('main')} />
          ) : (
            <MoreScreen
              persist={persist}
              today={today}
              onExport={() => setExportOpen(true)}
              onProgress={openProgress}
            />
          ))}
      </main>

      <nav
        aria-label="Разделы"
        className="fixed inset-x-0 bottom-0 z-30 border-t border-line bg-card/90 pb-safe backdrop-blur-xl"
      >
        <div className="mx-auto grid max-w-xl grid-cols-5">
          {TABS.map(({ id, label, Icon }) => (
            <button
              key={id}
              onClick={() => {
                setTab(id)
                setTodayView('main')
                setDetail(null)
                setWorkoutId(null)
                setGoalId(null)
                setMoreView('main')
                window.scrollTo(0, 0)
              }}
              aria-current={tab === id ? 'page' : undefined}
              className={`flex min-h-14 flex-col items-center justify-center gap-0.5 pt-1.5 text-[11px] font-medium ${
                tab === id ? 'text-accent' : 'text-mut'
              }`}
            >
              <Icon className="size-6" />
              {label}
            </button>
          ))}
        </div>
      </nav>

      <HabitForm
        open={form.open}
        habit={form.habit}
        today={today}
        onClose={closeForm}
        onDeleted={() => setDetail(null)}
      />
      <ExportSheet open={exportOpen} onClose={closeExport} />
      <GameWatcher today={today} />
      <Toaster />
      <XpBursts />
    </div>
  )
}
