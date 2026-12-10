import { useEffect, useRef, useState, type FormEvent, type ReactNode } from 'react'
import { releaseKeyboard } from '../lib/keyboard'
import { numText, parseNum, setLabel, type Exercise, type SessionExercise, type WSet } from '../lib/sport'
import { IconCheck, IconChevron } from './Icons'
import { Button, Sheet } from './ui'

export interface ExerciseHandlers {
  onSetChange: (exId: string, setId: string, patch: Partial<WSet>) => void
  onAddSet: (exId: string) => void
  onRemoveSet: (exId: string, setId: string) => void
  onRemove: (ex: Exercise | SessionExercise) => void
  onRename?: (ex: Exercise) => void
  onChart: (ex: Exercise) => void
}

/** Упражнение: по нажатию раскрываются строки-подходы (вес и повторы) */
export function ExerciseCard({
  ex,
  session,
  h,
}: {
  ex: Exercise | SessionExercise
  /** true — идёт тренировка: у подходов есть галочки */
  session: boolean
  h: ExerciseHandlers
}) {
  const [open, setOpen] = useState(false)
  const done = ex.sets.filter((s) => s.done).length
  const all = session && ex.sets.length > 0 && done === ex.sets.length
  const cols = session
    ? 'grid-cols-[44px_22px_minmax(0,1fr)_minmax(0,1fr)_40px]'
    : 'grid-cols-[22px_minmax(0,1fr)_minmax(0,1fr)_40px]'

  return (
    <li className="rounded-2xl bg-card">
      <button
        onClick={() => setOpen((o) => !o)}
        aria-expanded={open}
        className="flex min-h-16 w-full items-center gap-3 px-4 py-3 text-left"
      >
        <span className="min-w-0 flex-1">
          <span className={`block text-[17px] font-semibold ${all ? 'text-mut' : ''}`}>{ex.name}</span>
          <span className="block truncate text-[14px] text-mut tabular-nums">
            {!ex.sets.length
              ? 'Подходов пока нет'
              : ex.sets.every((x) => x.weight === null && x.reps === null)
                ? 'Впишите вес и повторы'
                : ex.sets.map(setLabel).join(' · ')}
          </span>
        </span>
        {session &&
          (all ? (
            <span className="grid size-7 place-items-center rounded-full bg-accent" aria-label="Все подходы сделаны">
              <IconCheck className="size-4 text-white" />
            </span>
          ) : (
            <span className="text-[15px] font-semibold text-mut tabular-nums">
              {done}/{ex.sets.length}
            </span>
          ))}
        <IconChevron className={`size-5 shrink-0 text-mut transition-transform ${open ? 'rotate-90' : ''}`} />
      </button>

      {open && (
        <div className="px-3 pb-3">
          {ex.sets.length > 0 && (
            <div className={`grid ${cols} items-center gap-x-2 px-1 pb-1 text-[13px] text-mut`}>
              {session && <span />}
              <span>№</span>
              <span className="text-center">Вес, кг</span>
              <span className="text-center">Повторы</span>
              <span />
            </div>
          )}
          <div className="flex flex-col gap-1.5">
            {ex.sets.map((s, i) => (
              <div
                key={s.id}
                className={`grid ${cols} items-center gap-x-2 rounded-xl px-1 py-0.5 ${s.done ? 'bg-accent/10' : ''}`}
              >
                {session && (
                  <button
                    onClick={() => h.onSetChange(ex.id, s.id, { done: !s.done })}
                    aria-pressed={!!s.done}
                    aria-label={`Подход ${i + 1}: ${s.done ? 'сделан, нажмите, чтобы снять' : 'отметить сделанным'}`}
                    className="grid size-11 place-items-center"
                  >
                    <span
                      className={`grid size-7 place-items-center rounded-full border-2 transition-colors ${
                        s.done ? 'anim-pop border-accent bg-accent' : 'border-mut/60'
                      }`}
                    >
                      <IconCheck className={`size-4 text-white ${s.done ? '' : 'opacity-0'}`} />
                    </span>
                  </button>
                )}
                <span className="text-center text-[15px] font-semibold text-mut tabular-nums">{i + 1}</span>
                <NumInput
                  label={`Подход ${i + 1}, вес в кг`}
                  value={s.weight}
                  decimal
                  placeholder="—"
                  onChange={(v) => h.onSetChange(ex.id, s.id, { weight: v })}
                />
                <NumInput
                  label={`Подход ${i + 1}, повторы`}
                  value={s.reps}
                  placeholder="0"
                  onChange={(v) => h.onSetChange(ex.id, s.id, { reps: v === null ? null : Math.round(v) })}
                />
                <button
                  onClick={() => h.onRemoveSet(ex.id, s.id)}
                  aria-label={`Удалить подход ${i + 1}`}
                  className="grid size-10 place-items-center rounded-full text-[22px] leading-none text-mut active:bg-line/60"
                >
                  ×
                </button>
              </div>
            ))}
          </div>
          <div className="mt-3 grid grid-cols-2 gap-2">
            <SmallButton onClick={() => h.onAddSet(ex.id)}>+ Подход</SmallButton>
            <SmallButton onClick={() => h.onChart(ex)}>График</SmallButton>
            {h.onRename && <SmallButton onClick={() => h.onRename!(ex)}>Переименовать</SmallButton>}
            <SmallButton danger onClick={() => h.onRemove(ex)}>
              {session ? 'Убрать' : 'Удалить'}
            </SmallButton>
          </div>
        </div>
      )}
    </li>
  )
}

