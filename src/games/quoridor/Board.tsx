import { useEffect, useLayoutEffect, useRef, type PointerEvent } from 'react'
import { useSound } from '../../lib/sound'
import type { Seat } from '../../lobby/rooms'
import { preload3D, useScene3D } from '../../match/board3d/useScene3D'
import type { Noise } from './board3d/scene'
import { blocksOf, colOf, other, pathOf, pawnMoves, rowOf, sideOf, wallOf, wallProblem, type Live } from './engine'

const load = () => import('./board3d/scene')
export const preloadPlot = () => preload3D(load)

/** On the flat board: groove width between squares, one square plus its groove (a square is 1), and the frame. */
const G = 0.26
const U = 1 + G
const PAD = 0.28
/** room above and below for the walls each side has left */
const SPARE = 0.55

export interface Preview {
  down: boolean
  at: number
}

/** Why a wall can't go down, in words. */
export const problemText = {
  'none left': 'No walls left',
  off: 'Off the board',
  overlap: 'A wall is in the way',
  sealed: 'That shuts someone in',
} as const

/** The first place to offer for a wall: across the other goat's way home, as close in front of it as one fits. */
export function offerWall(live: Live, seat: Seat): Preview {
  const n = sideOf(live)
  const g = n - 1
  let from = live.pos[other(seat)]
  const spots: Preview[] = []
  for (const next of pathOf(live, other(seat))) {
    const down = Math.abs(next - from) === 1
    const lo = Math.min(from, next)
    const [r, c] = [rowOf(lo, n), colOf(lo, n)]
    for (const [a, b] of down ? [[r, c], [r - 1, c]] : [[r, c], [r, c - 1]]) if (a >= 0 && a < g && b >= 0 && b < g) spots.push({ down, at: a * g + b })
    from = next
  }
  return spots.find((w) => !wallProblem(live, seat, w.down, w.at)) ?? spots[0]
}

interface Props {
  live: Live
  match: number
  /** whose hands the board is in: their goat's moves are shown and their walls go down */
  seat: Seat
  /** may `seat` act right now? */
  active: boolean
  /** draw it from seat 1's side (online), so your goat always starts at the bottom */
  flipped: boolean
  /** the wall being placed, and one a mouse is only passing over */
  preview: Preview | null
  hover: Preview | null
  /** whichever of those shows can't go there */
  bad: boolean
  /** the board with that wall up, when it can */
  would: Live | null
  onPreview: (p: Preview | null) => void
  onHover: (p: Preview | null) => void
  onMove: (to: number) => void
  onWall: (p: Preview) => void
  /** the winner has reached the vegetables (a moment after the move) */
  onHome: () => void
}

type Point = { x: number; z: number }

/**
 * Tap a lit square to go there. A wall is tried first: from the button or a tap between squares it stands as a
 * ghost, and a drag that starts anywhere slides it along, so a thumb never covers it. With a mouse it follows
 * the pointer and a click builds it.
 *
 * What you see is the 3D plot (board3d). The flat board stays underneath and shows itself while that loads, or
 * on a phone that can't draw it; both are played the same way.
 */
