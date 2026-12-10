let tmp: HTMLInputElement | null = null

/**
 * iOS показывает клавиатуру, только если поле получило фокус прямо в ответ на касание.
 * Вызывайте в обработчике нажатия до открытия панели с полем ввода:
 * временное поле ловит фокус, а потом передаёт его настоящему (см. releaseKeyboard).
 */
export function primeKeyboard() {
  releaseKeyboard()
  tmp = document.createElement('input')
  tmp.setAttribute('aria-hidden', 'true')
  tmp.tabIndex = -1
  Object.assign(tmp.style, {
    position: 'fixed',
    top: '0',
    left: '0',
    width: '1px',
    height: '1px',
    opacity: '0',
    fontSize: '16px',
  })
  document.body.appendChild(tmp)
  tmp.focus()
}

export function releaseKeyboard() {
  tmp?.remove()
  tmp = null
}
