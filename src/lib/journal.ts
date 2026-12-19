import { fromKey, type DateKey } from './dates'
import { db } from './db'

/** Запись дневника — одна на день */
export interface JournalEntry {
  /** День записи — он же ключ */
  date: DateKey
  text: string
  /** Оценка дня 1–5 или null, если не выбрана */
  mood: number | null
  createdAt: string
  updatedAt: string
}

export const MOODS = [
  { value: 1, emoji: '😞', label: 'Плохо' },
  { value: 2, emoji: '😕', label: 'Так себе' },
  { value: 3, emoji: '😐', label: 'Нормально' },
  { value: 4, emoji: '🙂', label: 'Хорошо' },
  { value: 5, emoji: '😄', label: 'Отлично' },
]

export const moodOf = (v: number | null) => MOODS.find((m) => m.value === v)

/** Запись считается, если есть текст или оценка */
export const hasContent = (e: Pick<JournalEntry, 'text' | 'mood'>) => !!e.text.trim() || e.mood !== null

/** Сохранить запись дня; пустая запись удаляется */
export async function saveEntry(date: DateKey, text: string, mood: number | null): Promise<void> {
  await db.transaction('rw', db.journal, async () => {
    if (!hasContent({ text, mood })) {
      await db.journal.delete(date)
      return
    }
    const old = await db.journal.get(date)
    const now = new Date().toISOString()
    await db.journal.put({ date, text, mood, createdAt: old?.createdAt ?? now, updatedAt: now })
  })
}

export async function deleteEntry(date: DateKey): Promise<void> {
  await db.journal.delete(date)
}

const monthFmt = new Intl.DateTimeFormat('ru-RU', { month: 'long', year: 'numeric' })

/** Записи по месяцам, свежие сверху: [{ title: 'Декабрь 2026', entries }] */
export function groupByMonth(entries: JournalEntry[]): { title: string; entries: JournalEntry[] }[] {
  const sorted = [...entries].sort((a, b) => b.date.localeCompare(a.date))
  const groups: { title: string; entries: JournalEntry[] }[] = []
  for (const e of sorted) {
    const t = monthFmt.format(fromKey(e.date)).replace(/\s*г\.?$/, '')
    const title = t[0].toUpperCase() + t.slice(1)
    if (groups.at(-1)?.title === title) groups.at(-1)!.entries.push(e)
    else groups.push({ title, entries: [e] })
  }
  return groups
}
