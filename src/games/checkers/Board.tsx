import { useEffect, useLayoutEffect, useRef, useState, type FocusEvent, type MouseEvent } from 'react'
import { useSound, type Cue } from '../../lib/sound'
import type { Seat } from '../../lobby/rooms'
import { preload3D, useScene3D } from '../../match/board3d/useScene3D'
import type { Landing } from './board3d/scene'
import { N, count, isKing, legalSteps, ownerOf, type Live } from './engine'

const load = () => import('./board3d/scene')
export const preloadStreet = () => preload3D(load)
const KNOCK: Record<Landing, Cue> = { move: 'woodMove', take: 'woodTake', crown: 'join' }
/** how many pieces each side starts with */
const EACH = 12

interface Props {
  live: Live
  mySeat: Seat
  myTurn: boolean
  /** draw the board from seat 1's side, so your own pieces are always at the bottom (online) */
  flipped: boolean
  onStep: (from: number, to: number) => void
}

/**
 * Tap one of your pieces, then where it goes. Pieces that can move are outlined on your turn (and
 * when a capture is forced, only the ones that can capture are). Mid-way through a multi-jump the
 * jumping piece stays selected.
 *
 * What you see is the 3D board (board3d). The flat one stays underneath, unseen: it holds the buttons for
 * keyboards and screen readers, and shows itself while the 3D loads or on a phone that can't draw it.
 */
