import { useRef, useState } from 'react'
import { parseBackup, restoreBackup, summary, type Backup } from '../lib/backup'
import { formatDateTime } from '../lib/dates'
import { toast } from '../lib/toast'
import { Button, Sheet } from './ui'

/** Импорт: выбор файла → проверка → подтверждение → замена данных */
export function useImport() {
  const inputRef = useRef<HTMLInputElement>(null)
  const [pending, setPending] = useState<Backup | null>(null)
  const [error, setError] = useState('')

  const input = (
    <input
      ref={inputRef}
      type="file"
      accept=".json,application/json"
      className="hidden"
      onChange={async (e) => {
        const f = e.target.files?.[0]
        e.target.value = ''
        if (!f) return
        const r = parseBackup(await f.text())
        if (r.ok) setPending(r.backup)
        else setError(r.error)
      }}
    />
  )

  const sheet = (
    <Sheet
      open={!!pending || !!error}
      onClose={() => {
        setPending(null)
        setError('')
      }}
      title="Восстановление"
    >
      <div className="flex flex-col gap-4 pt-2">
        {error ? (
          <>
            <p className="font-medium text-danger">{error}</p>
            <Button kind="secondary" onClick={() => setError('')}>
              Понятно
            </Button>
          </>
        ) : pending ? (
          <>
            <p className="leading-relaxed">
              Копия от <b>{formatDateTime(new Date(pending.exportedAt))}</b>: {summary(pending)}.
            </p>
            <p className="rounded-2xl bg-card p-4 leading-relaxed">
              Все текущие данные на этом устройстве будут <b>заменены</b> данными из файла.
            </p>
            <Button
              onClick={async () => {
                await restoreBackup(pending)
                setPending(null)
                toast('Данные восстановлены')
              }}
            >
              Заменить данные
            </Button>
            <Button kind="secondary" onClick={() => setPending(null)}>
              Отмена
            </Button>
          </>
        ) : null}
      </div>
    </Sheet>
  )

  return {
    open: () => inputRef.current?.click(),
    elements: (
      <>
        {input}
        {sheet}
      </>
    ),
  }
}
