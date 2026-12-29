import { useEffect, useRef, useState } from 'react'
import { useCostumes } from '../../match/board3d/useCostumes'
import { preload3D, useScene3D } from '../../match/board3d/useScene3D'
import type { Seated } from '../../match/types'
import { bestHold, covered, pace, type Seat } from './engine'
import { BALL, BOARD, RIM, act, block, project, sideOf, type View } from './ways'

const load = () => import('./board3d/scene')
export const preloadCourt = () => preload3D(load)

/** how far up the meter the best moment is */
const TOP = 0.72

export interface Pop {
  n: number
  seat: Seat
  text: string
  kind: 'clean' | 'in' | 'miss' | 'bank' | 'gold'
}

/**
 * The court in 3D (board3d), filling the screen; `.hoops-court` marks where the two of them and the hoop go. Or the
 * flat one, in stick figures. Over it, beside your player, the meter you shoot by.
 */
export function Court({ read, players, pops }: { read: () => View; players: [Seated | null, Seated | null]; pops: Pop[] }) {
  const now = useRef(read)
  now.current = read
  const { scene, host, waiting } = useScene3D(
    (el, onFail) => load().then((m) => m.createHoopsScene(el, onFail, () => now.current())),
    () => now.current().runs[now.current().mine].hold !== null,
  )
  const faces = useCostumes(players, scene)
  const box = useRef<HTMLDivElement>(null)
  const meter = useRef<HTMLDivElement>(null)
  /** what each has riding, over their heads */
  const pots = useRef<(HTMLSpanElement | null)[]>([])
  const flat = !scene && !waiting
  /** where a spot on the court is, inside this element */
  const place = (x: number, y: number, z: number) => {
    const r = box.current!.getBoundingClientRect()
    if (scene) {
      const p = scene.place(x, y, z)
      return { x: p.x - r.left, y: p.y - r.top, m: p.m }
    }
    const p = project(r.width / r.height, x, y, z)
    return { x: ((p.x + 1) / 2) * r.width, y: ((1 - p.y) / 2) * r.height, m: (p.m * r.height) / 2 }
  }
  const placed = useRef(place)
  placed.current = place

  useEffect(() => {
    let raf = 0
    const frame = () => {
      raf = requestAnimationFrame(frame)
      const el = meter.current
      if (!el || !box.current) return
      const v = now.current()
      const run = v.runs[v.mine]
      const t = v.t[v.mine]
      const last = run.took.at(-1)
      // the shot just gone stays on it a moment, so you see how far off you were
      const shown = last && t < last.free - 260 ? last : null
      el.hidden = v.cheer !== null || (scene === null && !flat)
      // (nothing chosen yet: the smaller green, of the far one)
      const spot = shown ? shown.spot : (run.spot ?? run.turn.far)
      const ride = shown ? shown.ride : run.ride
      const best = shown ? shown.best : bestHold(spot, ride)
      const p = pace(ride)
      const held = shown ? shown.u - shown.d : (run.hold ?? 0)
      const share = (ms: number) => (ms / best) * TOP * 100
      const at = placed.current(sideOf(v.mine) * (shown ? shown.spot.x : run.turn.home.x), 0.15, run.turn.home.z)
      const tall = Math.max(88, Math.min(190, at.m * 1.45))
      // on the inside of them, clear of their shoulder
      const x = at.x - sideOf(v.mine) * Math.max(at.m * 0.62, 34)
      el.style.height = `${tall}px`
      el.style.transform = `translate(${x - 13}px, ${at.y - tall}px)`
      el.style.setProperty('--good', `${share(spot.good * p)}%`)
      el.style.setProperty('--clean', `${share(spot.clean * p)}%`)
      el.style.setProperty('--at', `${Math.min(100, share(held))}%`)
      el.dataset.is = shown ? shown.out : run.hold !== null ? 'up' : 'ready'
      // let go now and it's blocked: no green to aim for
      el.classList.toggle('hoops-meter--shut', !shown && covered(run.guard, t))
      for (const s of [0, 1] as Seat[]) {
        const tag = pots.current[s]
        if (!tag) continue
        const pot = v.cheer === null ? v.runs[s].pot : 0
        tag.hidden = !pot || el.hidden
        if (!pot) continue
        const a = act(v, s)
        const h = placed.current(a.at[0], a.up + 2.12, a.at[1])
        tag.style.transform = `translate(-50%, -100%) translate(${h.x}px, ${h.y}px)`
        if (tag.textContent !== `${pot}`) tag.textContent = `${pot}`
        tag.classList.toggle('hoops-pot--hot', a.hot)
      }
    }
    raf = requestAnimationFrame(frame)
    return () => cancelAnimationFrame(raf)
  }, [scene, flat])

  return (
    <div ref={box} className={`hoops-court${flat ? ' hoops-court--flat' : ''}`} data-ult-board>
      <div ref={host} className="hoops-court__view" aria-hidden="true" />
      {faces}
      {flat && <Flat read={read} />}
      <div ref={meter} className="hoops-meter" aria-hidden="true" hidden>
        <i className="hoops-meter__good" />
        <i className="hoops-meter__clean" />
        <b />
      </div>
      {([0, 1] as Seat[]).map((s) => <span key={s} ref={(el) => void (pots.current[s] = el)} className={`hoops-pot hoops-pot--s${s}`} aria-hidden="true" hidden />)}
      {pops.map((p) => {
        const at = box.current ? place(sideOf(p.seat) * 1.75, RIM.y + 0.35, 0) : { x: 0, y: 0 }
        return <span key={p.n} className={`hoops-pop hoops-pop--${p.kind} hoops-pop--s${p.seat}`} style={{ left: at.x, top: at.y }} aria-hidden="true">{p.text}</span>
      })}
    </div>
  )
}

