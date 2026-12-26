import { useId, useState, type CSSProperties, type ReactNode } from 'react'
import type { Level } from '../match/cards'
import type { Art } from './art'

/*
 * A card you can win, front and back. Every kind is cut to its own shape, so you can tell a moment from
 * a place before reading a word, and its edge says how far you've taken it: plain paper, kente, then gold.
 */

export type { Level }
export type Kind = 'moment' | 'place' | 'thing' | 'ghana' | 'crew' | 'rival'

/** small bites all round, like a stamp */
const stamp = () => {
  const r = 6, step = 20
  const run = (n: number, dx: number, dy: number) => Array.from({ length: n }, () => `l${(dx * (step - 2 * r)) / 2} ${(dy * (step - 2 * r)) / 2}a${r} ${r} 0 0 0 ${dx * 2 * r} ${dy * 2 * r}l${(dx * (step - 2 * r)) / 2} ${(dy * (step - 2 * r)) / 2}`).join('')
  return `M0 0${run(15, 1, 0)}${run(21, 0, 1)}${run(15, -1, 0)}${run(21, 0, -1)}Z`
}
const SHAPE: Record<Kind, string> = {
  moment: 'M26 0H274A26 26 0 0 1 300 26V306A13 13 0 0 0 300 332V394A26 26 0 0 1 274 420H26A26 26 0 0 1 0 394V332A13 13 0 0 0 0 306V26A26 26 0 0 1 26 0Z',
  place: 'M0 140C0 40 64 0 150 0S300 40 300 140V396A24 24 0 0 1 276 420H24A24 24 0 0 1 0 396Z',
  thing: 'M78 0H222Q232 0 240 7L291 52Q300 60 300 72V396A24 24 0 0 1 276 420H24A24 24 0 0 1 0 396V72Q0 60 9 52L60 7Q68 0 78 0Z M150 16A11 11 0 0 0 150 38A11 11 0 0 0 150 16Z',
  ghana: stamp(),
  crew: 'M52 0H248A52 52 0 0 1 300 52V368A52 52 0 0 1 248 420H52A52 52 0 0 1 0 368V52A52 52 0 0 1 52 0Z',
  rival: 'M26 0H126L150 22L174 0H274A26 26 0 0 1 300 26V394A26 26 0 0 1 274 420H174L150 408L126 420H26A26 26 0 0 1 0 394V26A26 26 0 0 1 26 0Z',
}

export interface WinCardProps {
  kind: Kind
  name: string
  /** under the name: the game or what it is */
  from: string
  /** the label's paper and its ink */
  label: [paper: string, ink: string]
  art: Art
  /** characters stand in front of the picture */
  people?: ReactNode
  /** what a card not found yet tells you */
  hint: string[]
  /** the back: what happened, in short lines, then when */
  story: string[]
  when: string
  /** what takes it to kente and gold */
  count: [once: string, more: string]
  /** how many of those make it kente, then gold */
  steps: [kente: number, gold: number]
  level: Level
  /** how many times so far, and how many it takes to find it */
  n: number
  need: number
  /** what tapping it does; without it, it turns over */
  onOpen?: () => void
}

