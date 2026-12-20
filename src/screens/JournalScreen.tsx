import { useRef, useState } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { db } from '../lib/db'
import { addDays, formatDayMonth, formatLong, formatShortDay, type DateKey } from '../lib/dates'
import { defaultJournalDate, deleteEntry, groupByMonth, moodOf, moveEntry, type JournalEntry } from '../lib/journal'
import { toast } from '../lib/toast'
import { JournalEditor } from '../components/JournalEditor'
import { Button, Segmented, Sheet } from '../components/ui'

type Flush = { current: (() => Promise<void>) | null }

export function JournalScreen({ today }: { today: DateKey }) {
  const entries = useLiveQuery(() => db.journal.toArray(), [])
  if (!entries) return null
  // key: в полночь экран открывается заново и снова решает, какой день показать
  return <JournalBody key={today} today={today} entries={entries} />
}

function JournalBody({ today, entries }: { today: DateKey; entries: JournalEntry[] }) {
  const yesterday = addDays(today, -1)
  // День выбирается один раз при открытии: ночью — вчера (если за вчера ещё не писали)
  const [initial] = useState(() =>
    defaultJournalDate(
      today,
      new Date().getHours(),
      entries.some((e) => e.date === yesterday),
    ),
  )
  const [date, setDate] = useState<DateKey>(initial)
  const [open, setOpen] = useState<DateKey | null>(null)
  const [confirmDelete, setConfirmDelete] = useState(false)
  const [moving, setMoving] = useState<{ from: DateKey; flush: Flush; inSheet: boolean } | null>(null)
  const cardFlush = useRef<(() => Promise<void>) | null>(null)
  const sheetFlush = useRef<(() => Promise<void>) | null>(null)

  const mode = date === today ? 'today' : date === yesterday ? 'yesterday' : 'other'
  const hasEntry = (d: DateKey) => entries.some((e) => e.date === d)
  const past = groupByMonth(entries.filter((e) => e.date !== date))

  return (
    <div className="px-4 pb-6">
      <h1 className="pt-4 pb-4 text-[34px] leading-tight font-bold tracking-tight">Дневник</h1>

      <section className="rounded-2xl bg-card p-4" aria-label="Запись дня">
        <Segmented
          value={mode}
          options={[
            ['today', 'Сегодня'],
            ['yesterday', 'Вчера'],
            ['other', 'Другой'],
          ]}
          onChange={(m) => setDate(m === 'today' ? today : m === 'yesterday' ? yesterday : addDays(today, -2))}
        />
        {mode === 'other' && (
          <label className="mt-3 block text-[15px] text-mut">
            День
            <input
              type="date"
              value={date}
              max={today}
              onChange={(e) => e.target.value && e.target.value <= today && setDate(e.target.value)}
              className="mt-1 h-12 w-full rounded-xl border border-line bg-bg px-3 text-[17px] text-ink outline-none focus:border-accent"
            />
          </label>
        )}
        <p className="mt-3 mb-3 text-[15px] text-mut first-letter:uppercase">
          {mode === 'today' ? 'Сегодня, ' : mode === 'yesterday' ? 'Вчера, ' : ''}
          <span className={mode === 'other' ? '' : 'lowercase'}>{formatLong(date)}</span>
        </p>
        {initial !== today && date === yesterday && (
          <p className="-mt-1 mb-3 rounded-xl bg-accent/10 px-3 py-2 text-[14px] leading-snug">
            Уже ночь — пишете за вчера. Если нужно за сегодня, нажмите «Сегодня» вверху.
          </p>
        )}
        <JournalEditor key={date} date={date} flushRef={cardFlush} />
        {hasEntry(date) && (
          <button
            onClick={() => setMoving({ from: date, flush: cardFlush, inSheet: false })}
            className="mt-1 min-h-11 text-[15px] font-medium text-accent"
          >
            Перенести на другой день
          </button>
        )}
      </section>

      <section className="mt-6" aria-label="Записи">
        <h2 className="mb-2 px-1 text-[20px] font-bold">Записи</h2>
        {past.length === 0 ? (
          <p className="rounded-2xl bg-card p-4 text-[15px] text-mut">Здесь появятся записи других дней.</p>
        ) : (
          past.map((g) => (
            <div key={g.title} className="mb-4">
              <h3 className="mb-1.5 px-1 text-[14px] font-semibold text-mut">{g.title}</h3>
              <ul className="flex flex-col gap-2">
                {g.entries.map((e) => (
                  <li key={e.date}>
                    <button
                      onClick={() => {
                        setConfirmDelete(false)
                        setOpen(e.date)
                      }}
                      className="w-full rounded-2xl bg-card px-4 py-3 text-left active:opacity-70"
                    >
                      <span className="flex items-center justify-between gap-3">
                        <span className="font-semibold first-letter:uppercase">{formatShortDay(e.date)}</span>
                        {e.mood !== null && (
                          <span className="text-[22px] leading-none" aria-label={`Оценка: ${moodOf(e.mood)?.label}`}>
                            {moodOf(e.mood)?.emoji}
                          </span>
                        )}
                      </span>
                      {e.text.trim() && (
                        <span className="mt-1 line-clamp-3 block text-[15px] leading-snug whitespace-pre-line text-mut">
                          {e.text}
                        </span>
                      )}
                    </button>
                  </li>
                ))}
              </ul>
            </div>
          ))
        )}
      </section>

      {/* Запись другого дня */}
      <Sheet
        open={!!open}
        onClose={() => setOpen(null)}
        title={open ? formatShortDay(open).replace(/^./, (c) => c.toUpperCase()) : ''}
      >
        {open && (
          <div className="flex flex-col gap-3 pt-2">
            <JournalEditor key={open} date={open} flushRef={sheetFlush} />
            <Button kind="secondary" onClick={() => setMoving({ from: open, flush: sheetFlush, inSheet: true })}>
              Перенести на другой день
            </Button>
            {confirmDelete ? (
              <div className="rounded-2xl bg-card p-4">
                <p className="mb-3">Удалить запись? Отменить это будет нельзя.</p>
                <div className="grid grid-cols-2 gap-2">
                  <Button kind="secondary" onClick={() => setConfirmDelete(false)}>
                    Отмена
                  </Button>
                  <Button
                    kind="danger"
                    onClick={async () => {
                      const d = open
                      setOpen(null)
                      // даём панели закрыться (она досохраняет набранное), потом удаляем
                      await new Promise((r) => setTimeout(r, 50))
                      await deleteEntry(d)
                      toast('Запись удалена')
                    }}
                  >
                    Удалить
                  </Button>
                </div>
              </div>
            ) : (
              <Button kind="danger" onClick={() => setConfirmDelete(true)}>
                Удалить запись
              </Button>
            )}
          </div>
        )}
      </Sheet>

      <MoveSheet
        moving={moving}
        today={today}
        onClose={() => setMoving(null)}
        onMoved={(to) => {
          if (moving?.inSheet) setOpen(null)
          else setDate(to)
        }}
      />
    </div>
  )
}

