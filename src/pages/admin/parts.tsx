import { useEffect, useRef, useState, type ReactNode } from 'react'
import { PAPER } from '../../components/crew/paper'
import { PaperHead } from '../../components/crew/paper/kit'
import type { Wear } from '../../components/faces/wardrobe'
import { Close } from '../../components/Icons'
import type { OpsStyle } from '../../components/OpsFace'
import { Portal } from '../../components/Portal'
import { num } from './data'

/* The pieces every tab is built from. */

/** their own colour, pale, and never so pale it vanishes on the page */
export const backdrop = (look: OpsStyle) => `color-mix(in srgb, ${PAPER[look].shades[0]} 82%, ${PAPER[look].shades[3]})`

export function Face({ look, wear, size = 48 }: { look: OpsStyle; wear?: Wear; size?: number }) {
  return <span className="ad-face" style={{ width: size, height: size, background: backdrop(look) }}><PaperHead who={PAPER[look]} wear={wear} size={size * 0.9} /></span>
}

export function Tile({ label, value, note, tone, onClick }: { label: string; value: ReactNode; note?: ReactNode; tone: string; onClick?: () => void }) {
  const inside = <><span>{label}</span><b>{value}</b>{note && <small>{note}</small>}</>
  return onClick ? <button type="button" className={`ad-tile ad-tile--${tone}`} onClick={onClick}>{inside}</button> : <div className={`ad-tile ad-tile--${tone}`}>{inside}</div>
}

export function Sec({ title, note, side, children }: { title: string; note?: ReactNode; side?: ReactNode; children: ReactNode }) {
  return (
    <section className="ad-sec">
      <header><h2>{title}</h2>{side}</header>
      {note && <p className="ad-fine">{note}</p>}
      {children}
    </section>
  )
}

/** a few choices joined in one bar */
export function Pick<T extends string>({ label, value, all, onPick }: { label: string; value: T; all: readonly { id: T; name: string }[]; onPick: (v: T) => void }) {
  return (
    <div className="ad-pick" role="group" aria-label={label}>
      {all.map((o) => <button key={o.id} type="button" aria-pressed={o.id === value} onClick={() => onPick(o.id)}>{o.name}</button>)}
    </div>
  )
}

export interface BarRow { key: string; label: ReactNode; n: number; art?: ReactNode; note?: string }
/** One colour of bar per list, the number at the end. */
export function Bars({ rows, empty }: { rows: BarRow[]; empty?: string }) {
  const max = Math.max(1, ...rows.map((r) => r.n))
  if (!rows.length) return <p className="ad-none">{empty}</p>
  return (
    <ul className="ad-bars">
      {rows.map((r) => (
        <li key={r.key}>
          {r.art && <span className="ad-bars__art">{r.art}</span>}
          <span className="ad-bars__mid">
            <span className="ad-bars__label">{r.label}{r.note && <small>{r.note}</small>}</span>
            <span className="ad-bars__track"><i style={{ width: `${(r.n / max) * 100}%` }} /></span>
          </span>
          <b>{num(r.n)}</b>
        </li>
      ))}
    </ul>
  )
}

const shortDay = (t: number) => new Date(t).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' })
const longDay = (t: number) => new Date(t).toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long' })

/** A column a day. Point at one, tap it or tab to it to read it; the line above says which day it is. */
export function Days({ days, what }: { days: { at: number; n: number }[]; what: (n: number) => string }) {
  const [on, setOn] = useState<number | null>(null)
  const max = Math.max(1, ...days.map((d) => d.n))
  const total = days.reduce((s, d) => s + d.n, 0)
  const at = on === null ? null : days[on]
  const today = days.length - 1
  return (
    <div className="ad-days" onPointerLeave={() => setOn(null)}>
      <p className="ad-days__say">{at ? <><b>{what(at.n)}</b> {on === today ? 'today' : longDay(at.at)}</> : <><b>{what(total)}</b> in the last {days.length} days</>}</p>
      <div className="ad-days__plot">
        {days.map((d, i) => (
          <button key={d.at} type="button" data-on={on === i || undefined} aria-label={`${longDay(d.at)}: ${what(d.n)}`} onPointerEnter={() => setOn(i)} onFocus={() => setOn(i)} onBlur={() => setOn(null)} onClick={() => setOn(i)}>
            {(i === today || (d.n === max && days.findIndex((x) => x.n === max) === i)) && d.n > 0 && <span>{num(d.n)}</span>}
            <i style={{ height: `${(d.n / max) * 100}%` }} />
          </button>
        ))}
      </div>
      <p className="ad-days__ends" aria-hidden="true"><span>{shortDay(days[0].at)}</span><span>Today</span></p>
    </div>
  )
}

/** Slides up from the bottom on a phone, sits in the middle on anything bigger. */
export function Sheet({ title, onClose, children, stuck }: { title: string; onClose: () => void; children: ReactNode; /** busy: don't let it close */ stuck?: boolean }) {
  const box = useRef<HTMLDivElement>(null)
  const live = useRef({ onClose, stuck })
  live.current = { onClose, stuck }
  useEffect(() => {
    const opener = document.activeElement as HTMLElement | null
    box.current?.focus()
    const key = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !live.current.stuck) live.current.onClose()
      if (e.key !== 'Tab' || !box.current) return
      const all = [...box.current.querySelectorAll<HTMLElement>('button:not(:disabled), a[href], input, select, textarea, summary')].filter((x) => x.offsetParent)
      const [first, last] = [all[0], all[all.length - 1]]
      if (e.shiftKey && (document.activeElement === first || document.activeElement === box.current)) { e.preventDefault(); last?.focus() }
      else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first?.focus() }
    }
    document.addEventListener('keydown', key)
    return () => {
      document.removeEventListener('keydown', key)
      opener?.focus()
    }
  }, [])
  return (
    <Portal lockScroll>
      <div className="home ad-back" role="presentation" onMouseDown={(e) => e.target === e.currentTarget && !stuck && onClose()}>
        <div ref={box} className="ad-sheet" role="dialog" aria-modal="true" aria-label={title} tabIndex={-1}>
          <button type="button" className="icon-btn ad-sheet__x" aria-label="Close" disabled={stuck} onClick={onClose}><Close /></button>
          {children}
        </div>
      </div>
    </Portal>
  )
}
