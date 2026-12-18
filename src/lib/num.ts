/** «62,5» → 62.5; пусто или не число → null */
export function parseNum(text: string): number | null {
  const t = text.trim().replace(/\s/g, '').replace(',', '.')
  if (!t) return null
  const n = Number(t)
  return Number.isFinite(n) && n >= 0 ? Math.round(n * 100) / 100 : null
}

/** Число для поля ввода: 62.5 → «62,5» */
export const numText = (n: number | null | undefined) =>
  n === null || n === undefined ? '' : String(n).replace('.', ',')

const moneyFmt = new Intl.NumberFormat('ru-RU', { maximumFractionDigits: 2 })
/** 18500 → «18 500 ₽» */
export const formatMoney = (n: number) => `${moneyFmt.format(n)}\u00a0₽`