/** Перенос записи на другой день */
function MoveSheet({
  moving,
  today,
  onClose,
  onMoved,
}: {
  moving: { from: DateKey; flush: Flush } | null
  today: DateKey
  onClose: () => void
  onMoved: (to: DateKey) => void
}) {
  return (
    <Sheet open={!!moving} onClose={onClose} title="Перенести запись">
      {moving && <MoveBody key={moving.from} moving={moving} today={today} onClose={onClose} onMoved={onMoved} />}
    </Sheet>
  )
}

function MoveBody({
  moving,
  today,
  onClose,
  onMoved,
}: {
  moving: { from: DateKey; flush: Flush }
  today: DateKey
  onClose: () => void
  onMoved: (to: DateKey) => void
}) {
  const [to, setTo] = useState(() => (moving.from === today ? addDays(today, -1) : moving.from))
  const [error, setError] = useState('')
  return (
    <div className="flex flex-col gap-4 pt-2">
      <p className="leading-relaxed">
        Запись за <b>{formatDayMonth(moving.from)}</b> переедет на выбранный день.
      </p>
      <label className="text-[15px] text-mut">
        На какой день
        <input
          type="date"
          value={to}
          max={today}
          onChange={(e) => {
            setTo(e.target.value)
            setError('')
          }}
          className="mt-1 h-12 w-full rounded-xl border border-line bg-card px-3 text-[17px] text-ink outline-none focus:border-accent"
        />
      </label>
      {error && (
        <p role="alert" className="-mt-1 font-medium text-danger">
          {error}
        </p>
      )}
      <Button
        onClick={async () => {
          if (!to || to > today) return setError('Выберите прошедший день или сегодня')
          if (to === moving.from) return setError('Запись уже за этот день')
          await moving.flush.current?.()
          const ok = await moveEntry(moving.from, to)
          if (!ok) return setError(`На ${formatDayMonth(to)} уже есть запись — выберите другой день`)
          toast(`Запись перенесена на ${formatDayMonth(to)}`)
          onMoved(to)
          onClose()
        }}
      >
        Перенести
      </Button>
    </div>
  )
}
