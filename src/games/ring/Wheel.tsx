import { useEffect, useMemo, useRef, useState } from 'react'
import { PAPER } from '../../components/crew/paper'
import { PaperHead } from '../../components/crew/paper/kit'
import { imageOf } from '../../lib/svgImage'
import { preload3D, useScene3D } from '../../match/board3d/useScene3D'
import { usePlayerLook, usePlayerWear } from '../../match/looks'
import type { Seated } from '../../match/types'
import { CHAIN, where, type Seat } from './engine'
import { LAPS_PER_SKY, OFF, R, WALL, isOut, itemsAt, sideNow, stopped, type View } from './ways'

const load = () => import('./board3d/scene')
export const preloadFair = () => preload3D(load)

const polar = (f: number, r: number) => ({ x: Math.sin(f * Math.PI * 2) * r, y: -Math.cos(f * Math.PI * 2) * r })
const STAR = Array.from({ length: 10 }, (_, k) => `${(Math.sin((k * Math.PI) / 5) * (k % 2 ? 4.6 : 9.5)).toFixed(2)},${(-Math.cos((k * Math.PI) / 5) * (k % 2 ? 4.6 : 9.5)).toFixed(2)}`).join(' ')

/** redraws whatever calls it every frame (only the rings do, not the rest of the screen) */
function useEveryFrame() {
  const [, setFrame] = useState(0)
  useEffect(() => {
    let raf = 0
    const frame = () => {
      raf = requestAnimationFrame(frame)
      setFrame((n) => n + 1)
    }
    raf = requestAnimationFrame(frame)
    return () => cancelAnimationFrame(raf)
  }, [])
}

/** The ring drawn flat: theirs, small, between the scores, and yours on a phone that can't draw the wheel. */
export function FlatRing({ read, p, mini, label }: { read: () => View; p: Seated | null; mini?: boolean; label?: string }) {
  useEveryFrame()
  const look = usePlayerLook(p?.id) ?? 'bot'
  const wear = usePlayerWear(p?.id)
  // the same drawing every frame, so only what moves is worked out again
  const face = useMemo(() => <PaperHead who={PAPER[look]} wear={wear} size={26} />, [look, wear])
  const v = read()
  const at = stopped(v)
  const { lap, f } = where(at)
  const k = sideNow(v.taps, at)
  const me = polar(f, R + k * OFF)
  const out = isOut(v)
  // the page behind changes colour every few laps
  const sky = mini ? '' : SKIES[Math.floor(lap / LAPS_PER_SKY) % SKIES.length]
  useEffect(() => {
    if (!sky) return
    document.documentElement.style.setProperty('--ring-bg', sky)
    return () => void document.documentElement.style.removeProperty('--ring-bg')
  }, [sky])
  return (
    <svg className={`ring-svg${mini ? ' ring-svg--mini' : ''}`} viewBox="-140 -140 280 280" role="img" aria-label={label}>
      <circle className="ring-line" r={R} />
      {itemsAt(v).map(({ it, o }) => {
        if (it.kind === 'square') {
          const at_ = polar(it.a, R + (it.side === 'out' ? OFF : -OFF))
          return <polygon key={it.id} className="ring-star" points={STAR} opacity={o} transform={`translate(${at_.x} ${at_.y})`} />
        }
        const a = polar(it.a, R)
        const b = polar(it.a, R + (it.side === 'out' ? WALL : -WALL))
        return <line key={it.id} className={`ring-wall${v.run.hit === it.id && out ? ' ring-wall--hit' : ''}`} x1={a.x} y1={a.y} x2={b.x} y2={b.y} opacity={o} />
      })}
      <g transform={`translate(${me.x} ${me.y}) rotate(${f * 360 - ((1 - k) / 2) * 180})`} opacity={out ? 0.5 : 1}>
        <circle className={`ring-dot ring-dot--s${v.seat}`} r={mini ? 15 : 13} />
        {!mini && <g transform="translate(-13 -13)">{face}</g>}
      </g>
      <text className="ring-score" y={mini ? 24 : v.note ? 10 : 22} textAnchor="middle">{v.t < 0 ? Math.ceil(-v.t / 1000) : v.run.score}</text>
      {!mini && (v.note || (v.run.chain > 0 && v.t >= 0 && !out)) && (
        <text className="ring-chain" y={v.note ? 36 : 48} textAnchor="middle">{v.note ?? `${v.run.chain % CHAIN} of ${CHAIN} in a row`}</text>
      )}
    </svg>
  )
}

/** behind the flat ring, in turn */
const SKIES = ['#cfe8f5', '#ffe3b0', '#ffcfae', '#e8cff0', '#cfc9f5', '#c3d3f2', '#f5d0dc', '#ffe6cc']

/**
 * Your run, on the funfair's wheel (board3d), which fills the screen behind everything; this element only marks
 * where the wheel goes. The flat ring stands in where the wheel can't be drawn.
 */
export function Wheel({ read, players, mine }: { read: () => View; players: (Seated | null)[]; mine: Seat }) {
  const now = useRef(read)
  now.current = read
  // never swapped in the middle of a run
  const { scene, host, waiting } = useScene3D(
    (el, onFail) => load().then((m) => m.createWheelScene(el, onFail, () => now.current())),
    () => now.current().t > -400 && !isOut(now.current()),
  )
  const looks = [usePlayerLook(players[0]?.id) ?? 'bot', usePlayerLook(players[1]?.id) ?? 'bot'] as const
  const wears = [usePlayerWear(players[0]?.id), usePlayerWear(players[1]?.id)] as const
  const faces = useRef<HTMLDivElement>(null)
  const drawn = JSON.stringify([looks, wears])
  useEffect(() => {
    if (!scene) return
    let alive = true
    for (const s of [0, 1] as Seat[]) {
      const svgs = faces.current?.querySelectorAll<SVGSVGElement>(`[data-seat="${s}"] > svg`)
      if (svgs?.length !== 2) continue
      Promise.all([imageOf(svgs[0]), imageOf(svgs[1])]).then(([run, ouch]) => alive && scene.face(s, run, ouch), () => {})
    }
    return () => void (alive = false)
  }, [scene, drawn])

  const flat = !scene && !waiting
  return (
    <div className={`ring-board${flat ? ' ring-board--flat' : ''}`} data-ult-board>
      <div ref={host} className="ring-fair" aria-hidden="true" />
      {flat && <FlatRing read={read} p={players[read().seat]} label="Your ring" />}
      {!flat && <span className="ring-sr">Your run on the wheel</span>}
      <div ref={faces} className="ring-sr" aria-hidden="true">
        {[0, 1].map((s) => (
          <div key={s} data-seat={s}>
            <PaperHead who={PAPER[looks[s]]} wear={wears[s]} mood={s === mine ? 'idle' : 'smug'} size={64} />
            <PaperHead who={PAPER[looks[s]]} wear={wears[s]} mood="ouch" size={64} />
          </div>
        ))}
      </div>
    </div>
  )
}
