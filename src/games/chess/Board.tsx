import { useEffect, useLayoutEffect, useRef, useState, type PointerEvent } from 'react'
import { useSound } from '../../lib/sound'
import { useBoard3D } from './board3d/useBoard3D'
import { KIND_NAME, N, checkOn, kindOf, legalSteps, squareName, takenBy, type Live, type Promo } from './engine'
import { PieceArt } from './pieces'
import type { Landing } from './board3d/scene'

const KNOCK = { move: 'woodMove', take: 'woodTake', fall: 'woodFall' } as const

interface Props {
  live: Live
  myTurn: boolean
  /** draw the board from Black's side, so your own pieces are always at the bottom (online) */
  flipped: boolean
  onMove: (from: number, to: number, promo?: Promo) => void
}

const isWhite = (v: string) => v !== v.toLowerCase()
const PROMOS: Promo[] = ['q', 'n', 'r', 'b']
/** a finger wanders this far (px) before a tap becomes a drag */
const DRAG_FROM = 7

/**
 * Tap a piece to see where it can go, then tap a square; or drag it there. A king in check stands on
 * a red square, with a line from whatever is attacking it. The last move is marked and slides in.
 *
 * The board you see is the 3D one (board3d). The flat one stays underneath, unseen: it holds the buttons
 * for keyboards and screen readers, and shows itself while the 3D loads or on a phone that can't draw it.
 */