/** The same court for a phone that can't draw the 3D one: two stick figures and a hoop. */
function Flat({ read }: { read: () => View }) {
  const [, frame] = useState(0)
  const svg = useRef<SVGSVGElement>(null)
  useEffect(() => {
    let raf = 0
    const next = () => {
      raf = requestAnimationFrame(next)
      frame((n) => n + 1)
    }
    raf = requestAnimationFrame(next)
    return () => cancelAnimationFrame(raf)
  }, [])
  const r = svg.current?.getBoundingClientRect()
  const [w, h] = [r?.width || 360, r?.height || 440]
  const p = (x: number, y: number, z: number) => {
    const q = project(w / h, x, y, z)
    return { x: ((q.x + 1) / 2) * w, y: ((1 - q.y) / 2) * h, m: (q.m * h) / 2 }
  }
  const v = read()
  const path = (all: [number, number, number][]) => all.map((a, i) => { const q = p(...a); return `${i ? 'L' : 'M'}${q.x.toFixed(1)} ${q.y.toFixed(1)}` }).join('')
  const rim = p(0, RIM.y, 0)
  const [b0, b1] = [p(-BOARD.w / 2, BOARD.y1, BOARD.z), p(BOARD.w / 2, BOARD.y0, BOARD.z)]
  const low = p(0, RIM.y - 0.55, 0)
  return (
    <svg ref={svg} className="hoops-flat" viewBox={`0 0 ${w} ${h}`} aria-hidden="true">
      <path className="hoops-flat__line" d={path([[-7, 0, -1.2], [7, 0, -1.2]])} />
      <path className="hoops-flat__pole" d={path([[0, 0, -1.7], [0, 3.6, -1.7]])} />
      <rect className="hoops-flat__board" x={b0.x} y={b0.y} width={b1.x - b0.x} height={b1.y - b0.y} rx="4" />
      <path className="hoops-flat__net" d={`M${rim.x - RIM.r * rim.m} ${rim.y}L${low.x - RIM.r * 0.55 * low.m} ${low.y}H${low.x + RIM.r * 0.55 * low.m}L${rim.x + RIM.r * rim.m} ${rim.y}`} />
      {([0, 1] as Seat[]).map((s) => {
        const g = block(v, s, act(v, s))
        if (!g) return null
        const [x, z] = g.at
        const y = g.up
        const hands = g.kind === 'run' || g.kind === 'off' ? 0.9 : 2.1
        const head = p(x, y + 1.48, z)
        return (
          <g key={`g${s}`} className="hoops-flat__man hoops-flat__man--guard" style={{ strokeWidth: head.m * 0.1 }}>
            <path d={path([[x - 0.18, y, z], [x, y + 0.68, z], [x + 0.18, y, z]]) + path([[x, y + 0.68, z], [x, y + 1.24, z]]) + path([[x - 0.32, y + hands, z], [x, y + 1.14, z], [x + 0.32, y + hands, z]])} />
            <circle cx={head.x} cy={head.y} r={head.m * 0.17} />
          </g>
        )
      })}
      {([0, 1] as Seat[]).map((s) => {
        const a = act(v, s)
        const [x, z] = a.at
        const y = a.up
        const hip = 0.68 - a.dip * 0.2
        const top = hip + 0.52
        const step = a.kind === 'run' ? Math.sin(a.k * 14) * 0.24 : 0.14
        const hands = a.kind === 'cheer' ? 1.9 : a.kind === 'after' ? 1.8 : a.held ? a.held.y - a.up : 0.75
        const head = p(x, y + top + 0.24, z)
        const reach = a.kind === 'cheer' ? 0.32 : 0.1
        return (
          <g key={s} className={`hoops-flat__man hoops-flat__man--s${s}`} style={{ strokeWidth: head.m * 0.1 }}>
            <path d={path([[x - step, y, z], [x, y + hip, z], [x + step, y, z]]) + path([[x, y + hip, z], [x, y + top, z]]) + path([[x - reach, y + hands, z - 0.2], [x, y + top - 0.08, z], [x + reach, y + hands, z - 0.2]])} />
            <circle cx={head.x} cy={head.y} r={head.m * 0.17} />
          </g>
        )
      })}
      {([0, 1] as Seat[]).flatMap((s) => {
        const a = act(v, s)
        const balls = [a.held && p(a.at[0], a.held.y, a.at[1] - a.held.f), a.ball && a.since < 1500 && p(...a.ball)]
        return balls.map((b, i) => b && <circle key={`${s}${i}`} className={`hoops-flat__ball${a.gold[i] ? ' hoops-flat__ball--gold' : a.hot ? ' hoops-flat__ball--hot' : ''}`} cx={b.x} cy={b.y} r={BALL * b.m} />)
      })}
      <path className="hoops-flat__rim" d={`M${rim.x - RIM.r * rim.m} ${rim.y}H${rim.x + RIM.r * rim.m}`} />
    </svg>
  )
}
