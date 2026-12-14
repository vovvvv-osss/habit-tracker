import { useEffect, useRef, useState } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { db } from '../lib/db'
import { formatShortDay, fromKey } from '../lib/dates'
import { exerciseHistory, numText, setLabel, type ProgressPoint } from '../lib/sport'
import { Sheet } from './ui'

/** Панель «Прогресс по упражнению»: цифры, график, история */
export function ProgressSheet({ ex, onClose }: { ex: { id: string; name: string } | null; onClose: () => void }) {
  return (
    <Sheet open={!!ex} onClose={onClose} title={ex?.name ?? ''}>
      {ex && <ProgressBody ex={ex} />}
    </Sheet>
  )
}

const shortDate = new Intl.DateTimeFormat('ru-RU', { day: 'numeric', month: 'short' })
const fmtDate = (p: ProgressPoint) => shortDate.format(fromKey(p.date)).replace('.', '')

function ProgressBody({ ex }: { ex: { id: string; name: string } }) {
  const sessions = useLiveQuery(() => db.sessions.toArray(), [])
  if (!sessions) return null
  const { metric, points } = exerciseHistory(sessions, ex)
  const unit = metric === 'weight' ? 'кг' : 'повт.'
  const fmt = (v: number) => `${numText(v)} ${unit}`

  if (!points.length) {
    return (
      <p className="rounded-2xl bg-card p-5 leading-relaxed text-mut">
        Пока нет завершённых тренировок с этим упражнением. Проведите тренировку, и здесь появится прогресс.
      </p>
    )
  }

  const last = points.at(-1)!
  const first = points[0]
  const best = Math.max(...points.map((p) => p.value))
  const delta = Math.round((last.value - first.value) * 100) / 100

  return (
    <div className="flex flex-col gap-4 pt-1">
      <div className="grid grid-cols-3 gap-2">
        <Stat label="Последний" value={fmt(last.value)} />
        <Stat label="Рекорд" value={fmt(best)} />
        <Stat
          label={points.length > 1 ? `С ${fmtDate(first)}` : 'Изменение'}
          value={
            points.length > 1 ? `${delta > 0 ? '+' : delta < 0 ? '−' : ''}${numText(Math.abs(delta))} ${unit}` : '—'
          }
        />
      </div>

      <section className="rounded-2xl bg-card p-3" aria-label="График прогресса">
        <h3 className="px-1 text-[15px] font-semibold">
          {metric === 'weight' ? 'Максимальный вес за тренировку, кг' : 'Максимум повторов за тренировку'}
        </h3>
        {points.length > 1 ? (
          <LineChart points={points} format={fmt} />
        ) : (
          <p className="px-1 py-6 text-center text-[15px] text-mut">График появится после второй тренировки.</p>
        )}
      </section>

      <section aria-label="История по тренировкам">
        <h3 className="mb-2 px-1 text-[17px] font-bold">По тренировкам</h3>
        <ul className="divide-y divide-line overflow-hidden rounded-2xl bg-card">
          {[...points].reverse().map((p) => (
            <li key={p.sessionId} className="px-4 py-2.5">
              <div className="flex items-baseline justify-between gap-3">
                <span className="text-[15px] first-letter:uppercase">{formatShortDay(p.date)}</span>
                <span className="font-semibold tabular-nums">{fmt(p.value)}</span>
              </div>
              <p className="text-[14px] text-mut tabular-nums">{p.sets.map((x) => setLabel(x)).join(' · ')}</p>
            </li>
          ))}
        </ul>
        <p className="mt-2 px-1 text-[13px] text-mut">
          «60×10» — 60 кг на 10 повторов. Считаются подходы с галочкой; если галочек не было — все подходы.
        </p>
      </section>
    </div>
  )
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-2xl bg-card px-3 py-2.5">
      <p className="truncate text-[13px] text-mut">{label}</p>
      <p className="mt-0.5 text-[18px] leading-tight font-bold whitespace-nowrap tabular-nums">{value}</p>
    </div>
  )
}

/** Красивые деления оси: шаг 1, 2, 2.5 или 5 × 10^k */
function niceTicks(min: number, max: number, count = 4): number[] {
  if (min === max) {
    min -= 1
    max += 1
  }
  const raw = (max - min) / count
  const mag = 10 ** Math.floor(Math.log10(raw))
  const step = [1, 2, 2.5, 5, 10].map((m) => m * mag).find((s) => s >= raw) ?? 10 * mag
  const lo = Math.floor(min / step) * step
  const hi = Math.ceil(max / step) * step
  const ticks: number[] = []
  for (let v = lo; v <= hi + step / 2; v += step) ticks.push(Math.round(v * 100) / 100)
  return ticks
}

