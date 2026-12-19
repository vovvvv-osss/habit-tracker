import { useEffect } from 'react'
import type { DateKey } from '../lib/dates'
import { getSetting, setSetting } from '../lib/db'
import { isEarned } from '../lib/game'
import { useGame } from '../lib/hooks'
import { toast } from '../lib/toast'

/**
 * Поздравляет с новым уровнем и новыми достижениями (один раз).
 * Что уже показано — хранится в настройках. При первом запуске ничего не показывает,
 * чтобы не засыпать поздравлениями за прошлые заслуги.
 */
export function GameWatcher({ today }: { today: DateKey }) {
  const game = useGame(today)
  useEffect(() => {
    if (!game) return
    let cancelled = false
    ;(async () => {
      const seenLevel = await getSetting<number>('seenLevel')
      const seen = await getSetting<string[]>('seenAchievements')
      if (cancelled) return
      const earned = game.achievements.filter(isEarned)
      if (seenLevel === undefined || seen === undefined) {
        await setSetting('seenLevel', game.level.level)
        await setSetting(
          'seenAchievements',
          earned.map((a) => a.id),
        )
        return
      }
      const fresh = earned.filter((a) => !seen.includes(a.id))
      const messages: string[] = []
      if (game.level.level > seenLevel) messages.push(`Новый уровень: ${game.level.level}!`)
      if (fresh.length) messages.push(`Достижение: ${fresh.map((a) => `${a.emoji} ${a.title}`).join(', ')}`)
      if (messages.length) toast(messages.join(' · '))
      // Запоминаем наибольший достигнутый уровень: если опыт уйдёт и вернётся, второй раз не поздравляем
      if (game.level.level > seenLevel) await setSetting('seenLevel', game.level.level)
      if (fresh.length) await setSetting('seenAchievements', [...seen, ...fresh.map((a) => a.id)])
    })()
    return () => {
      cancelled = true
    }
  }, [game])
  return null
}
