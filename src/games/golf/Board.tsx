import { useImperativeHandle, useLayoutEffect, useRef, type PointerEventHandler, type Ref } from 'react'
import type { Seat } from '../../lobby/rooms'
import { preload3D, useScene3D } from '../../match/board3d/useScene3D'
import { Ball, CourseArt, Flag, Moving, S, X, Y } from './Course'
import { CUP, R, type Ev, type Hole, type Pt } from './physics'
import { placeById } from './places'

const load = () => import('./board3d/scene')
export const preloadGolf = () => preload3D(load)

/** a shot being lined up */
export interface Pull {
  angle: number
  /** 0–1 */
  power: number
}
/** the camera: over the whole hole, or low behind the ball */
export type View = 'whole' | 'ball'

export interface BoardHandle {
  /** where a ball is at rest; `on`: to be seen */
  put(s: Seat, x: number, y: number, on: boolean): void
  /** where it is while it rolls */
  roll(s: Seat, x: number, y: number): void
  event(s: Seat, e: Ev): void
  /** from a pull on the screen (px) to a way along the ground */
  angleOf(dx: number, dy: number): number
}

/**
 * The hole: the 3D one (board3d), which fills the screen behind everything while this element marks its place, or the
 * flat one where that can't be drawn.
 */
export function GolfBoard({ hole, active, mine, rolling, pull, view, phase, busy, onScene, ref, ...on }: {
  hole: Hole
  /** whose ball is being played */
  active: Seat
  /** it can be played now, on this phone */
  mine: boolean
  rolling: boolean
  pull: Pull | null
  view: View
  /** the clock everything that moves runs on (seconds) */
  phase: () => number
  /** a finger is down or a ball is rolling: don't swap one board for the other */
  busy: () => boolean
  /** the 3D one has come up, or gone */
  onScene: (up: boolean) => void
  ref: Ref<BoardHandle>
  onPointerDown: PointerEventHandler
  onPointerMove: PointerEventHandler
  onPointerUp: PointerEventHandler
  onPointerCancel: PointerEventHandler
}) {
  const now = useRef({ hole, phase })
  now.current = { hole, phase }
  const { scene, host, waiting } = useScene3D((el, onFail) => load().then((m) => m.createGolfScene(el, onFail, now.current.hole, () => now.current.phase())), busy)
  const els = useRef<(SVGGElement | null)[]>([])
  const flag = useRef<SVGGElement>(null)
  const last = useRef<{ at: Pt; on: boolean }[]>([{ at: hole.tee, on: false }, { at: hole.tee, on: false }])
  const drawn = !scene && !waiting

  const flat = (s: Seat) => {
    const { at: [x, y], on: shown } = last.current[s]
    const el = els.current[s]
    el?.setAttribute('transform', `translate(${X(x)} ${Y(y)})`)
    if (el) el.style.display = shown ? '' : 'none'
    const near = last.current.some((b) => b.on && Math.hypot(b.at[0] - hole.cup[0], b.at[1] - hole.cup[1]) < CUP + 0.12)
    flag.current?.setAttribute('opacity', near ? '0.3' : '1')
  }
  useImperativeHandle(ref, () => ({
    put(s, x, y, shown) {
      last.current[s] = { at: [x, y], on: shown }
      scene?.put(s, x, y, shown)
      els.current[s]?.classList.remove('golf-ball--sink')
      flat(s)
    },
    roll(s, x, y) {
      last.current[s] = { at: [x, y], on: true }
      scene?.roll(s, x, y)
      flat(s)
    },
    event(s, e) {
      scene?.event(s, e)
      const el = els.current[s]
      if (e.k === 'in' || e.k === 'splash') el?.classList.add('golf-ball--sink')
      else if (e.k === 'pipe' && el) {
        el.style.visibility = 'hidden'
        setTimeout(() => (el.style.visibility = ''), (e.until - e.t) * 1000)
      }
    },
    angleOf: (dx, dy) => (scene ? scene.angleOf(dx, dy) : Math.atan2(dy, dx)),
  }))
  useLayoutEffect(() => onScene(!!scene), [scene, onScene])
  useLayoutEffect(() => scene?.play(hole), [scene, hole])
  useLayoutEffect(() => scene?.turn(active, mine, rolling), [scene, active, mine, rolling])
  // whichever board has just come up shows where the balls are
  useLayoutEffect(() => {
    for (const s of [0, 1] as Seat[]) {
      const b = last.current[s]
      scene?.put(s, b.at[0], b.at[1], b.on)
      flat(s)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [scene, drawn, hole])
  useLayoutEffect(() => scene?.look(view), [scene, view])
  useLayoutEffect(() => scene?.aim(pull), [scene, pull])

  const [bx, by] = last.current[active].at
  return (
    <div className={`golf-board${drawn ? ' golf-board--flat' : ''}`} data-ult-board role="img" aria-label={`${hole.name}, par ${hole.par}`} {...on}>
      <div ref={host} className="golf-spot" style={{ background: placeById(hole.place).sky }} aria-hidden="true" />
      {drawn && (
        <svg className="golf-course" viewBox={`${X(0.05)} ${Y(0.05)} ${S * 0.9} ${S * 1.5}`} aria-hidden="true">
          <CourseArt hole={hole} />
          <Moving hole={hole} phase={phase} />
          {/* the ball to play goes on top */}
          {((active === 0 ? [1, 0] : [0, 1]) as Seat[]).map((s) => (
            <g key={s} ref={(el) => void (els.current[s] = el)} className="golf-ball">
              {mine && active === s && !pull && <circle r={R * S + 6} className="golf-ready" />}
              <Ball seat={s} />
            </g>
          ))}
          {/* the pull: a dotted line the way it'll go, longer the harder; a ring that grows with it */}
          {pull && (
            <g pointerEvents="none" className="golf-aim">
              <line x1={X(bx)} y1={Y(by)} x2={X(bx + Math.cos(pull.angle) * (R + 0.06 + pull.power * 0.5))} y2={Y(by + Math.sin(pull.angle) * (R + 0.06 + pull.power * 0.5))} />
              <circle cx={X(bx)} cy={Y(by)} r={(R + 0.015 + pull.power * 0.045) * S} className={pull.power > 0.95 ? 'golf-aim__full' : ''} />
            </g>
          )}
          <g ref={flag} style={{ transition: 'opacity .2s' }}>
            <Flag hole={hole} />
          </g>
        </svg>
      )}
    </div>
  )
}
