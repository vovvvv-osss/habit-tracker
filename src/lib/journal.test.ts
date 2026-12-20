import 'fake-indexeddb/auto'
import { beforeEach, describe, expect, it } from 'vitest'
import { db } from './db'
import { groupByMonth, hasContent, saveEntry, type JournalEntry } from './journal'

beforeEach(async () => {
  await db.journal.clear()
})

describe('дневник', () => {
  it('одна запись на день: повторное сохранение обновляет, дата создания сохраняется', async () => {
    await saveEntry('2026-12-19', 'Первая тренировка в лиге', 5)
    const first = (await db.journal.get('2026-12-19'))!
    await saveEntry('2026-12-19', 'Первая тренировка в лиге. Устал.', 4)
    const second = (await db.journal.get('2026-12-19'))!
    expect(await db.journal.count()).toBe(1)
    expect(second).toMatchObject({ text: 'Первая тренировка в лиге. Устал.', mood: 4, createdAt: first.createdAt })
  })

  it('только оценка без текста — тоже запись; пустая запись удаляется', async () => {
    await saveEntry('2026-12-18', '', 3)
    expect(await db.journal.get('2026-12-18')).toBeTruthy()
    await saveEntry('2026-12-18', '   ', null)
    expect(await db.journal.get('2026-12-18')).toBeUndefined()
    expect(hasContent({ text: ' ', mood: null })).toBe(false)
  })

  it('группировка по месяцам, свежие сверху', () => {
    const e = (date: string): JournalEntry => ({ date, text: 'x', mood: 3, createdAt: '', updatedAt: '' })
    const g = groupByMonth([e('2026-11-30'), e('2026-12-19'), e('2026-12-01')])
    expect(g.map((x) => [x.title, x.entries.map((y) => y.date)])).toEqual([
      ['Декабрь 2026', ['2026-12-19', '2026-12-01']],
      ['Ноябрь 2026', ['2026-11-30']],
    ])
  })
})

describe('дата записи', () => {
  it('ночное правило: до 4 утра без записи за вчера — открываем вчера', async () => {
    const { defaultJournalDate } = await import('./journal')
    expect(defaultJournalDate('2026-12-20', 0, false)).toBe('2026-12-19')
    expect(defaultJournalDate('2026-12-20', 3, false)).toBe('2026-12-19')
    expect(defaultJournalDate('2026-12-20', 3, true)).toBe('2026-12-20') // за вчера уже написано
    expect(defaultJournalDate('2026-12-20', 4, false)).toBe('2026-12-20')
    expect(defaultJournalDate('2026-12-20', 14, false)).toBe('2026-12-20')
  })

  it('перенос записи на другой день; занятый день не перезаписывается', async () => {
    const { moveEntry } = await import('./journal')
    await saveEntry('2026-12-20', 'Писал ночью, а это про вчера', 4)
    expect(await moveEntry('2026-12-20', '2026-12-19')).toBe(true)
    expect(await db.journal.get('2026-12-20')).toBeUndefined()
    expect((await db.journal.get('2026-12-19'))?.text).toBe('Писал ночью, а это про вчера')

    await saveEntry('2026-12-18', 'Другая запись', 3)
    expect(await moveEntry('2026-12-19', '2026-12-18')).toBe(false)
    expect((await db.journal.get('2026-12-18'))?.text).toBe('Другая запись')
    expect(await db.journal.get('2026-12-19')).toBeTruthy()
  })
})
