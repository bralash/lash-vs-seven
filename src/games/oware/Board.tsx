import { useEffect, useRef, useState } from 'react'
import type { Seat } from '../../lobby/rooms'
import { legalMoves, sideOf, sowPath, type Live } from './engine'

/** Pause between seeds, long enough to see each one land: big pits sow a little faster so a lap doesn't drag. */
const seedMs = (count: number) => Math.max(95, 215 - count * 8)
const TAKE_MS = 650

/** How long the last move takes to play out on screen (results wait for it). */
export function sowMs(live: Live) {
  const l = live.last
  if (!l) return 0
  const n = l.before[l.pit]
  return (n + 1) * seedMs(n) + ((l.took ?? []).length ? TAKE_MS + 300 : 0)
}

export interface Sowing {
  /** what each pit shows right now (mid-animation, or the real position) */
  pits: number[]
  /** what each seat has in its calabash right now: seeds only count once they're on their way there */
  stores: [number, number]
  from: number | null
  /** the pit that just received a seed */
  lit: number | null
  /** pits being captured */
  taking: number[]
  /** the move being shown, or the last one shown */
  last: Live['last']
  busy: boolean
}

/** The calabashes before or after a position's last move (what each side keeps at the end stays in its pits). */
function storesOf(l: Live, after: boolean): [number, number] {
  const out: [number, number] = [...l.captured]
  if (l.result && l.result.reason !== 'score') for (const s of [0, 1] as Seat[]) out[s] -= sideOf(s).reduce((n, i) => n + l.pits[i], 0)
  if (!after && l.last) {
    const { pit, seat, before, took = [] } = l.last
    const path = sowPath(pit, before[pit])
    out[seat] -= took.reduce((n, i) => n + before[i] + path.filter((x) => x === i).length, 0)
  }
  return out
}
const still = (l: Live): Sowing => ({ pits: l.pits, stores: storesOf(l, true), from: null, lit: null, taking: [], last: l.last, busy: false })

/** A breath before a move that was already waiting; longer after a capture, for its seeds to land. */
const NEXT_MS = 300
const NEXT_AFTER_TAKE_MS = 750
/** further behind than this (a phone that was asleep), and only the newest move is shown */
const BEHIND = 3

/**
 * Replays each new move seed by seed — the database already holds the result, this just shows
 * how it got there. A move that arrives while another is still being shown waits for it: Ops answers
 * faster than a capture plays. A refresh mid-game shows the position as it is, without replaying.
 */
