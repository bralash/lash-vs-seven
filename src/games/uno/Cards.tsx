import { useEffect, useRef, type CSSProperties } from 'react'
import { COLOUR_NAMES, cardLabel, isWild, kindOf } from './engine'
import { LINES, PAPER, SAIL, paperOf, wordOf } from './faces'

/** what's printed on a card: a drawing, or a number */
function Mark({ k }: { k: number }) {
  const kind = kindOf(k)
  if (LINES[kind])
    return (
      <svg viewBox="-50 -50 100 100">
        <path d={LINES[kind]} fill="none" stroke="currentColor" strokeWidth="14" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
    )
  const word = wordOf(k)
  return <b className={word === '6' || word === '9' ? 'uno-card__under' : undefined}>{word}</b>
}

/** the pinwheel on a Wild */
const Sails = () => (
  <svg viewBox="-50 -50 100 100">
    {PAPER.map((p, i) => (
      <path key={p.flat} d={SAIL} fill={p.flat} transform={`rotate(${i * 90})`} />
    ))}
  </svg>
)

/* ── One card, face up ───────────────────────────────────────────────── */

/** `named`: the colour called with a Wild, shown as a band once it's on the pile. */
export function UnoCard({ k, size = 'md', named, className = '' }: { k: number; size?: 'sm' | 'md' | 'lg'; named?: number | null; className?: string }) {
  const wild = isWild(k)
  const called = wild && named !== undefined && named !== null ? named : null
  const paper = paperOf(k)
  const corner = kindOf(k) !== 'wild' && <Mark k={k} />
  return (
    <span
      className={`uno-card uno-card--${size}${wild ? ' uno-card--wild' : ''}${kindOf(k) === 'draw2' ? ' uno-card--wide' : ''} ${className}`}
      role="img"
      aria-label={`${cardLabel(k)}${called !== null ? ` (${COLOUR_NAMES[called]})` : ''}`}
      style={{ '--c': paper.flat, '--fold': paper.fold, '--mark': paper.mark, ...(called !== null ? { '--named': PAPER[called].flat } : {}) } as CSSProperties}
    >
      <span className="uno-card__corner" aria-hidden="true">{corner}</span>
      <span className="uno-card__face" aria-hidden="true">
        {wild && <Sails />}
        {kindOf(k) !== 'wild' && <Mark k={k} />}
      </span>
      <span className="uno-card__corner uno-card__corner--end" aria-hidden="true">{corner}</span>
      {called !== null && <span className="uno-card__named" aria-hidden="true" />}
    </span>
  )
}

/** Face down. */
export function UnoBack({ size = 'md', className = '', style }: { size?: 'sm' | 'md' | 'lg'; className?: string; style?: CSSProperties }) {
  return <span className={`uno-card uno-card--back uno-card--${size} ${className}`} style={style} aria-hidden="true" />
}

/* ── Your hand: tap to lift, tap again to play ───────────────────────── */

export function UnoHand({
  cards,
  pending,
  legal,
  enabled,
  selected,
  dealt = 0,
  landing = 0,
  onPick,
  onNo,
  no,
}: {
  cards: { key: string; c: number }[]
  /** cards on their way (still being unlocked by the other phones) */
  pending: number
  /** the cards (by key) you may play now */
  legal: string[]
  enabled: boolean
  selected: string | null
  /** ms before the first card shows when the hand is new, and when a card is drawn */
  dealt?: number
  landing?: number
  onPick: (key: string, c: number, el: Element) => void
  /** tapped one that can't go */
  onNo: (key: string, c: number) => void
  /** the one just tapped that can't go: it shakes its head */
  no: string | null
}) {
  const n = cards.length + pending
  // a big hand goes in two rows, so every card can still be read and tapped
  const back = n > 10 ? Math.ceil(n / 2) : n
  const at = (i: number) => (i < back ? { '--i': i, '--m': back, '--r': 0 } : { '--i': i - back, '--m': n - back, '--r': 1 })
  // cards that weren't here a moment ago are still flying over from the deck: they show up when they'd land
  const known = useRef(false)
  const wait = useRef(new Map<string, number>())
  let late = 0
  cards.forEach(({ key }, i) => {
    if (!wait.current.has(key)) wait.current.set(key, known.current ? landing + late++ * 80 : dealt + i * 45)
  })
  useEffect(() => {
    known.current = true
    for (const key of wait.current.keys()) if (!cards.some((x) => x.key === key)) wait.current.delete(key)
  })
  return (
    <div className={`uno-hand${n > 10 ? ' uno-hand--two' : ''}`} role="group" aria-label={`Your cards: ${n}`}>
      {cards.map(({ key, c }, i) => {
        const ok = enabled && legal.includes(key)
        return (
          <button
            key={key}
            type="button"
            className={`uno-hand__card${selected === key ? ' uno-hand__card--up' : ''}${ok ? ' uno-hand__card--ok' : enabled ? ' uno-hand__card--no' : ''}${no === key ? ' uno-hand__card--shake' : ''}`}
            style={{ ...at(i), '--wait': `${wait.current.get(key) ?? 0}ms` } as CSSProperties}
            disabled={!enabled}
            aria-disabled={!ok}
            aria-pressed={selected === key}
            onClick={(e) => (ok ? onPick(key, c, e.currentTarget) : onNo(key, c))}
          >
            <UnoCard k={c} size="lg" />
          </button>
        )
      })}
      {Array.from({ length: pending }, (_, i) => (
        <span key={`p${i}`} className="uno-hand__card uno-hand__card--coming" style={{ ...at(cards.length + i), '--wait': '330ms' } as CSSProperties}>
          <UnoBack size="lg" />
        </span>
      ))}
    </div>
  )
}

/* ── Naming the colour for a Wild ────────────────────────────────────── */

export function ColourPick({ onPick, onCancel }: { onPick: (col: number) => void; onCancel: () => void }) {
  return (
    <div className="uno-pick" role="group" aria-label="Name a colour">
      <p className="label">Name a colour</p>
      <div className="uno-pick__row">
        {COLOUR_NAMES.map((name, col) => (
          <button key={name} type="button" className="uno-pick__c" style={{ background: PAPER[col].flat, color: PAPER[col].mark }} onClick={() => onPick(col)}>
            {name}
          </button>
        ))}
      </div>
      <button type="button" className="uno-pick__cancel" onClick={onCancel}>
        Not this card
      </button>
    </div>
  )
}
