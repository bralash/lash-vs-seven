import { useImperativeHandle, useLayoutEffect, useRef, type PointerEventHandler, type ReactNode, type Ref } from 'react'
import { preload3D, useScene3D } from '../../match/board3d/useScene3D'
import { groundOf } from './places'
import { BALL, BODIES, BR, LENGTH, R, WIDTH, teamOf } from './physics'
import { Ball, Disc, PitchArt, S, VH, VW, X, Y } from './Pitch'

const load = () => import('./board3d/scene')
export const preloadPitch = () => preload3D(load)

/** the pitch lies across a wide screen; `flip`: seen from the far end */
export interface Way {
  lying: boolean
  flip: boolean
}
/** a disc being pulled back; `off`: the finger's back on it, so nothing would happen */
export interface Pull {
  disc: number
  angle: number
  power: number
  off: boolean
  /** how much of the usual pull there was room for on the screen, up to 1 */
  room?: number
}
export interface BoardHandle {
  bodies(p: ArrayLike<number>, rolling: boolean): void
  /** the pitch under a point on the page, in pitch units */
  at(x: number, y: number): { x: number; y: number } | null
  /** and back: where a spot on the pitch is on the page */
  where(x: number, y: number): { x: number; y: number } | null
  knock(x: number, y: number, speed: number): void
  /** so close: the crowd half gets up */
  close(): void
  goal(end: 'top' | 'bottom', forSeat: 0 | 1, x: number): void
}

/**
 * The pitch: the 3D one (board3d), which fills the screen behind everything while this element marks its place, or
 * the flat one where that can't be drawn.
 */
export function PitchBoard({ way, place, ready, pull, busy, ref, children, ...on }: {
  way: Way
  /** which ground it's played on (places.ts) */
  place: number
  /** whose discs can be flicked now */
  ready: 0 | 1 | null
  pull: Pull | null
  /** a finger is down or a flick is rolling: don't swap one pitch for the other */
  busy: () => boolean
  ref: Ref<BoardHandle>
  children?: ReactNode
  onPointerDown: PointerEventHandler
  onPointerMove: PointerEventHandler
  onPointerUp: PointerEventHandler
  onPointerCancel: PointerEventHandler
}) {
  const first = useRef(way)
  first.current = way
  const { scene, host, waiting } = useScene3D((el, onFail) => load().then((m) => m.createPitchScene(el, onFail, first.current, place)), busy)
  const svg = useRef<SVGSVGElement>(null)
  const els = useRef<(SVGGElement | null)[]>([])
  const last = useRef<ArrayLike<number> | null>(null)
  const { flip, lying } = way
  const vx = (x: number) => (flip ? WIDTH - x : x)
  const vy = (y: number) => (flip ? LENGTH - y : y)
  const flat = (p: ArrayLike<number>) => {
    for (let i = 0; i < BODIES; i++) els.current[i]?.setAttribute('transform', `translate(${X(vx(p[i * 2]))} ${Y(vy(p[i * 2 + 1]))})`)
  }
  useImperativeHandle(ref, () => ({
    bodies(p, rolling) {
      last.current = p
      scene?.bodies(p, rolling)
      flat(p)
    },
    at(px, py) {
      if (scene) return scene.at(px, py)
      const m = svg.current?.getScreenCTM()
      if (!m) return null
      const q = new DOMPoint(px, py).matrixTransform(m.inverse())
      return { x: vx((q.x - X(0)) / S), y: vy((q.y - Y(0)) / S) }
    },
    where(x, y) {
      if (scene) return scene.where(x, y)
      const m = svg.current?.getScreenCTM()
      return m ? new DOMPoint(X(vx(x)), Y(vy(y))).matrixTransform(m) : null
    },
    knock: (x, y, speed) => scene?.knock(x, y, speed),
    close: () => scene?.close(),
    goal: (end, forSeat, x) => scene?.goal(end, forSeat, x),
  }))
  useLayoutEffect(() => scene?.lie({ lying, flip }), [scene, lying, flip])
  // whichever pitch has just come up shows where everything is
  const drawn = !scene && !waiting
  useLayoutEffect(() => {
    if (last.current) (scene?.bodies(last.current, false), flat(last.current))
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [scene, drawn])
  useLayoutEffect(() => scene?.ready(ready), [scene, ready])
  useLayoutEffect(() => scene?.pull(pull), [scene, pull])

  const px = pull && last.current ? last.current[pull.disc * 2] : 0
  const py = pull && last.current ? last.current[pull.disc * 2 + 1] : 0
  const far = pull ? R + 0.08 + pull.power * 0.45 : 0
  return (
    <div className={`fbm-board${drawn ? ' fbm-board--flat' : ''}`} data-ult-board role="img" aria-label="The pitch" {...on}>
      <div ref={host} className="fbm-spot" style={{ background: groundOf(place).sky }} aria-hidden="true" />
      {drawn && (
        <svg ref={svg} className="fbm-pitch" viewBox={`0 0 ${VW} ${VH}`} aria-hidden="true">
          <PitchArt />
          {/* the pull: a ring round the disc that grows, and a dotted line the way it'll go */}
          {pull && !pull.off && (
            <g className="fbm-aim">
              <line x1={X(vx(px))} y1={Y(vy(py))} x2={X(vx(px + Math.cos(pull.angle) * far))} y2={Y(vy(py + Math.sin(pull.angle) * far))} />
              <circle cx={X(vx(px))} cy={Y(vy(py))} r={(R + 0.02 + pull.power * 0.05) * S} className={pull.power > 0.9 ? 'fbm-aim__full' : ''} />
            </g>
          )}
          {Array.from({ length: BODIES }, (_, i) => (
            <g key={i} ref={(el) => void (els.current[i] = el)}>
              {i === BALL ? <Ball r={BR * S} /> : <Disc seat={teamOf(i)} r={R * S} />}
              {i !== BALL && teamOf(i) === ready && !pull && <circle r={R * S + 5} className="fbm-ready" />}
            </g>
          ))}
        </svg>
      )}
      {children}
    </div>
  )
}
