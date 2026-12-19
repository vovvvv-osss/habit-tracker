import { useLiveQuery } from 'dexie-react-hooks'
import { useImport } from '../components/useImport'
import { db } from '../lib/db'
import { IconChevron } from '../components/Icons'
import { Group } from '../components/ui'
import { formatDateTime } from '../lib/dates'
import type { DateKey } from '../lib/dates'
import { isEarned } from '../lib/game'
import { useGame, useSetting, useTheme, type PersistStatus, type ThemeMode } from '../lib/hooks'

const APP_VERSION = '0.9.0'

export function MoreScreen({
  persist,
  today,
  onExport,
  onProgress,
  onJournal,
}: {
  persist: PersistStatus
  today: DateKey
  onExport: () => void
  onProgress: () => void
  onJournal: () => void
}) {
  const todayEntry = useLiveQuery(async () => ((await db.journal.get(today)) ? 'yes' : 'no'), [today])
  const [theme, setTheme] = useTheme()
  const game = useGame(today)
  const last = useSetting<string>('lastBackupAt')
  const imp = useImport()

  const persistText: Record<PersistStatus, string> = {
    checking: 'Проверяю…',
    persisted: 'Включено: система обещает не удалять данные приложения.',
    'not-persisted': 'iOS не подтвердил. Данные хранятся, но регулярно делайте резервные копии.',
    unsupported: 'Браузер не поддерживает. Регулярно делайте резервные копии.',
  }

  return (
    <div className="px-4">
      <header className="pt-4 pb-5">
        <h1 className="text-[34px] leading-tight font-bold tracking-tight">Ещё</h1>
      </header>

      <Group title="Дневник">
        <Row
          label="Дневник"
          hint={todayEntry === 'yes' ? 'Запись за сегодня есть' : 'За сегодня ещё нет записи'}
          onClick={onJournal}
        />
      </Group>

      <Group title="Прогресс">
        <Row
          label={game ? `Уровень ${game.level.level}` : 'Уровень'}
          hint={
            game
              ? `${game.achievements.filter(isEarned).length} из ${game.achievements.length} достижений · опыт и награды`
              : 'Опыт и достижения'
          }
          onClick={onProgress}
        />
      </Group>

      <Group
        title="Резервная копия"
        footer={
          last.value
            ? `Последняя копия: ${formatDateTime(new Date(last.value))}.`
            : 'Копий ещё не было. Сохраните первую, когда добавите привычки.'
        }
      >
        <Row label="Сохранить копию" hint="Экспорт всех данных в файл" onClick={onExport} />
        <Row label="Восстановить из копии" hint="Импорт из файла" onClick={imp.open} />
      </Group>

      <Group title="Оформление">
        <div className="p-1.5">
          <div className="grid grid-cols-3 gap-1 rounded-xl bg-bg p-1">
            {(
              [
                ['system', 'Как в системе'],
                ['light', 'Светлая'],
                ['dark', 'Тёмная'],
              ] as [ThemeMode, string][]
            ).map(([m, label]) => (
              <button
                key={m}
                onClick={() => setTheme(m)}
                aria-pressed={theme === m}
                className={`min-h-11 rounded-lg px-1 text-[14px] font-semibold ${
                  theme === m ? 'bg-card shadow-sm' : 'text-mut'
                }`}
              >
                {label}
              </button>
            ))}
          </div>
        </div>
      </Group>

      <Group title="Хранилище" footer="Данные хранятся только на этом устройстве, без сервера и аккаунтов.">
        <p className="p-4 text-[15px] leading-snug">{persistText[persist]}</p>
      </Group>

      <Group title="О приложении">
        <p className="p-4 text-[15px] leading-snug">
          The app · версия {APP_VERSION}
          <br />
          <span className="text-mut">Неделя начинается с понедельника.</span>
        </p>
      </Group>

      {imp.elements}
    </div>
  )
}

function Row({ label, hint, onClick }: { label: string; hint: string; onClick: () => void }) {
  return (
    <button
      onClick={onClick}
      className="flex min-h-14 w-full items-center gap-3 px-4 py-2.5 text-left active:bg-line/50"
    >
      <span className="flex-1">
        <span className="block text-[17px]">{label}</span>
        <span className="block text-[14px] text-mut">{hint}</span>
      </span>
      <IconChevron className="size-5 text-mut" />
    </button>
  )
}
