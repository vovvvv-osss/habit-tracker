import { useEffect, useState, type ReactNode } from 'react'
import { createPortal } from 'react-dom'
import { onToast } from '../lib/toast'
import { onXpBurst, xpBurst, type Burst } from '../lib/xpBurst'
import { IconCheck } from './Icons'

/**
 * Сколько панелей открыто сейчас. Прокрутку страницы под панелями выключаем, пока открыта хотя бы одна:
 * так панели можно открывать друг поверх друга и закрывать в любом порядке.
 */
let openSheets = 0

/** Панель, выезжающая снизу экрана */
export function Sheet({
  open,
  onClose,
  title,
  children,
}: {
  open: boolean
  onClose: () => void
  title: string
  children: ReactNode
}) {
  useEffect(() => {
    if (!open) return
    openSheets++
    document.body.style.overflow = 'hidden'
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose()
    window.addEventListener('keydown', onKey)
    return () => {
      openSheets--
      if (openSheets === 0) document.body.style.overflow = ''
      window.removeEventListener('keydown', onKey)
    }
  }, [open, onClose])
  if (!open) return null
  return createPortal(
    <div className="fixed inset-0 z-40 flex flex-col justify-end">
      <div className="anim-fade absolute inset-0 bg-black/40" onClick={onClose} />
      <div
        role="dialog"
        aria-modal="true"
        aria-label={title}
        className="anim-sheet relative max-h-[92dvh] overflow-y-auto rounded-t-3xl bg-bg pb-safe shadow-2xl"
      >
        <div className="sticky top-0 z-10 flex items-center justify-between bg-bg/95 px-5 pt-3 pb-2 backdrop-blur">
          <div className="absolute left-1/2 top-1.5 h-1 w-10 -translate-x-1/2 rounded-full bg-line" />
          <h2 className="pt-2 text-xl font-bold">{title}</h2>
          <button onClick={onClose} className="mt-2 min-h-11 rounded-full px-3 text-[17px] font-medium text-accent">
            Закрыть
          </button>
        </div>
        <div className="px-5 pb-6">{children}</div>
      </div>
    </div>,
    document.body,
  )
}

export function Button({
  children,
  onClick,
  kind = 'primary',
  type = 'button',
  disabled,
}: {
  children: ReactNode
  onClick?: () => void
  kind?: 'primary' | 'secondary' | 'danger'
  type?: 'button' | 'submit'
  disabled?: boolean
}) {
  const cls = {
    primary: 'bg-accent text-white',
    secondary: 'bg-card text-ink border border-line',
    danger: 'bg-card text-danger border border-line',
  }[kind]
  return (
    <button
      type={type}
      onClick={onClick}
      disabled={disabled}
      className={`min-h-12 w-full rounded-2xl px-4 text-[17px] font-semibold transition active:scale-[0.98] disabled:opacity-40 ${cls}`}
    >
      {children}
    </button>
  )
}

/** Круговой индикатор прогресса */
export function ProgressRing({
  value,
  size = 64,
  stroke = 7,
  color = 'var(--accent)',
  children,
}: {
  value: number
  size?: number
  stroke?: number
  color?: string
  children?: ReactNode
}) {
  const r = (size - stroke) / 2
  const c = 2 * Math.PI * r
  const v = Math.max(0, Math.min(1, value))
  return (
    <div className="relative shrink-0" style={{ width: size, height: size }}>
      <svg width={size} height={size} className="-rotate-90" aria-hidden>
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="var(--line)" strokeWidth={stroke} />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          fill="none"
          stroke={color}
          strokeWidth={stroke}
          strokeLinecap="round"
          strokeDasharray={c}
          strokeDashoffset={c * (1 - v)}
          style={{ transition: 'stroke-dashoffset 0.5s ease' }}
        />
      </svg>
      <div className="absolute inset-0 grid place-items-center">{children}</div>
    </div>
  )
}

/** Большая круглая галочка */
export function CheckButton({
  done,
  color,
  label,
  xp,
  onToggle,
}: {
  done: boolean
  color: string
  label: string
  /** Что показать над галочкой при отметке, например «+10 XP» */
  xp?: string
  onToggle: () => void
}) {
  const [bump, setBump] = useState(0)
  return (
    <button
      onClick={(e) => {
        setBump((b) => b + 1)
        if (!done && xp) xpBurst(e.currentTarget, xp)
        navigator.vibrate?.(10)
        onToggle()
      }}
      aria-pressed={done}
      aria-label={`${label}: ${done ? 'выполнено, нажмите, чтобы снять' : 'отметить выполненным'}`}
      className="grid size-13 shrink-0 place-items-center rounded-full"
    >
      <span
        key={bump}
        className={`grid size-11 place-items-center rounded-full border-[2.5px] transition-colors duration-200 ${bump ? 'anim-pop' : ''}`}
        style={{
          borderColor: color,
          background: done ? color : 'transparent',
        }}
      >
        <IconCheck className={`size-6 text-white transition-opacity ${done ? 'opacity-100' : 'opacity-0'}`} />
      </span>
    </button>
  )
}

