/** Первый символ строки с учётом составных эмодзи (флаги, ✍️ и т. п.) */
export function firstGrapheme(s: string): string {
  const seg = (Intl as unknown as { Segmenter?: typeof Intl.Segmenter }).Segmenter
  if (seg) return [...new seg('ru', { granularity: 'grapheme' }).segment(s)][0]?.segment ?? ''
  return [...s][0] ?? ''
}
