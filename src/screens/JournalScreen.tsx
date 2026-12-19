import { useState } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { db } from '../lib/db'
import { formatLong, formatShortDay, type DateKey } from '../lib/dates'
import { deleteEntry, groupByMonth, moodOf } from '../lib/journal'
import { toast } from '../lib/toast'
import { IconChevron } from '../components/Icons'
import { JournalEditor } from '../components/JournalEditor'
import { Button, Sheet } from '../components/ui'

export function JournalScreen({ today, onBack }: { today: DateKey; onBack: () => void }) {
  const entries = useLiveQuery(() => db.journal.toArray(), [])
  const [open, setOpen] = useState<DateKey | null>(null)
  const [confirmDelete, setConfirmDelete] = useState(false)
  if (!entries) return null
  const past = groupByMonth(entries.filter((e) => e.date !== today))

  return (
    <div className="px-4 pb-6">
      <div className="pt-3">
        <button onClick={onBack} className="-ml-2 flex min-h-11 items-center gap-0.5 px-1 text-[17px] text-accent">
          <IconChevron className="size-5 rotate-180" />
          Ещё
        </button>
      </div>
      <h1 className="pt-1 pb-4 text-[34px] leading-tight font-bold tracking-tight">Дневник</h1>

      <section className="rounded-2xl bg-card p-4" aria-label="Запись за сегодня">
        <p className="mb-3 text-[15px] text-mut first-letter:uppercase">
          Сегодня, <span className="lowercase">{formatLong(today)}</span>
        </p>
        <JournalEditor key={today} date={today} />
      </section>

      <section className="mt-6" aria-label="Записи">
        <h2 className="mb-2 px-1 text-[20px] font-bold">Записи</h2>
        {past.length === 0 ? (
          <p className="rounded-2xl bg-card p-4 text-[15px] text-mut">Здесь появятся записи прошлых дней.</p>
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

      <Sheet
        open={!!open}
        onClose={() => setOpen(null)}
        title={open ? formatShortDay(open).replace(/^./, (c) => c.toUpperCase()) : ''}
      >
        {open && (
          <div className="flex flex-col gap-3 pt-2">
            <JournalEditor key={open} date={open} />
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
    </div>
  )
}