export function CheckersBoard({ live, mySeat, myTurn, flipped, onStep }: Props) {
  const [picked, setPicked] = useState<number | null>(null)
  const steps = myTurn ? legalSteps(live) : []
  const movable = new Set(steps.map((s) => s.from))
  // a multi-jump keeps its piece; a single movable piece is picked for you
  const selected = live.chain ?? (picked !== null && movable.has(picked) ? picked : movable.size === 1 ? [...movable][0] : null)
  const targets = new Map(steps.filter((s) => s.from === selected).map((s) => [s.to, s]))
  const forced = steps.some((s) => s.captured !== undefined)

  // board index ↔ display position
  const idxAt = (d: number) => (flipped ? N * N - 1 - d : d)
  const rc = (i: number) => {
    const d = flipped ? N * N - 1 - i : i
    return [Math.floor(d / N), d % N]
  }

  const tap = (i: number) => {
    if (!myTurn) return
    const step = targets.get(i)
    if (step && selected !== null) {
      onStep(selected, i)
      setPicked(null)
    } else if (live.chain === undefined) setPicked(movable.has(i) ? i : null)
  }

  /* ── the 3D board ── */
  const { play: sound } = useSound()
  const knock = useRef((how: Landing) => sound(KNOCK[how]))
  knock.current = (how) => sound(KNOCK[how])
  const { scene, host, waiting } = useScene3D((el, onFail) => load().then((m) => m.createCheckersScene(el, onFail, (how) => knock.current(how))))
  const [over, setOver] = useState<number | null>(null)
  const [focus, setFocus] = useState<number | null>(null)
  const useful = (i: number | null) => i !== null && (targets.has(i) || (live.chain === undefined && movable.has(i)))

  const last = live.last
  const winner = live.result?.winner ?? null
  useLayoutEffect(() => {
    const taken = ([1, 0] as Seat[]).map((s) => Math.max(0, EACH - count(live.board, s))) as [number, number]
    scene?.set({ board: live.board, last: live.last, flipped, taken, winner })
  }, [scene, live.board, live.last, flipped, winner])
  useLayoutEffect(() => {
    scene?.mark({ last, selected, targets: [...targets.values()].map((s) => ({ i: s.to, takes: s.captured !== undefined })), can: [...movable], must: forced, over: useful(over) ? over : null, focus })
  })
  // the flat board has no pieces to land: its moves are heard as they're made
  const heard = useRef(live.board)
  useEffect(() => {
    if (heard.current === live.board) return
    heard.current = live.board
    if (!scene && live.last) knock.current(live.last.captured === undefined ? 'move' : 'take')
  }, [scene, live.board, live.last])

  const under = (e: MouseEvent) => {
    const i = scene?.pick(e.clientX, e.clientY) ?? -1
    return i < 0 ? null : i
  }
  const press = (e: MouseEvent) => {
    // the hidden buttons (a keyboard's) look after themselves
    if (!scene || (e.target as Element).closest('button')) return
    const i = under(e)
    if (i !== null) tap(i)
  }
  const focused = (e: FocusEvent) => {
    const el = e.target as HTMLElement
    setFocus(el.dataset.sq && el.matches(':focus-visible') ? Number(el.dataset.sq) : null)
  }

  const mover = last ? ownerOf(live.board[last.to]) : null

  const flat = (
    <div className={`ck-board${myTurn ? ' ck-board--live' : ''}${live.result ? ' ck-board--over' : ''}`} role="grid" aria-label="Checkers board">
      {Array.from({ length: N * N }, (_, d) => {
        const i = idxAt(d)
        const [r, c] = rc(i)
        const dark = (r + c) % 2 === 1
        const v = live.board[i]
        const owner = ownerOf(v)
        const target = targets.get(i)
        let slide: Record<string, number> | undefined
        if (last && i === last.to) {
          const [fr, fc] = rc(last.from)
          slide = { '--dx': fc - c, '--dy': fr - r }
        }
        const cls = [
          'ck-sq',
          dark ? 'ck-sq--dark' : 'ck-sq--light',
          last && (i === last.from || i === last.to) ? 'ck-sq--last' : '',
          i === selected ? 'ck-sq--sel' : '',
          target ? 'ck-sq--target' : '',
        ]
          .filter(Boolean)
          .join(' ')
        return (
          <button
            key={i}
            type="button"
            data-sq={i}
            className={cls}
            onClick={() => tap(i)}
            disabled={!dark || !myTurn || (!movable.has(i) && !target)}
            aria-label={`${'ABCDEFGH'[i % N]}${N - Math.floor(i / N)}${owner === null ? '' : `, ${owner === 0 ? 'orange' : 'blue'}${isKing(v) ? ' king' : ''}`}${target ? ', move here' : ''}`}
          >
            {owner !== null && (
              <span
                key={slide ? `s${last!.from}-${last!.to}` : 'p'}
                className={`ck-piece ck-piece--${owner}${isKing(v) ? ' ck-piece--king' : ''}${movable.has(i) && selected === null ? ' ck-piece--can' : ''}${
                  forced && movable.has(i) ? ' ck-piece--must' : ''
                }${slide ? ' ck-piece--slide' : ''}`}
                style={slide}
              >
                {isKing(v) && <Crown />}
              </span>
            )}
            {/* what the last move captured, fading out where it stood */}
            {last?.captured === i && mover !== null && <span key={`g${last.from}-${last.to}`} className={`ck-piece ck-piece--${1 - mover} ck-ghost`} aria-hidden="true" />}
            {target && <span className={`ck-dot ck-dot--${mySeat}${target.captured !== undefined ? ' ck-dot--capture' : ''}`} aria-hidden="true" />}
          </button>
        )
      })}
    </div>
  )

  return (
    <div
      className={`ch-board${useful(over) ? ' ch-board--live' : ''}${scene ? ' ch-board--3d' : waiting ? ' ch-board--wait' : ''}`}
      onClick={press}
      onPointerMove={(e) => e.pointerType === 'mouse' && setOver(under(e))}
      onPointerLeave={() => setOver(null)}
      onFocus={focused}
      onBlur={() => setFocus(null)}
    >
      <div className="ch-grid">{flat}</div>
      <div ref={host} className="ch3d" />
    </div>
  )
}

function Crown() {
  return (
    <svg className="ck-crown" viewBox="0 0 24 24" aria-hidden="true">
      <path d="M3 18 L5 7 L9.5 12 L12 5 L14.5 12 L19 7 L21 18 Z" />
    </svg>
  )
}