/** Поле числа: свой текст, пока печатаешь; в базу уходит число */
function NumInput({
  label,
  value,
  decimal,
  placeholder,
  onChange,
}: {
  label: string
  value: number | null
  decimal?: boolean
  placeholder: string
  onChange: (v: number | null) => void
}) {
  const [text, setText] = useState(numText(value))
  return (
    <input
      aria-label={label}
      value={text}
      onChange={(e) => {
        const t = e.target.value.replace(decimal ? /[^0-9.,]/g : /[^0-9]/g, '')
        setText(t)
        onChange(parseNum(t))
      }}
      onFocus={(e) => e.target.select()}
      inputMode={decimal ? 'decimal' : 'numeric'}
      placeholder={placeholder}
      className="h-11 w-full rounded-xl border border-line bg-bg text-center text-[17px] font-semibold tabular-nums outline-none focus:border-accent"
    />
  )
}

function SmallButton({ children, onClick, danger }: { children: ReactNode; onClick: () => void; danger?: boolean }) {
  return (
    <button
      onClick={onClick}
      className={`min-h-10 rounded-xl border border-line px-2.5 text-[14px] font-semibold active:scale-[0.98] ${
        danger ? 'text-danger' : 'text-ink'
      }`}
    >
      {children}
    </button>
  )
}

export interface NameAction {
  label: string
  kind?: 'primary' | 'secondary' | 'danger'
  onSubmit: (name: string) => void | Promise<void>
}

export interface SheetAction {
  label: string
  kind?: 'primary' | 'secondary' | 'danger'
  onClick: () => void | Promise<void>
}

/** Панель с полем названия и кнопками-действиями */
export function NameSheet({
  open,
  title,
  initial = '',
  placeholder,
  hint,
  actions,
  onClose,
}: {
  open: boolean
  title: string
  initial?: string
  placeholder: string
  hint?: string
  actions: NameAction[]
  onClose: () => void
}) {
  return (
    <Sheet open={open} onClose={onClose} title={title}>
      {open && <NameBody initial={initial} placeholder={placeholder} hint={hint} actions={actions} onClose={onClose} />}
    </Sheet>
  )
}

function NameBody({
  initial,
  placeholder,
  hint,
  actions,
  onClose,
}: {
  initial: string
  placeholder: string
  hint?: string
  actions: NameAction[]
  onClose: () => void
}) {
  const [name, setName] = useState(initial)
  const [error, setError] = useState('')
  const input = useRef<HTMLInputElement>(null)
  useEffect(() => {
    input.current?.focus()
    releaseKeyboard()
  }, [])

  const run = async (fn: (name: string) => void | Promise<void>) => {
    const n = name.trim()
    if (!n) return setError('Введите название')
    await fn(n)
    onClose()
  }
  const submit = (e: FormEvent) => {
    e.preventDefault()
    if (actions.length === 1) void run(actions[0].onSubmit)
    else input.current?.blur()
  }

  return (
    <form onSubmit={submit} className="flex flex-col gap-4 pt-2">
      <input
        ref={input}
        value={name}
        onChange={(e) => {
          setName(e.target.value)
          setError('')
        }}
        maxLength={60}
        placeholder={placeholder}
        enterKeyHint="done"
        aria-label="Название"
        className="h-14 w-full rounded-2xl border border-line bg-card px-4 text-[17px] outline-none focus:border-accent"
      />
      {hint && <p className="-mt-1 text-[14px] leading-snug text-mut">{hint}</p>}
      {error && (
        <p role="alert" className="-mt-1 font-medium text-danger">
          {error}
        </p>
      )}
      {actions.map((a) => (
        <Button key={a.label} kind={a.kind ?? 'primary'} onClick={() => run(a.onSubmit)}>
          {a.label}
        </Button>
      ))}
    </form>
  )
}

/** Панель-вопрос с несколькими вариантами */
export function ActionSheet({
  open,
  title,
  text,
  actions,
  onClose,
}: {
  open: boolean
  title: string
  text?: ReactNode
  actions: SheetAction[]
  onClose: () => void
}) {
  return (
    <Sheet open={open} onClose={onClose} title={title}>
      <div className="flex flex-col gap-2.5 pt-2">
        {text && <p className="mb-1 leading-relaxed">{text}</p>}
        {actions.map((a) => (
          <Button
            key={a.label}
            kind={a.kind ?? 'secondary'}
            onClick={async () => {
              await a.onClick()
              onClose()
            }}
          >
            {a.label}
          </Button>
        ))}
      </div>
    </Sheet>
  )
}