export function QuoridorBoard({ live, match, seat, active, flipped, preview, hover, bad, would, onPreview, onHover, onMove, onWall, onHome }: Props) {
  const n = sideOf(live)
  const g = n - 1
  const SIDE = n + g * G
  const targets = active ? pawnMoves(live.pos, seat, blocksOf(live)) : []
  const canWall = active && live.left[seat] > 0
  const ghost = preview ?? hover
  const walls = live.walls ?? []
  const winner = live.result?.winner ?? null

  /* ── the 3D plot ── */
  const { play: sound } = useSound()
  const say = useRef({ sound, onHome })
  say.current = { sound, onHome }
  const noise = (k: Noise) => {
    say.current.sound(k === 'wall' ? 'woodTake' : 'woodMove')
    if (k === 'home') say.current.onHome()
  }
  const grab = useRef<(Point & { ax: number; az: number; moved: boolean; id: number }) | null>(null)
  const { scene, host, waiting } = useScene3D(
    (el, onFail) => load().then((m) => m.createQuoridorScene(el, onFail, noise, n)),
    () => grab.current !== null,
  )
  const wallKey = walls.join()
  useLayoutEffect(() => {
    scene?.set({ match, pos: live.pos, walls: wallKey ? wallKey.split(',').map(Number) : [], left: live.left, flipped, winner })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [scene, match, live.pos.join(), wallKey, live.left.join(), flipped, winner])
  const trail = would ? pathOf(would, other(seat)) : null
  const marks = [targets, preview, hover, bad, trail].map((x) => JSON.stringify(x)).join()
  useLayoutEffect(() => {
    scene?.mark({ seat, targets: preview ? [] : targets, ghost: ghost && { ...ghost, bad }, trail: trail && { seat: other(seat), squares: trail } })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [scene, seat, marks])

  // the flat board has nothing to wait for: a move is heard, and counts as arrived, as it's played
  const key = `${match}:${live.pos}:${wallKey}`
  const heard = useRef(key)
  useEffect(() => {
    if (heard.current === key) return
    const build = heard.current.split(':')[2] !== wallKey
    heard.current = key
    if (scene || !live.last) return
    noise(winner !== null ? 'home' : build ? 'wall' : 'step')
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [scene, key])

  /* ── what a finger means, in squares from the middle of the board as it's drawn ── */
  const svg = useRef<SVGSVGElement>(null)
  const point = (e: PointerEvent): Point | null => {
    if (scene) return scene.at(e.clientX, e.clientY)
    const m = svg.current?.getScreenCTM()
    if (!m) return null
    const p = new DOMPoint(e.clientX, e.clientY).matrixTransform(m.inverse())
    return { x: (p.x - 0.5) / U - g / 2, z: (p.y - 0.5) / U - g / 2 }
  }
  // the board's own squares and wall spots ↔ where they're drawn
  const sq = (i: number) => (flipped ? n * n - 1 - i : i)
  const anchor = (at: number) => (flipped ? g * g - 1 - at : at)
  const low = (g - 1) / 2
  const mid = (at: number) => ({ x: (anchor(at) % g) - low, z: Math.floor(anchor(at) / g) - low })
  const snap = (v: number) => Math.min(g - 1, Math.max(0, Math.round(v + low)))
  const near = (p: Point) => anchor(snap(p.z) * g + snap(p.x))
  /** the wall spot a point is on, if it's on the line between squares */
  const between = (p: Point): Preview | null => {
    if (!canWall || Math.abs(p.x) > n / 2 || Math.abs(p.z) > n / 2) return null
    const at = near(p)
    const dx = Math.abs(p.x - mid(at).x)
    const dz = Math.abs(p.z - mid(at).z)
    return Math.min(dx, dz) < 0.2 ? { down: dx < dz, at } : null
  }

  const down = (e: PointerEvent) => {
    if (!active || !preview || e.button || grab.current) return
    const p = point(e)
    if (!p) return
    e.currentTarget.setPointerCapture(e.pointerId)
    const m = mid(preview.at)
    grab.current = { ...p, ax: m.x, az: m.z, moved: false, id: e.pointerId }
  }
  const drag = (e: PointerEvent) => {
    if (!active) return
    const h = grab.current
    if (!h && (e.pointerType !== 'mouse' || preview)) return
    const p = point(e)
    if (!p) return
    if (!h) {
      const w = between(p)
      if (w?.at !== hover?.at || w?.down !== hover?.down) onHover(w)
      return
    }
    if (h.id !== e.pointerId || !preview) return
    if (Math.hypot(p.x - h.x, p.z - h.z) > 0.25) h.moved = true
    const at = near({ x: h.ax + p.x - h.x, z: h.az + p.z - h.z })
    if (h.moved && at !== preview.at) {
      sound('tick')
      onPreview({ ...preview, at })
    }
  }
  const up = (e: PointerEvent) => {
    const h = grab.current
    if (h && h.id !== e.pointerId) return
    grab.current = null
    if (!active || e.button) return
    const p = point(e)
    if (!p) return
    if (preview) {
      // a tap brings the wall there
      if (h && !h.moved && Math.abs(p.x) < n / 2 && Math.abs(p.z) < n / 2) onPreview({ ...preview, at: near(p) })
      return
    }
    const w = between(p)
    if (e.pointerType === 'mouse' && w) {
      if (!wallProblem(live, seat, w.down, w.at)) onWall(w)
      return
    }
    const [c, r] = [Math.round(p.x + g / 2), Math.round(p.z + g / 2)]
    const to = c >= 0 && c < n && r >= 0 && r < n ? sq(r * n + c) : -1
    if (targets.includes(to)) onMove(to)
    else if (w) onPreview(w)
  }

  const xy = (i: number) => [colOf(sq(i), n) * U, rowOf(sq(i), n) * U]
  const wallRect = (w: Preview) => {
    const a = anchor(w.at)
    const [R, C] = [Math.floor(a / g), a % g]
    return w.down ? { x: C * U + 1, y: R * U, width: G, height: 2 + G } : { x: C * U, y: R * U + 1, width: 2 + G, height: G }
  }
  // goal rows as drawn: orange races for the top unless flipped
  const goalOf = (dr: number): Seat | null => (dr === 0 ? (flipped ? 1 : 0) : dr === g ? (flipped ? 0 : 1) : null)

  const flat = (
    <svg
      ref={svg}
      className={`qr-board${live.result ? ' qr-board--over' : ''}`}
      viewBox={`${-PAD} ${-PAD - SPARE} ${SIDE + PAD * 2} ${SIDE + (PAD + SPARE) * 2}`}
      role="img"
      aria-label="Quoridor board"
    >
      <rect x={-PAD} y={-PAD - SPARE} width={SIDE + PAD * 2} height={SIDE + (PAD + SPARE) * 2} className="qr-frame" />
      {Array.from({ length: n * n }, (_, d) => {
        const goal = goalOf(rowOf(d, n))
        const last = live.last?.from === sq(d) || live.last?.to === sq(d)
        return <rect key={d} x={colOf(d, n) * U} y={rowOf(d, n) * U} width={1} height={1} className={`qr-sq${goal !== null ? ` qr-sq--goal${goal}` : ''}${last ? ' qr-sq--last' : ''}`} />
      })}

      {([0, 1] as Seat[]).map((s) =>
        Array.from({ length: live.left[s] }, (_, k) => (
          <rect key={`${s}-${k}`} x={k * 0.8} y={(s === 0) !== flipped ? SIDE + 0.28 : -0.28 - G} width={0.66} height={G} className={`qr-wall--${s}`} />
        )),
      )}

      {!preview &&
        targets.map((i) => {
          const [x, y] = xy(i)
          return <circle key={`t${i}`} cx={x + 0.5} cy={y + 0.5} r={0.17} className={`qr-dot qr-dot--${seat}`} />
        })}
      {trail?.map((i) => {
        const [x, y] = xy(i)
        return <circle key={`w${i}`} cx={x + 0.5} cy={y + 0.5} r={0.1} className={`qr-dot qr-dot--${other(seat)}`} />
      })}

      {([0, 1] as Seat[]).map((s) => {
        const [x, y] = xy(live.pos[s])
        return (
          <g key={`p${s}`} className="qr-pawn-move" style={{ transform: `translate(${x + 0.5}px, ${y + 0.5}px)` }}>
            <circle r={0.36} className={`qr-pawn qr-pawn--${s}${active && s === seat ? ' qr-pawn--on' : ''}`} />
          </g>
        )
      })}

      {walls.map((code) => {
        const w = wallOf(code)
        return <rect key={code} {...wallRect(w)} className={`qr-wall qr-wall--${w.seat}${code === live.last?.wall ? ' qr-wall--new' : ''}`} />
      })}
      {ghost && <rect {...wallRect(ghost)} className={`qr-wall qr-ghost qr-wall--${seat}${bad ? ' qr-ghost--bad' : ''}`} />}
    </svg>
  )

  return (
    <div
      className={`ch-board${active ? ' ch-board--live' : ''}${scene ? ' ch-board--3d' : waiting ? ' ch-board--wait' : ''}`}
      onPointerDown={down}
      onPointerMove={drag}
      onPointerUp={up}
      onPointerCancel={() => (grab.current = null)}
      onPointerLeave={(e) => e.pointerType === 'mouse' && !grab.current && onHover(null)}
    >
      <div className="ch-grid">{flat}</div>
      <div ref={host} className="ch3d" />
    </div>
  )
}