export function ChessBoard({ live, myTurn, flipped, onMove }: Props) {
  const [picked, setPicked] = useState<number | null>(null)
  const [promoting, setPromoting] = useState<{ from: number; to: number } | null>(null)
  const [drag, setDrag] = useState<{ from: number; x: number; y: number; over: number | null } | null>(null)
  /** the square the keyboard is on (the flat board's own outline is hidden under the 3D one) */
  const [focus, setFocus] = useState<number | null>(null)
  const boardRef = useRef<HTMLDivElement>(null)
  const press = useRef<{ from: number; x: number; y: number; id: number; moved: boolean } | null>(null)
  /** a drag ends in a click on the square it left: that click isn't a tap */
  const swallow = useRef(false)
  /** the move just dropped by hand is already where it should be: don't slide it in again */
  const dropped = useRef('')

  const { play: sound } = useSound()
  const { scene, host, waiting } = useBoard3D(() => !!press.current, (how: Landing) => sound(KNOCK[how]))
  // the 3D board says when a piece touches down; the flat one's moves are over at once
  const heard = useRef(live.turns)
  useEffect(() => {
    if (live.turns === heard.current) return
    heard.current = live.turns
    if (!scene && live.last) sound(live.last.took ? 'woodTake' : 'woodMove')
  }, [live.turns, live.last, scene, sound])

  // a new position: whatever was half-done on the old one is off
  useEffect(() => {
    setPicked(null)
    setPromoting(null)
    setDrag(null)
    press.current = null
    scene?.release()
  }, [live.turns, live.result, myTurn, scene])

  const steps = myTurn ? legalSteps(live) : []
  const movable = new Set(steps.map((s) => s.from))
  const selected = drag?.from ?? promoting?.from ?? (picked !== null && movable.has(picked) ? picked : null)
  const targets = new Map(steps.filter((s) => s.from === selected).map((s) => [s.to, s]))
  const check = live.result && live.result.how !== 'checkmate' ? null : checkOn(live)

  // board index ↔ display position
  const flip = (i: number) => (flipped ? N * N - 1 - i : i)
  const rc = (i: number) => [flip(i) >> 3, flip(i) % N]

  const go = (from: number, to: number) => {
    const step = steps.find((s) => s.from === from && s.to === to)
    if (!step) return false
    if (step.promo) setPromoting({ from, to })
    else onMove(from, to)
    setPicked(null)
    return true
  }

  const tap = (i: number) => {
    if (swallow.current) {
      swallow.current = false
      return
    }
    if (!myTurn || promoting) return
    if (selected !== null && targets.has(i)) go(selected, i)
    else setPicked(movable.has(i) && i !== picked ? i : null)
  }

  /** the square under a finger, or null off the board */
  const squareAt = (x: number, y: number) => {
    const el = document.elementsFromPoint(x, y).find((e): e is HTMLElement => e instanceof HTMLElement && !!e.dataset.sq && !!boardRef.current?.contains(e))
    return el ? Number(el.dataset.sq) : null
  }
  /** the square a finger means: on the 3D board, a piece's head covers part of the square behind it */
  const meant = (x: number, y: number) => {
    if (!scene) return squareAt(x, y)
    const { piece, floor, centred } = scene.pick(x, y)
    if (selected !== null) {
      if (centred && targets.has(floor)) return floor
      if (targets.has(piece) || movable.has(piece)) return piece
      if (targets.has(floor)) return floor
    }
    return movable.has(piece) || !movable.has(floor) ? (piece >= 0 ? piece : floor) : floor
  }
  const down = (e: PointerEvent) => {
    swallow.current = false
    if (!myTurn || promoting || e.button !== 0) return
    const i = meant(e.clientX, e.clientY)
    if (i === null || (!scene && !movable.has(i))) return
    press.current = { from: i, x: e.clientX, y: e.clientY, id: e.pointerId, moved: false }
  }
  const moved = (e: PointerEvent) => {
    const p = press.current
    if (!p || p.id !== e.pointerId) return
    if (!p.moved) {
      if (!movable.has(p.from)) return
      if (Math.hypot(e.clientX - p.x, e.clientY - p.y) < DRAG_FROM) return
      p.moved = true
      boardRef.current?.setPointerCapture(e.pointerId)
      scene?.grab(p.from, p.x, p.y)
    }
    const over = scene ? scene.drag(e.clientX, e.clientY) : squareAt(e.clientX, e.clientY)
    setDrag({ from: p.from, x: e.clientX - p.x, y: e.clientY - p.y, over })
  }
  const up = (e: PointerEvent, cancelled = false) => {
    const p = press.current
    press.current = null
    if (!p) return
    if (!p.moved) {
      // on the flat board the square's own click does this
      if (scene && !cancelled) tap(p.from)
      return
    }
    swallow.current = true
    // no click follows when the drag ends on another square: don't leave the next tap ignored
    setTimeout(() => (swallow.current = false), 60)
    setDrag(null)
    const to = cancelled ? null : scene ? scene.drag(e.clientX, e.clientY) : squareAt(e.clientX, e.clientY)
    if (to === null || to === p.from || !targets.has(to)) {
      scene?.release()
      return
    }
    dropped.current = `${live.turns + 1}:${p.from}-${to}`
    go(p.from, to)
  }

  const last = live.last
  const loser = live.result && live.result.winner !== -1 ? (live.result.winner === live.starter ? 'k' : 'K') : null

  // what each side has taken, in the colour it was
  const white = takenBy(live, live.starter).join('')
  const black = takenBy(live, live.starter === 0 ? 1 : 0).join('').toUpperCase()

  useLayoutEffect(() => {
    scene?.set({ board: live.board, turns: live.turns, last: live.last, flipped, taken: [white, black], fallen: loser ? live.board.indexOf(loser) : undefined })
  }, [scene, live.board, live.turns, live.last, flipped, loser, white, black])
  const marks = {
    selected,
    targets: [...targets.values()].map((s) => ({ i: s.to, takes: s.takes })),
    last: last ? ([last.from, last.to] as [number, number]) : undefined,
    check,
    over: drag && drag.over !== null && targets.has(drag.over) ? drag.over : null,
    focus,
  }
  const marksKey = JSON.stringify(marks)
  useLayoutEffect(() => {
    scene?.mark(JSON.parse(marksKey))
    // the position too: marks sit on squares, and the board may have just turned round
  }, [scene, marksKey, live.board, flipped])
  const slid = last && dropped.current !== `${live.turns}:${last.from}-${last.to}`
  /** how far a piece that just arrived came from, in squares on screen */
  const slideFor = (i: number): Record<string, number> | undefined => {
    if (!last || !slid) return undefined
    const from = i === last.to ? last.from : last.rook?.[1] === i ? last.rook[0] : undefined
    if (from === undefined) return undefined
    const [r, c] = rc(i)
    const [fr, fc] = rc(from)
    return { '--dx': fc - c, '--dy': fr - r }
  }

  return (
    <div
      ref={boardRef}
      className={`ch-board${myTurn ? ' ch-board--live' : ''}${live.result ? ' ch-board--over' : ''}${drag ? ' ch-board--dragging' : ''}${scene ? ' ch-board--3d' : waiting ? ' ch-board--wait' : ''}`}
      role="group"
      aria-label="Chess board"
      onPointerDown={down}
      onPointerMove={moved}
      onPointerUp={up}
      onPointerCancel={(e) => up(e, true)}
    >
      <div className="ch-grid">
        {Array.from({ length: N * N }, (_, d) => {
          const i = flip(d)
          const r = d >> 3
          const c = d % N
          const v = live.board[i]
          const target = targets.get(i)
          const slide = slideFor(i)
          const dragging = drag?.from === i
          const cls = [
            'ch-sq',
            (r + c) % 2 === 1 ? 'ch-sq--dark' : 'ch-sq--light',
            last && (i === last.from || i === last.to) ? 'ch-sq--last' : '',
            i === selected ? 'ch-sq--sel' : '',
            check?.king === i ? 'ch-sq--check' : '',
            drag?.over === i && target ? 'ch-sq--over' : '',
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
              onFocus={(e) => setFocus(e.currentTarget.matches(':focus-visible') ? i : null)}
              onBlur={() => setFocus(null)}
              disabled={!myTurn || (!movable.has(i) && !target)}
              aria-label={`${squareName(i)}${v === '.' ? '' : `, ${isWhite(v) ? 'white' : 'black'} ${KIND_NAME[kindOf(v)]}`}${check?.king === i ? ', in check' : ''}${target ? (target.takes ? ', take it' : ', move here') : ''}`}
              aria-pressed={i === selected || undefined}
            >
              {c === 0 && <span className="ch-coord ch-coord--rank" aria-hidden="true">{squareName(i)[1]}</span>}
              {r === N - 1 && <span className="ch-coord ch-coord--file" aria-hidden="true">{squareName(i)[0]}</span>}
              {v !== '.' && (
                <span
                  key={slide ? `s${live.turns}` : 'p'}
                  className={`ch-piece${slide ? ' ch-piece--slide' : ''}${dragging ? ' ch-piece--drag' : ''}`}
                  style={dragging ? { transform: `translate(${drag.x}px, ${drag.y}px) scale(1.25)` } : slide}
                >
                  <PieceArt kind={kindOf(v)} white={isWhite(v)} />
                </span>
              )}
              {/* what the last move took, fading out where it stood */}
              {last?.took && last.tookAt === i && (
                <span key={`g${live.turns}`} className="ch-piece ch-ghost" aria-hidden="true">
                  <PieceArt kind={kindOf(last.took)} white={isWhite(last.took)} />
                </span>
              )}
              {target && <span className={`ch-dot${target.takes ? ' ch-dot--take' : ''}`} aria-hidden="true" />}
            </button>
          )
        })}
        {check && (
          <svg key={live.turns} className="ch-lines" viewBox="0 0 8 8" aria-hidden="true">
            {check.by.map((s) => {
              const [r1, c1] = rc(s)
              const [r2, c2] = rc(check.king)
              return <line key={s} x1={c1 + 0.5} y1={r1 + 0.5} x2={c2 + 0.5} y2={r2 + 0.5} pathLength={1} />
            })}
          </svg>
        )}
      </div>

      <div ref={host} className="ch3d" />

      {promoting && (
        <div className="ch-promo" onPointerDown={(e) => e.stopPropagation()} role="dialog" aria-label="Choose what your pawn becomes">
          <p className="ch-promo__title">Your pawn becomes</p>
          <div className="ch-promo__row">
            {PROMOS.map((k, n) => (
              <button key={k} type="button" className="ch-promo__pick" autoFocus={n === 0} onClick={() => onMove(promoting.from, promoting.to, k)}>
                <PieceArt kind={k} white={live.turn === live.starter} />
                <span>{KIND_NAME[k]}</span>
              </button>
            ))}
          </div>
          <button type="button" className="link-btn ch-promo__back" onClick={() => setPromoting(null)}>
            Take it back
          </button>
        </div>
      )}
    </div>
  )
}
