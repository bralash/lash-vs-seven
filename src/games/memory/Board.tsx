import { useEffect, useLayoutEffect, useRef, useState, type CSSProperties, type FocusEvent, type MouseEvent } from 'react'
import { useSound } from '../../lib/sound'
import type { Seat } from '../../lobby/rooms'
import { preload3D, useScene3D } from '../../match/board3d/useScene3D'
import { FACES, FaceArt } from './Faces'
import type { Noise } from './board3d/scene'
import { cardsFor, pairOf, type Live } from './engine'

const load = () => import('./board3d/scene')
export const preloadTailor = () => preload3D(load)
/** the flat board: a card is over, a miss has been seen, a pair is taken in, after this long */
const OVER_MS = 380
const LOOK_MS = 1280
const PAIR_MS = 700

interface Props {
  /** one deal: another name is another board */
  board: string
  live: Live
  canTap: boolean
  /** online: the card waiting for the other phone */
  lifting?: number
  name: (s: Seat) => string
  onTap: (i: number) => void
  /** how much of the log has been seen: the first `n` cards are up, or have played out */
  tell: (what: 'up' | 'settled', n: number) => void
}

/**
 * Tap a card to turn it over. What you see is the 3D table (board3d), where a found pair goes to its finder and
 * leaves its places empty. The flat board stays underneath, unseen: it holds the buttons for keyboards and screen
 * readers, and shows itself while the 3D loads or on a phone that can't draw it (there, pairs stay up in their
 * finder's colour).
 */
export function MemoryBoard({ board, live, canTap, lifting, name, onTap, tell }: Props) {
  const { play: sound } = useSound()
  const say = useRef({ sound, tell })
  say.current = { sound, tell }
  const { scene, host, waiting } = useScene3D((el, onFail) =>
    load().then((m) =>
      m.createCardScene(el, onFail, {
        up: (n) => say.current.tell('up', n),
        settled: (n) => say.current.tell('settled', n),
        noise: (n: Noise) => say.current.sound(n),
      }),
    ),
  )
  const [over, setOver] = useState<number | null>(null)
  const [focus, setFocus] = useState<number | null>(null)
  const log = live.log ?? []
  const flips = log.length
  const ready = live.phase !== 'deal'
  const winner = live.result?.winner ?? null

  useLayoutEffect(() => {
    scene?.set({ key: board, size: live.size, ready, log, lifting, winner })
    // the log only ever grows: its length says it all
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [scene, board, live.size, ready, flips, lifting, winner])
  const upSlots = new Set((live.up ?? []).map((f) => f.i))
  const closed = (i: number | null) => i !== null && live.found[i] === '.' && (live.miss || !upSlots.has(i))
  const aimed = canTap && closed(over) ? over : null
  useLayoutEffect(() => scene?.mark({ over: aimed, focus }), [scene, aimed, focus])

  // the flat board keeps its own time
  const heard = useRef(`${board}/${flips}`)
  useEffect(() => {
    if (scene || waiting) return
    const now = `${board}/${flips}`
    const isNew = heard.current !== now
    heard.current = now
    if (!flips) return
    if (!isNew) return say.current.tell('settled', flips)
    const two = flips % 2 === 0
    const pair = two && pairOf(log[flips - 1].c) === pairOf(log[flips - 2].c)
    say.current.sound('deal')
    const timers = [setTimeout(() => (say.current.tell('up', flips), pair && say.current.sound('find')), OVER_MS)]
    if (two) timers.push(setTimeout(() => say.current.tell('settled', flips), pair ? PAIR_MS : LOOK_MS))
    return () => timers.forEach(clearTimeout)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [scene, waiting, board, flips])

  const under = (e: MouseEvent) => {
    const i = scene?.pick(e.clientX, e.clientY) ?? -1
    return i < 0 ? null : i
  }
  const press = (e: MouseEvent) => {
    // the hidden buttons (a keyboard's) look after themselves
    if (!scene || (e.target as Element).closest('button')) return
    const i = under(e)
    if (i !== null) onTap(i)
  }
  const focused = (e: FocusEvent) => {
    const el = e.target as HTMLElement
    setFocus(el.dataset.card && el.matches(':focus-visible') ? Number(el.dataset.card) : null)
  }

  const shown = new Map(log.map((f) => [f.i, f.c]))
  return (
    <div
      className={`ch-board${aimed !== null ? ' ch-board--live' : ''}${scene ? ' ch-board--3d' : waiting ? ' ch-board--wait' : ''}`}
      onClick={press}
      onPointerMove={(e) => e.pointerType === 'mouse' && setOver(under(e))}
      onPointerLeave={() => setOver(null)}
      onFocus={focused}
      onBlur={() => setFocus(null)}
    >
      <div className="ch-grid">
        <div className={`mem-board mem-board--${live.size}${canTap ? ' mem-board--live' : ''}`} style={{ '--n': live.size } as CSSProperties}>
          {Array.from({ length: cardsFor(live.size) }, (_, i) => {
            const owner = live.found[i]
            const up = owner !== '.' || upSlots.has(i)
            const c = up ? shown.get(i) : undefined
            const face = c !== undefined ? FACES[pairOf(c)] : undefined
            const missed = live.miss && upSlots.has(i)
            return (
              <button
                key={i}
                type="button"
                data-card={i}
                className={`mem-card${up ? ' mem-card--up' : ''}${owner !== '.' ? ` mem-card--found mem-card--${owner}` : ''}${missed ? ' mem-card--miss' : ''}${lifting === i ? ' mem-card--lifting' : ''}`}
                onClick={() => onTap(i)}
                disabled={!canTap || !closed(i)}
                aria-label={face ? `${face.name}${owner !== '.' ? `, found by ${name(Number(owner) as Seat)}` : ''}` : `Card ${i + 1}, face down`}
              >
                <span className="mem-card__inner">
                  <span className="mem-card__back" aria-hidden="true" />
                  <span className="mem-card__face" style={face ? ({ '--bg': face.bg } as CSSProperties) : undefined}>
                    {face && <FaceArt face={face} />}
                  </span>
                </span>
              </button>
            )
          })}
        </div>
      </div>
      <div ref={host} className="ch3d" />
    </div>
  )
}