/** Линия по времени: подсказка по касанию (вертикальная линия прилипает к ближайшей точке) */
function LineChart({ points, format }: { points: ProgressPoint[]; format: (v: number) => string }) {
  const box = useRef<HTMLDivElement>(null)
  const [w, setW] = useState(0)
  const [active, setActive] = useState<number | null>(null)

  useEffect(() => {
    const el = box.current
    if (!el) return
    const ro = new ResizeObserver(() => setW(el.clientWidth))
    ro.observe(el)
    return () => ro.disconnect()
  }, [])

  const H = 210
  const m = { t: 22, r: 18, b: 26, l: 40 }
  const ticks = niceTicks(Math.min(...points.map((p) => p.value)), Math.max(...points.map((p) => p.value)))
  const yMin = ticks[0]
  const yMax = ticks.at(-1)!
  const times = points.map((p) => Date.parse(p.startedAt))
  const t0 = times[0]
  const t1 = times.at(-1)!
  const x = (i: number) => m.l + ((times[i] - t0) / (t1 - t0 || 1)) * (w - m.l - m.r)
  const y = (v: number) => m.t + (1 - (v - yMin) / (yMax - yMin || 1)) * (H - m.t - m.b)

  const line = points.map((p, i) => `${i ? 'L' : 'M'}${x(i).toFixed(1)},${y(p.value).toFixed(1)}`).join('')
  const area = `${line}L${x(points.length - 1).toFixed(1)},${H - m.b}L${x(0).toFixed(1)},${H - m.b}Z`
  const lastI = points.length - 1

  const nearest = (clientX: number) => {
    const rect = box.current!.getBoundingClientRect()
    const px = clientX - rect.left
    let best = 0
    for (let i = 1; i < points.length; i++) if (Math.abs(x(i) - px) < Math.abs(x(best) - px)) best = i
    return best
  }

  const a = active === null ? null : points[active]
  const tipLeft = active === null ? 0 : Math.min(Math.max(x(active) - 80, 0), Math.max(0, w - 160))

  return (
    <div ref={box} className="relative mt-2 select-none" style={{ height: H }}>
      {w > 0 && (
        <svg
          width={w}
          height={H}
          role="img"
          aria-label={`График: от ${format(points[0].value)} до ${format(points[lastI].value)}`}
          tabIndex={0}
          className="block touch-pan-y outline-none focus-visible:ring-2 focus-visible:ring-accent"
          onPointerDown={(e) => setActive(nearest(e.clientX))}
          onPointerMove={(e) => (e.pointerType === 'mouse' || e.buttons) && setActive(nearest(e.clientX))}
          onPointerLeave={(e) => e.pointerType === 'mouse' && setActive(null)}
          onKeyDown={(e) => {
            if (e.key === 'ArrowLeft') setActive((i) => Math.max(0, (i ?? lastI + 1) - 1))
            if (e.key === 'ArrowRight') setActive((i) => Math.min(lastI, (i ?? -1) + 1))
            if (e.key === 'Escape') setActive(null)
          }}
          onBlur={() => setActive(null)}
        >
          {/* сетка и подписи оси */}
          {ticks.map((t) => (
            <g key={t}>
              <line x1={m.l} x2={w - m.r} y1={y(t)} y2={y(t)} stroke="var(--line)" strokeWidth={1} />
              <text x={m.l - 8} y={y(t) + 4} textAnchor="end" fontSize={12} fill="var(--mut)" className="tabular-nums">
                {numText(t)}
              </text>
            </g>
          ))}
          <text x={m.l} y={H - 6} fontSize={12} fill="var(--mut)">
            {fmtDate(points[0])}
          </text>
          <text x={w - m.r} y={H - 6} fontSize={12} fill="var(--mut)" textAnchor="end">
            {fmtDate(points[lastI])}
          </text>

          {/* заливка, линия, точки */}
          <path d={area} fill="var(--chart)" opacity={0.1} />
          <path
            d={line}
            fill="none"
            stroke="var(--chart)"
            strokeWidth={2}
            strokeLinejoin="round"
            strokeLinecap="round"
          />
          {active !== null && (
            <line x1={x(active)} x2={x(active)} y1={m.t - 6} y2={H - m.b} stroke="var(--mut)" strokeWidth={1} />
          )}
          {points.map((p, i) => (
            <circle
              key={p.sessionId}
              cx={x(i)}
              cy={y(p.value)}
              r={i === active ? 6 : 4}
              fill="var(--chart)"
              stroke="var(--card)"
              strokeWidth={2}
            />
          ))}
          {/* подпись последнего значения */}
          {active === null && (
            <text
              x={x(lastI)}
              y={y(points[lastI].value) - 10}
              textAnchor="end"
              fontSize={13}
              fontWeight={700}
              fill="var(--ink)"
              className="tabular-nums"
            >
              {numText(points[lastI].value)}
            </text>
          )}
        </svg>
      )}

      {a && (
        <div
          className="pointer-events-none absolute top-0 w-40 rounded-xl border border-line bg-bg px-3 py-2 shadow-md"
          style={{ left: tipLeft }}
          role="status"
        >
          <p className="text-[17px] leading-tight font-bold tabular-nums">{format(a.value)}</p>
          <p className="text-[13px] text-mut first-letter:uppercase">{formatShortDay(a.date)}</p>
          <p className="mt-0.5 truncate text-[13px] text-mut tabular-nums">
            {a.sets.map((x) => setLabel(x)).join(' · ')}
          </p>
        </div>
      )}
    </div>
  )
}
