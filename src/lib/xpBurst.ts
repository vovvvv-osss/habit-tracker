export interface Burst {
  id: number
  x: number
  y: number
  text: string
}

type Listener = (b: Burst) => void
const listeners = new Set<Listener>()
let seq = 0

/** Показать всплывающее «+10 XP» над элементом, по которому нажали */
export function xpBurst(el: Element | null, text: string) {
  if (!el) return
  const r = el.getBoundingClientRect()
  const b = { id: ++seq, x: r.left + r.width / 2, y: r.top, text }
  listeners.forEach((l) => l(b))
}

export function onXpBurst(l: Listener) {
  listeners.add(l)
  return () => {
    listeners.delete(l)
  }
}
