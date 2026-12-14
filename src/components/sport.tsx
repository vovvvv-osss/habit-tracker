import { useEffect, useRef, useState, type FormEvent, type ReactNode } from 'react'
import { releaseKeyboard } from '../lib/keyboard'
import {
  exerciseTitle,
  numText,
  parseNum,
  partValues,
  parts,
  setsLabel,
  SUPERSET_MAX,
  type Exercise,
  type SessionExercise,
  type Values,
} from '../lib/sport'
import { IconCheck, IconChevron } from './Icons'
import { Button, Sheet } from './ui'

export interface ExerciseHandlers {
  onToggleDone: (exId: string, setId: string, done: boolean) => void
  /** k — номер упражнения в суперсете: 0 — основное, 1.. — партнёры */
  onValueChange: (exId: string, setId: string, k: number, patch: Partial<Values>) => void
  onAddSet: (exId: string) => void
  onRemoveSet: (exId: string, setId: string) => void
  onRemove: (ex: Exercise | SessionExercise) => void
  onRename?: (ex: Exercise) => void
  onChart: (ex: Exercise) => void
  onAddPartner: (ex: Exercise) => void
  onRemovePartner: (ex: Exercise) => void
}

/** Упражнение (или суперсет): по нажатию раскрываются подходы — вес и повторы каждого упражнения */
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
  const list = parts(ex)
  const superset = list.length > 1
  const done = ex.sets.filter((s) => s.done).length
  const all = session && ex.sets.length > 0 && done === ex.sets.length
  const empty = ex.sets.every((s) =>
    list.every((_, k) => partValues(s, k).weight === null && partValues(s, k).reps === null),
  )

  const actions: { label: string; danger?: boolean; onClick: () => void }[] = [
    { label: '+ Подход', onClick: () => h.onAddSet(ex.id) },
    { label: 'График', onClick: () => h.onChart(ex) },
  ]
  if (list.length < SUPERSET_MAX) actions.push({ label: '+ Суперсет', onClick: () => h.onAddPartner(ex) })
  if (h.onRename) actions.push({ label: 'Переименовать', onClick: () => h.onRename!(ex) })
  if (superset) actions.push({ label: 'Убрать из суперсета', onClick: () => h.onRemovePartner(ex) })
  actions.push({ label: session ? 'Убрать' : 'Удалить', danger: true, onClick: () => h.onRemove(ex) })

  return (
    <li className="rounded-2xl bg-card">
      <button
        onClick={() => setOpen((o) => !o)}
        aria-expanded={open}
        className="flex min-h-16 w-full items-center gap-3 px-4 py-3 text-left"
      >
        <span className="min-w-0 flex-1">
          {superset && <span className="block text-[13px] font-semibold text-accent">Суперсет</span>}
          <span className={`block text-[17px] leading-snug font-semibold ${all ? 'text-mut' : ''}`}>
            {exerciseTitle(ex)}
          </span>
          <span className="block truncate text-[14px] text-mut tabular-nums">
            {!ex.sets.length ? 'Подходов пока нет' : empty ? 'Впишите вес и повторы' : setsLabel(ex)}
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
            <div className="flex items-center gap-2 px-1 pb-1 text-[13px] text-mut">
              {session && <span className="w-11 shrink-0" />}
              <span className="w-[22px] shrink-0 text-center">№</span>
              <span className="grid flex-1 grid-cols-2 gap-2 text-center">
                <span>Вес, кг</span>
                <span>Повторы</span>
              </span>
              <span className="w-10 shrink-0" />
            </div>
          )}
          <div className="flex flex-col gap-1.5">
            {ex.sets.map((s, i) => (
              <div
                key={s.id}
                className={`flex items-center gap-2 rounded-xl px-1 ${superset ? 'border border-line py-1.5' : 'py-0.5'} ${
                  s.done ? 'border-transparent bg-accent/10' : ''
                }`}
              >
                {session && (
                  <button
                    onClick={() => h.onToggleDone(ex.id, s.id, !s.done)}
                    aria-pressed={!!s.done}
                    aria-label={`Подход ${i + 1}: ${s.done ? 'сделан, нажмите, чтобы снять' : 'отметить сделанным'}`}
                    className="grid size-11 shrink-0 place-items-center"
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
                <span className="w-[22px] shrink-0 text-center text-[15px] font-semibold text-mut tabular-nums">
                  {i + 1}
                </span>
                <div className="flex min-w-0 flex-1 flex-col gap-1">
                  {list.map((p, k) => {
                    const v = partValues(s, k)
                    return (
                      <div key={p.id}>
                        {superset && <p className="truncate px-1 text-[13px] text-mut">{p.name}</p>}
                        <div className="grid grid-cols-2 gap-2">
                          <NumInput
                            label={`Подход ${i + 1}, ${p.name}, вес в кг`}
                            value={v.weight}
                            decimal
                            placeholder="—"
                            onChange={(x) => h.onValueChange(ex.id, s.id, k, { weight: x })}
                          />
                          <NumInput
                            label={`Подход ${i + 1}, ${p.name}, повторы`}
                            value={v.reps}
                            placeholder="0"
                            onChange={(x) =>
                              h.onValueChange(ex.id, s.id, k, { reps: x === null ? null : Math.round(x) })
                            }
                          />
                        </div>
                      </div>
                    )
                  })}
                </div>
                <button
                  onClick={() => h.onRemoveSet(ex.id, s.id)}
                  aria-label={`Удалить подход ${i + 1}`}
                  className="grid size-10 shrink-0 place-items-center rounded-full text-[22px] leading-none text-mut active:bg-line/60"
                >
                  ×
                </button>
              </div>
            ))}
          </div>
          <div className="mt-3 grid grid-cols-2 gap-2">
            {actions.map((a) => (
              <SmallButton key={a.label} danger={a.danger} onClick={a.onClick}>
                {a.label}
              </SmallButton>
            ))}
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