export function Toaster() {
  const [msg, setMsg] = useState<{ text: string; id: number } | null>(null)
  useEffect(
    () =>
      onToast((text) => {
        const id = Date.now()
        setMsg({ text, id })
        setTimeout(() => setMsg((m) => (m?.id === id ? null : m)), 2800)
      }),
    [],
  )
  if (!msg) return null
  return (
    <div
      className="pointer-events-none fixed inset-x-0 z-50 flex justify-center px-4"
      style={{ top: 'calc(env(safe-area-inset-top) + 10px)' }}
    >
      <div
        key={msg.id}
        role="status"
        className="anim-toast max-w-md rounded-2xl bg-ink px-4 py-3 text-center text-[15px] font-medium text-bg shadow-lg"
      >
        {msg.text}
      </div>
    </div>
  )
}

/** Группа строк в стиле настроек iOS */
export function Group({ title, footer, children }: { title?: string; footer?: ReactNode; children: ReactNode }) {
  return (
    <section className="mb-7">
      {title && <h3 className="mb-2 px-4 text-[14px] font-medium text-mut">{title}</h3>}
      <div className="divide-y divide-line overflow-hidden rounded-2xl bg-card">{children}</div>
      {footer && <div className="mt-2 px-4 text-[13px] leading-snug text-mut">{footer}</div>}
    </section>
  )
}

/** Переключатель из 2–3 вариантов */
export function Segmented<T extends string>({
  value,
  options,
  onChange,
}: {
  value: T
  options: [T, string][]
  onChange: (v: T) => void
}) {
  return (
    <div
      className="grid gap-1 rounded-2xl bg-line/70 p-1"
      style={{ gridTemplateColumns: `repeat(${options.length}, minmax(0, 1fr))` }}
    >
      {options.map(([v, label]) => (
        <button
          type="button"
          key={v}
          onClick={() => onChange(v)}
          aria-pressed={value === v}
          className={`min-h-11 rounded-xl px-1 text-[15px] font-semibold ${value === v ? 'bg-card shadow-sm' : 'text-mut'}`}
        >
          {label}
        </button>
      ))}
    </div>
  )
}

/** Кнопка количественной привычки: кольцо прогресса со значением внутри */
export function CountButton({
  value,
  target,
  color,
  label,
  onClick,
}: {
  value: number
  target: number
  color: string
  label: string
  onClick: () => void
}) {
  const done = value >= target
  return (
    <button
      onClick={onClick}
      aria-label={`${label}: ${value} из ${target}${done ? ', выполнено' : ''}. Изменить`}
      className="grid size-13 shrink-0 place-items-center rounded-full"
    >
      {done ? (
        <span
          key="done"
          className="anim-pop grid size-11 place-items-center rounded-full"
          style={{ background: color }}
        >
          <IconCheck className="size-6 text-white" />
        </span>
      ) : (
        <ProgressRing value={value / target} size={46} stroke={4.5} color={color}>
          <span className="text-[13px] font-bold tabular-nums">{value > 999 ? '999+' : value}</span>
        </ProgressRing>
      )}
    </button>
  )
}

/** Всплывающие «+10 XP» над нажатыми галочками */
export function XpBursts() {
  const [list, setList] = useState<Burst[]>([])
  useEffect(
    () =>
      onXpBurst((b) => {
        setList((l) => [...l, b])
        setTimeout(() => setList((l) => l.filter((x) => x.id !== b.id)), 1100)
      }),
    [],
  )
  return (
    <>
      {list.map((b) => (
        <span
          key={b.id}
          aria-hidden
          className="anim-xp pointer-events-none fixed z-50 rounded-full bg-accent px-2.5 py-1 text-[14px] font-bold whitespace-nowrap text-white shadow-md"
          style={{ left: b.x, top: b.y - 30 }}
        >
          {b.text}
        </span>
      ))}
    </>
  )
}

/** Пустой экран: картинка-эмодзи, заголовок, пояснение и кнопка */
export function EmptyState({
  emoji,
  title,
  text,
  action,
}: {
  emoji: string
  title: string
  text: string
  action?: { label: string; onClick: () => void }
}) {
  return (
    <div className="rounded-2xl bg-card px-6 py-7 text-center">
      <p className="text-[40px] leading-none" aria-hidden>
        {emoji}
      </p>
      <p className="mt-3 text-[17px] font-semibold">{title}</p>
      <p className="mt-1 text-[15px] leading-snug text-mut">{text}</p>
      {action && (
        <div className="mt-4">
          <Button onClick={action.onClick}>{action.label}</Button>
        </div>
      )}
    </div>
  )
}