export function useSowing(live: Live, onSeed?: () => void, onTake?: () => void): Sowing {
  const [view, setView] = useState<Sowing>(() => still(live))
  const seen = useRef(live.moves)
  const waiting = useRef<Live[]>([])
  const playing = useRef(false)
  const timers = useRef<number[]>([])
  const cbs = useRef({ onSeed, onTake })
  cbs.current = { onSeed, onTake }

  const stop = () => {
    timers.current.forEach(clearTimeout)
    timers.current = []
    waiting.current = []
    playing.current = false
  }
  useEffect(() => stop, [])

  const show = (now: Live) => {
    const l = now.last!
    playing.current = true
    timers.current = []
    const at = (ms: number, f: () => void) => timers.current.push(window.setTimeout(f, ms))
    const count = l.before[l.pit]
    const path = sowPath(l.pit, count)
    const step = seedMs(count)
    const pits = [...l.before]
    pits[l.pit] = 0
    setView({ pits: [...pits], stores: storesOf(now, false), from: l.pit, lit: null, taking: [], last: l, busy: true })
    path.forEach((slot, i) =>
      at((i + 1) * step, () => {
        pits[slot]++
        setView((v) => ({ ...v, pits: [...pits], lit: slot }))
        cbs.current.onSeed?.()
      }),
    )
    const sown = (path.length + 1) * step
    const took = l.took ?? []
    if (took.length)
      at(sown, () => {
        setView((v) => ({ ...v, lit: null, taking: took }))
        cbs.current.onTake?.()
      })
    const end = sown + (took.length ? TAKE_MS : 0)
    at(end, () => {
      if (!waiting.current.length) {
        playing.current = false
        setView(still(now))
        return
      }
      // still busy: another move is waiting its turn
      setView({ ...still(now), busy: true })
      at(took.length ? NEXT_AFTER_TAKE_MS : NEXT_MS, () => {
        const line = waiting.current
        const next = line.length > BEHIND ? line[line.length - 1] : line[0]
        waiting.current = line.length > BEHIND ? [] : line.slice(1)
        show(next)
      })
    })
  }

  useEffect(() => {
    const same = live.moves === seen.current
    const fresh = live.moves < seen.current
    seen.current = live.moves
    if (!live.last || fresh) {
      // a new match, or one move of How to play after another: just the position
      stop()
      if (!live.last) setView(still(live))
      else show(live)
      return
    }
    if (same) return
    if (playing.current) waiting.current.push(live)
    else show(live)
    // everything about the position changes together with live.moves
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [live.moves])

  // a move that's just arrived is already being sown: nothing may show its outcome before the first seed drops
  return live.last && live.moves !== seen.current ? { ...view, busy: true } : view
}

interface Props {
  live: Live
  view: Sowing
  /** whose row is drawn along the bottom (online: yours; pass & play: seat 0) */
  bottom: Seat
  /** the seat allowed to sow now, or null */
  active: Seat | null
  onSow: (pit: number) => void
  /** a pit to point at (How to play's walk-through) */
  hint?: number | null
}

/**
 * Two rows of six pits. Sowing runs counter-clockwise: along the bottom row left to right, then
 * back along the top row right to left. Pits show their seeds (or a number once there are lots).
 */
export function OwareBoard({ live, view, bottom, active, onSow, hint }: Props) {
  const top = (1 - bottom) as Seat
  const legal = new Set(active !== null && !view.busy ? legalMoves(live.pits, active) : [])
  const rows: [Seat, number[]][] = [
    [top, [...sideOf(top)].reverse()],
    [bottom, sideOf(bottom)],
  ]
  const taking = new Set(view.taking)

  return (
    <div className={`ow-board${legal.size ? ' ow-board--live' : ''}`} role="grid" aria-label="Oware board">
      {rows.map(([seat, pits]) => (
        <div key={seat} className={`ow-row ow-row--${seat}`} role="row">
          {pits.map((i) => {
            const n = view.pits[i]
            const can = legal.has(i)
            return (
              <button
                key={i}
                type="button"
                role="gridcell"
                data-pit={i}
                className={[
                  'ow-pit',
                  can && 'ow-pit--legal',
                  hint === i && 'ow-pit--hint',
                  view.from === i && 'ow-pit--from',
                  view.lit === i && 'ow-pit--lit',
                  taking.has(i) && `ow-pit--take ow-pit--take-${view.last?.seat ?? 0}`,
                  !view.busy && view.last?.pit === i && 'ow-pit--last',
                ]
                  .filter(Boolean)
                  .join(' ')}
                onClick={() => can && onSow(i)}
                disabled={!can}
                aria-label={`${n} seed${n === 1 ? '' : 's'}${can ? ', sow from here' : ''}`}
              >
                <Seeds n={n} />
                <span className="ow-pit__n">{n}</span>
              </button>
            )
          })}
        </div>
      ))}
    </div>
  )
}

/** Up to 12 seeds drawn loose in the pit; past that, just the number. */
function Seeds({ n }: { n: number }) {
  if (n === 0) return null
  if (n > 12) return <span className="ow-pit__big">{n}</span>
  return (
    <span className={`ow-seeds ow-seeds--${n > 6 ? 'lots' : n > 2 ? 'some' : 'few'}`} aria-hidden="true">
      {Array.from({ length: n }, (_, k) => (
        <i key={k} />
      ))}
    </span>
  )
}
