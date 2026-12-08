import { useEffect, useState } from 'react'
import { backupFileName, buildBackup, summary, type Backup } from '../lib/backup'
import { setSetting } from '../lib/db'
import { toast } from '../lib/toast'
import { IconShare } from './Icons'
import { Button, Sheet } from './ui'

/**
 * Экспорт. Файл готовится заранее, а «Поделиться» вызывается прямо по нажатию:
 * iOS разрешает открыть меню «Поделиться» только сразу после касания.
 */
export function ExportSheet({ open, onClose }: { open: boolean; onClose: () => void }) {
  return (
    <Sheet open={open} onClose={onClose} title="Резервная копия">
      {open && <ExportBody onClose={onClose} />}
    </Sheet>
  )
}

function ExportBody({ onClose }: { onClose: () => void }) {
  const [backup, setBackup] = useState<Backup | null>(null)

  useEffect(() => {
    buildBackup().then(setBackup)
  }, [])

  async function save() {
    if (!backup) return
    const name = backupFileName(backup)
    const file = new File([JSON.stringify(backup, null, 1)], name, { type: 'application/json' })
    try {
      if (navigator.canShare?.({ files: [file] })) {
        await navigator.share({ files: [file] })
      } else {
        const url = URL.createObjectURL(file)
        const a = document.createElement('a')
        a.href = url
        a.download = name
        document.body.appendChild(a)
        a.click()
        a.remove()
        setTimeout(() => URL.revokeObjectURL(url), 10_000)
      }
      await setSetting('lastBackupAt', new Date().toISOString())
      await setSetting('backupSnoozeUntil', null)
      toast('Резервная копия сохранена')
      onClose()
    } catch (e) {
      if ((e as Error).name !== 'AbortError') toast('Не удалось сохранить файл')
    }
  }

  return (
    <div className="flex flex-col gap-4 pt-2">
      <p className="leading-relaxed">
        Все данные сохранятся в один файл. В меню «Поделиться» выберите <b>«Сохранить в Файлы»</b> и лучше папку в{' '}
        <b>iCloud Drive</b>: так копия переживёт даже потерю телефона.
      </p>
      <div className="rounded-2xl bg-card p-4 text-[15px] text-mut">
        {backup ? `В копии: ${summary(backup)}` : 'Готовлю файл…'}
      </div>
      <Button onClick={save} disabled={!backup}>
        <span className="inline-flex items-center gap-2">
          <IconShare className="size-5" /> Сохранить файл
        </span>
      </Button>
    </div>
  )
}
