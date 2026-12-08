type Listener = (message: string) => void
const listeners = new Set<Listener>()

/** Показать короткое сообщение внизу экрана */
export function toast(message: string) {
  listeners.forEach((l) => l(message))
}

export function onToast(l: Listener) {
  listeners.add(l)
  return () => {
    listeners.delete(l)
  }
}
