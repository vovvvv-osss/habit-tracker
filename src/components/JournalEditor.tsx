import { useEffect, useRef, useState } from 'react'
import type { DateKey } from '../lib/dates'
import { db } from '../lib/db'
import { MOODS, moodOf, saveEntry } from '../lib/journal'

/**
 * Запись дня: оценка 1–5 и текст. Сохраняется сама, через полсекунды после ввода;
 * если закрыть экран раньше — несохранённое сохраняется при закрытии.
 */
export function JournalEditor({
  date,
  autoFocus,
  flushRef,
}: {
  date: DateKey
  autoFocus?: boolean
  /** Сюда редактор кладёт функцию «сохранить немедленно» — нужна перед переносом записи */
  flushRef?: { current: (() => Promise<void>) | null }
}) {
  const [loaded, setLoaded] = useState(false)
  const [text, setText] = useState('')
  const [mood, setMood] = useState<number | null>(null)
  const [status, setStatus] = useState<'idle' | 'saving' | 'saved'>('idle')
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null)
  const pending = useRef<{ text: string; mood: number | null } | null>(null)
  const area = useRef<HTMLTextAreaElement>(null)

  useEffect(() => {
    let alive = true
    db.journal.get(date).then((e) => {
      if (!alive) return
      if (e) {
        setText(e.text)
        setMood(e.mood)
      }
      setLoaded(true)
      if (autoFocus) area.current?.focus()
    })
    return () => {
      alive = false
      // закрыли экран, не дождавшись сохранения — сохраняем сразу
      if (timer.current) clearTimeout(timer.current)
      if (pending.current) void saveEntry(date, pending.current.text, pending.current.mood)
    }
  }, [date, autoFocus])

  useEffect(() => {
    if (!flushRef) return
    flushRef.current = async () => {
      if (timer.current) clearTimeout(timer.current)
      timer.current = null
      const p = pending.current
      pending.current = null
      if (p) await saveEntry(date, p.text, p.mood)
    }
    return () => {
      flushRef.current = null
    }
  }, [date, flushRef])

  const save = (t: string, m: number | null, delay: number) => {
    pending.current = { text: t, mood: m }
    setStatus('saving')
    if (timer.current) clearTimeout(timer.current)
    timer.current = setTimeout(async () => {
      timer.current = null
      const p = pending.current
      pending.current = null
      if (p) await saveEntry(date, p.text, p.mood)
      setStatus('saved')
    }, delay)
  }

  if (!loaded) return <div className="h-48" />

  return (
    <div className="flex flex-col gap-3">
      <div>
        <p className="mb-2 text-[15px] font-medium">Как прошёл день?</p>
        <div className="grid grid-cols-5 gap-1.5" role="group" aria-label="Оценка дня">
          {MOODS.map((m) => (
            <button
              key={m.value}
              type="button"
              onClick={() => {
                const next = mood === m.value ? null : m.value
                setMood(next)
                save(text, next, 0)
              }}
              aria-pressed={mood === m.value}
              aria-label={`${m.value} — ${m.label}`}
              className={`grid h-13 place-items-center rounded-2xl text-[28px] transition ${
                mood === m.value ? 'scale-105 bg-accent/15 ring-2 ring-accent' : 'bg-bg'
              } ${mood !== null && mood !== m.value ? 'opacity-45' : ''}`}
            >
              {m.emoji}
            </button>
          ))}
        </div>
        <p className="mt-1.5 h-5 text-center text-[14px] text-mut">{moodOf(mood)?.label ?? ''}</p>
      </div>
      <label>
        <span className="sr-only">Запись</span>
        <textarea
          ref={area}
          value={text}
          onChange={(e) => {
            setText(e.target.value)
            save(e.target.value, mood, 600)
          }}
          rows={5}
          maxLength={5000}
          placeholder="Что получилось, что мешало, за что благодарен…"
          className="min-h-36 w-full rounded-2xl border border-line bg-bg px-4 py-3 text-[17px] leading-relaxed outline-none focus:border-accent"
        />
      </label>
      <p className="-mt-1 h-5 text-right text-[13px] text-mut" role="status">
        {status === 'saving' ? 'Сохраняю…' : status === 'saved' ? 'Сохранено' : ''}
      </p>
    </div>
  )
}
