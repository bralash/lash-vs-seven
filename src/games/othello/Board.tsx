import { useEffect, useLayoutEffect, useRef, useState, type PointerEvent } from 'react'
import { useSound } from '../../lib/sound'
import type { Seat } from '../../lobby/rooms'
import { preload3D, useScene3D } from '../../match/board3d/useScene3D'
import type { Counted, Landing } from './board3d/scene'
import { N, count, flips, legalMoves, type Live } from './engine'

const load = () => import('./board3d/scene')
export const preloadHall = () => preload3D(load)

interface Props {
  live: Live
  mySeat: Seat
  myTurn: boolean
  /** show where you can play */
  hints: boolean
  onPlay: (cell: number) => void
  /** the discs being counted, once it's over */
  onCount: Counted
}

/** the flat board can't slide its discs together: how long its last turns are given instead */
const FLAT_MS = 1100

/**
 * Tap a square to play it. Hold instead and the discs you'd turn lift at the edge: slide to another square to
 * compare, lift to play, slide off to change your mind.
 *
 * What you see is grandma's centre table (board3d). The flat board stays underneath, unseen: it holds the buttons for
 * keyboards and screen readers, and shows itself while the 3D loads or on a phone that can't draw it.
 */
export function OthelloBoard({ live, mySeat, myTurn, hints, onPlay, onCount }: Props) {
  const legal = myTurn ? legalMoves(live.board, mySeat) : []
  const moves = new Set(legal)
  const flipped = new Set(live.flipped ?? [])
  const lr = Math.floor(live.last / N)
  const lc = live.last % N
  const winner = live.result ? live.result.winner : null
  const loser = winner !== null && winner !== -1 ? String(1 - winner) : null

  const { play: sound } = useSound()
  const knock = (how: Landing) => sound(how === 'place' ? 'woodMove' : how === 'turn' ? 'woodTake' : 'seed')
  const say = useRef(knock)
  say.current = knock
  const count3d = useRef(onCount)
  count3d.current = onCount
  const pressing = useRef(false)
  const { scene, host, waiting } = useScene3D(
    (el, onFail) => load().then((m) => m.createOthelloScene(el, onFail, (how) => say.current(how), (n, all) => count3d.current(n, all))),
    () => pressing.current,
  )
  const [aim, setAim] = useState<{ cell: number; pressed: boolean } | null>(null)
  // never an aim that has since been played or isn't ours to make, or that would give away what "No hints" hides
  const aimed = hints && myTurn && aim && moves.has(aim.cell) ? aim : null

  useLayoutEffect(() => {
    scene?.set({ board: live.board, last: live.last, winner })
  }, [scene, live.board, live.last, winner])
  const [cell, pressed] = [aimed?.cell ?? null, !!aimed?.pressed]
  useLayoutEffect(() => {
    scene?.show(hints && myTurn ? legalMoves(live.board, mySeat) : [], mySeat, cell === null ? null : { cell, seat: mySeat, turns: flips(live.board, mySeat, cell), pressed })
  }, [scene, live.board, myTurn, hints, mySeat, cell, pressed])
  // the flat board's discs don't land: its moves are heard as they're made
  const heard = useRef(live.last)
  useEffect(() => {
    if (heard.current === live.last) return
    heard.current = live.last
    if (!scene && live.last >= 0) say.current('place')
  }, [scene, live.last])

  const over = winner !== null
  useEffect(() => {
    if (scene || !over) return
    const t = setTimeout(() => count3d.current([count(live.board, 0), count(live.board, 1)], true), FLAT_MS)
    return () => clearTimeout(t)
  }, [scene, over, live.board])

  /** the square you can play that a finger's on, or only just beside */
  const nearest = (e: PointerEvent): number | null => {
    const p = scene?.at(e.clientX, e.clientY)
    if (!p) return null
    let best: number | null = null
    let bestD = hints ? 0.72 : 0.5
    for (const i of legal) {
      const d = Math.max(Math.abs((i % N) + 0.5 - p.x), Math.abs(Math.floor(i / N) + 0.5 - p.y))
      if (d < bestD) [best, bestD] = [i, d]
    }
    return best
  }
  const down = (e: PointerEvent<HTMLDivElement>) => {
    if (!myTurn || !scene) return
    try {
      e.currentTarget.setPointerCapture(e.pointerId)
    } catch {
      /* the press still works without it */
    }
    pressing.current = true
    const c = nearest(e)
    setAim(c === null ? null : { cell: c, pressed: true })
  }
  const move = (e: PointerEvent<HTMLDivElement>) => {
    if (!myTurn || !scene) return
    const pressed = pressing.current
    if (!pressed && e.pointerType !== 'mouse') return
    const c = nearest(e)
    setAim((a) => (c === null ? null : a?.cell === c && a.pressed === pressed ? a : { cell: c, pressed }))
  }
  const up = (e: PointerEvent<HTMLDivElement>) => {
    if (!pressing.current) return
    pressing.current = false
    const c = nearest(e)
    setAim(null)
    if (c !== null) onPlay(c)
  }

  const flat = (
    <div className={`ot-board${myTurn ? ' ot-board--live' : ''}${live.result ? ' ot-board--over' : ''}`} role="grid" aria-label="Othello board">
      {live.board.split('').map((v, i) => {
        const r = Math.floor(i / N)
        const c = i % N
        const can = moves.has(i)
        const flip = flipped.has(i)
        // the wave: each flipped disc waits by its distance from the one just placed
        const dist = Math.max(Math.abs(r - lr), Math.abs(c - lc))
        return (
          <button
            key={i}
            type="button"
            className={`ot-cell${can ? ' ot-cell--legal' : ''}${i === live.last ? ' ot-cell--last' : ''}`}
            onClick={() => can && onPlay(i)}
            onFocus={(e) => e.currentTarget.matches(':focus-visible') && setAim({ cell: i, pressed: false })}
            onBlur={() => setAim(null)}
            disabled={!can}
            aria-label={`${'ABCDEFGH'[c]}${r + 1}${v === '.' ? (can ? ', play here' : '') : `, ${v === '0' ? 'orange' : 'blue'}`}`}
          >
            {v !== '.' && (
              <span
                // a new key restarts the flip animation whenever this disc is flipped again
                key={flip ? `f${live.last}` : i === live.last ? 'new' : 'still'}
                className={`ot-disc ot-disc--${v}${flip ? ' ot-disc--flip' : ''}${i === live.last ? ' ot-disc--new' : ''}${v === loser ? ' ot-disc--lost' : ''}`}
                style={flip ? { ['--d' as string]: dist } : undefined}
              />
            )}
            {can && hints && <span className={`ot-hint ot-hint--${mySeat}`} aria-hidden="true" />}
          </button>
        )
      })}
    </div>
  )

  return (
    <div
      className={`ch-board${aimed ? ' ch-board--live' : ''}${scene ? ' ch-board--3d' : waiting ? ' ch-board--wait' : ''}`}
      onPointerDown={down}
      onPointerMove={move}
      onPointerUp={up}
      onPointerCancel={() => {
        pressing.current = false
        setAim(null)
      }}
      onPointerLeave={(e) => e.pointerType === 'mouse' && !pressing.current && setAim(null)}
    >
      <div className="ch-grid">{flat}</div>
      <div ref={host} className="ch3d" />
    </div>
  )
}