export function WinCard({ kind, name, from, label: [paper, ink], art, people, hint, story, when, count, steps, level, n, need, onOpen }: WinCardProps) {
  const [over, setOver] = useState(false)
  const id = useId()
  const found = level !== 'none'
  /** long names in the story: smaller letters, so the line still fits */
  const wide = Math.max(...story.map((s) => s.length))
  /** the rival card has a notch under its name */
  const up = kind === 'rival' ? 7 : 0
  /** a card not found yet still says which game it hides in */
  const game = kind === 'moment' || kind === 'place' || kind === 'thing'
  const edge = level === 'kente' ? `url(#${id}k)` : level === 'gold' ? `url(#${id}g)` : '#fffdf6'
  const frame = (
    <>
      {/* a stamp keeps a straight picture inside its bitten edge */}
      {kind === 'ghana' ? <path d={`${SHAPE.ghana}M18 18V402H282V18Z`} fill={edge} fillRule="evenodd" /> : <path d={SHAPE[kind]} fill="none" stroke={edge} strokeWidth="26" />}
      {level === 'gold' && <rect className="wc-glint" x="-140" y="-40" width="70" height="500" fill="#fff" opacity=".55" />}
    </>
  )
  return (
    <button type="button" className={`wc wc--${kind} wc--${level}${over ? ' wc--over' : ''}`} disabled={!found} onClick={onOpen ?? (() => setOver(!over))} aria-label={found ? (onOpen ? `${name}. Open it` : over ? `${story.join(' ')} ${when}. Turn it back` : `${name}. Turn it over`) : `Not found yet. ${hint.join(' ')}`} style={{ '--paper': paper, '--ink': ink } as CSSProperties}>
      <span className="wc__in">
        <span className="wc__face">
          <svg viewBox="0 0 300 420" aria-hidden="true">
            <defs>
              <clipPath id={`${id}c`}><path d={SHAPE[kind]} clipRule="evenodd" /></clipPath>
              {/* the picture stops under the edge, so none of it shows round the outside */}
              <mask id={`${id}m`} maskUnits="userSpaceOnUse" x="0" y="0" width="300" height="420"><path d={SHAPE[kind]} fill="#fff" fillRule="evenodd" stroke="#000" strokeWidth={kind === 'ghana' ? 10 : 20} /></mask>
              <pattern id={`${id}k`} width="60" height="60" patternUnits="userSpaceOnUse">
                <path d="M0 0H60V60H0Z" fill="#f2b632" /><path d="M0 0H20V20H0ZM40 0H60V20H40ZM20 20H40V40H20ZM0 40H20V60H0ZM40 40H60V60H40Z" fill="#2c7d4d" /><path d="M20 0H40V6H20ZM0 20H20V26H0ZM40 20H60V26H40ZM20 40H40V46H20Z" fill="#c2392f" /><path d="M6 6H14V14H6ZM46 6H54V14H46ZM26 26H34V34H26ZM6 46H14V54H6ZM46 46H54V54H46Z" fill="#f2b632" /><path d="M20 13H40V16H20ZM0 33H20V36H0ZM40 33H60V36H40ZM20 53H40V56H20Z" fill="#221a14" />
              </pattern>
              <pattern id={`${id}g`} width="50" height="50" patternUnits="userSpaceOnUse">
                <path d="M0 0H50V50H0Z" fill="#e9b73f" /><path d="M0 0H50L25 25Z" fill="#ffe58f" /><path d="M0 0L25 25L0 50Z" fill="#f6cf62" /><path d="M50 50H0L25 25Z" fill="#b9811f" />
              </pattern>
            </defs>
            <g clipPath={`url(#${id}c)`}>
              <g mask={`url(#${id}m)`}>
                {found ? <>{art.far}{art.near}</> : <><path d="M0 0H300V420H0Z" fill="#e9dfca" /><g className="wc-shadow">{art.shade ?? art.near}</g></>}
              {kind !== 'rival' && <path d="M0 318H300V420H0Z" fill={found ? paper : '#f6efdf'} />}
              {/* a ticket tears here */}
              {kind === 'moment' && <path d="M22 319H280" stroke={found ? ink : '#8d8068'} strokeOpacity=".35" strokeWidth="2.5" strokeDasharray="1 8" strokeLinecap="round" />}
              </g>
              {kind !== 'rival' && frame}
            </g>
          </svg>
          {people && <span className={`wc-people${found ? '' : ' wc-shadow'}`}>{people}</span>}
          <svg viewBox="0 0 300 420" aria-hidden="true">
            {kind === 'rival' && <g clipPath={`url(#${id}c)`}>{found && <path d="M0 318H300V420H0Z" fill={paper} mask={`url(#${id}m)`} />}{frame}</g>}
            {found
              ? <><text className="wc-name" x="150" y={362 - up} fontSize={name.length > 19 ? 470 / name.length : name.length > 16 ? 25 : name.length > 13 ? 28 : 31}>{name}</text><text className="wc-from" x="150" y={387 - up}>{from}</text></>
              : <>{hint.map((h, i) => <text key={h} className="wc-from" x="150" y={(game || need > 1 ? 346 : 358) - up + i * 22}>{h}</text>)}{(game || need > 1) && <text className="wc-from wc-soft" x="150" y={394 - up}>{[game && from, need > 1 && `${n} of ${need}`].filter(Boolean).join(' · ')}</text>}</>}
          </svg>
        </span>
        <span className="wc__face wc__back" aria-hidden="true">
          <svg viewBox="0 0 300 420">
            <g clipPath={`url(#${id}c)`}><g mask={`url(#${id}m)`}><path d="M0 0H300V420H0Z" fill={paper} /><path d="M0 0H300L0 420Z" fill="#fff" opacity=".1" /></g>{frame}</g>
            {story.map((s, i) => <text key={s} className="wc-story" style={{ fontSize: Math.min(25, (25 * 17.5) / wide) }} x="150" y={(kind === 'place' ? 134 : 116) + i * 32}>{s}</text>)}
            <text className="wc-from" x="150" y="264">{when}</text>
            {Array.from({ length: 5 }, (_, i) => {
              const full = i < { none: 0, paper: 1, kente: 3, gold: 5 }[level]
              return <g key={i} transform={`translate(${102 + i * 24} 306)`}><path d="M0-9L9 0L0 9L-9 0Z" fill={ink} opacity={full ? 1 : 0.2} />{full && <path d="M0-9L9 0L0 9Z" fill="#fff" opacity=".22" />}</g>
            })}
            <text className="wc-from" x="150" y="345">{n === 1 ? count[0] : count[1].replace('#', String(n))}</text>
            <text className="wc-from wc-soft" x="150" y="366">{level === 'gold' ? 'As good as it gets' : level === 'kente' ? `Gold at ${steps[1]}` : `Kente at ${steps[0]}`}</text>
          </svg>
        </span>
      </span>
    </button>
  )
}
