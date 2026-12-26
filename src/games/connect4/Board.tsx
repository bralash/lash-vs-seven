import { useEffect, useLayoutEffect, useRef, useState, type FocusEvent, type PointerEvent } from 'react'
import { useSound } from '../../lib/sound'
import type { Seat } from '../../lobby/rooms'
import { preload3D, useScene3D } from '../../match/board3d/useScene3D'
import { WinLine } from '../../match/WinLine'
import type { Noise } from './board3d/scene'
import { COLS, ROWS, dropRow, idx, type Live } from './engine'

const load = () => import('./board3d/scene')
export const preloadFrame = () => preload3D(load)

interface Props {
  live: Live
  /** which match this is: with the game's number, tells a new frame from the last one */
  match?: number
  mySeat: Seat
  myTurn: boolean
  onDrop: (col: number) => void
  /** the newest disc has come to rest (a moment after it's played) */
  onLand?: () => void
}

/**
 * Columns are the tap targets (the whole height of a column drops a disc), so it's easy to
 * play with a thumb. The newest disc falls from above the board to its row.
 *
 * What you see is the 3D frame (board3d): tap a column, or hold and slide to line your disc up and let go. The
 * flat board stays underneath, unseen: it holds the buttons for keyboards and screen readers, and shows itself
 * while the 3D loads or on a phone that can't draw it.
 */
export function C4Board({ live, match = 0, mySeat, myTurn, onDrop, onLand }: Props) {
  const boardRef = useRef<HTMLDivElement>(null)
  const [hover, setHover] = useState<number | null>(null)

  /* ── the 3D frame ── */
  const { play: sound } = useSound()
  const say = useRef({ sound, onLand })
  say.current = { sound, onLand }
  /** a finger holding a disc over the frame */
  const held = useRef<number | null>(null)
  const { scene, host, waiting } = useScene3D(
    (el, onFail) => load().then((m) => m.createFrameScene(el, onFail, () => say.current.onLand?.(), (n: Noise) => say.current.sound(n))),
    () => held.current !== null,
  )
  const { board, last, result } = live
  const key = `${match}:${live.game}`
  const four = result ? (result.line ?? []).join() : null
  useLayoutEffect(() => {
    scene?.set({ key, board, last, turn: four === null ? live.turn : null, line: four === null ? undefined : four ? four.split(',').map(Number) : [] })
  }, [scene, key, board, last, live.turn, four])
  const aimed = myTurn && hover !== null ? hover : null
  const lands = aimed === null ? -1 : dropRow(board, aimed)
  useLayoutEffect(() => scene?.aim(aimed, lands < 0 ? null : idx(lands, aimed!)), [scene, aimed, lands])

  // the flat board has nothing to wait for: a disc is heard, and counts as landed, as it's played
  const heard = useRef(`${key}:${last}`)
  useEffect(() => {
    const now = `${key}:${last}`
    if (heard.current === now) return
    heard.current = now
    if (scene || last < 0) return
    const t = setTimeout(() => (say.current.sound('disc1'), say.current.onLand?.()), 330)
    return () => clearTimeout(t)
  }, [scene, key, last])

  const under = (e: PointerEvent) => {
    const c = scene?.pick(e.clientX, e.clientY) ?? -1
    return c < 0 ? null : c
  }
  const down = (e: PointerEvent) => {
    if (!scene || !myTurn || e.button || held.current !== null) return
    const c = under(e)
    if (c === null) return
    held.current = e.pointerId
    e.currentTarget.setPointerCapture(e.pointerId)
    setHover(c)
  }
  const move = (e: PointerEvent) => {
    if (scene && (e.pointerType === 'mouse' || held.current === e.pointerId)) setHover(under(e))
  }
  const up = (e: PointerEvent) => {
    if (held.current !== e.pointerId) return
    held.current = null
    // let go away from the frame: changed your mind
    const c = under(e)
    if (c !== null && myTurn) onDrop(c)
    if (e.pointerType !== 'mouse') setHover(null)
  }
  const drop = () => {
    held.current = null
    setHover(null)
  }
  const focused = (e: FocusEvent) => {
    const el = e.target as HTMLElement
    if (scene && el.dataset.col && el.matches(':focus-visible')) setHover(Number(el.dataset.col))
  }

  const line = live.result?.line
  const state = live.result ? (live.result.winner === -1 ? ' c4-board--draw' : ' c4-board--won') : ''

  const flat = (
    <div className="c4">
      {/* desktop: a ghost disc rides above the column you're pointing at */}
      <div className="c4-rail" aria-hidden="true">
        {Array.from({ length: COLS }, (_, c) => (
          <span key={c} className="c4-rail__slot">
            {myTurn && hover === c && dropRow(live.board, c) >= 0 && <span className={`c4-disc c4-disc--${mySeat} c4-disc--ghost`} />}
          </span>
        ))}
      </div>

      <div ref={boardRef} className={`c4-board${myTurn ? ' c4-board--live' : ''}${state}`} role="grid" aria-label="Connect Four board">
        {Array.from({ length: COLS }, (_, c) => {
          const full = dropRow(live.board, c) < 0
          return (
            <button
              key={`${live.game}-${c}`}
              type="button"
              data-col={c}
              className="c4-col"
              onClick={() => onDrop(c)}
              onPointerEnter={() => !scene && setHover(c)}
              onPointerLeave={() => !scene && setHover((h) => (h === c ? null : h))}
              disabled={!myTurn || full}
              aria-label={full ? `Column ${c + 1}, full` : `Drop in column ${c + 1}`}
            >
              {Array.from({ length: ROWS }, (_, r) => {
                const i = idx(r, c)
                const v = live.board[i]
                const step = line ? line.indexOf(i) : -1
                return (
                  <span key={r} className={`c4-hole${step >= 0 ? ' c4-hole--win' : ''}`} data-i={i} style={step >= 0 ? { ['--step' as string]: step } : undefined}>
                    {v !== '.' && (
                      <span
                        className={`c4-disc c4-disc--${v}${i === live.last ? ' c4-disc--drop' : ''}`}
                        // fall distance in rows, from just above the board
                        style={i === live.last ? { ['--fall' as string]: r + 1 } : undefined}
                      />
                    )}
                  </span>
                )
              })}
            </button>
          )
        })}
        {line && live.result!.winner !== -1 && (
          <WinLine key={`${live.game}-${line.join()}`} boardRef={boardRef} line={line} cellSelector=".c4-hole" weight={0.2} outlined />
        )}
      </div>
    </div>
  )

  return (
    <div
      className={`ch-board${aimed !== null && lands >= 0 ? ' ch-board--live' : ''}${scene ? ' ch-board--3d' : waiting ? ' ch-board--wait' : ''}`}
      onPointerDown={down}
      onPointerMove={move}
      onPointerUp={up}
      onPointerCancel={drop}
      onPointerLeave={(e) => scene && e.pointerType === 'mouse' && held.current === null && setHover(null)}
      onFocus={focused}
      onBlur={() => scene && setHover(null)}
    >
      <div className="ch-grid">{flat}</div>
      <div ref={host} className="ch3d" />
    </div>
  )
}
