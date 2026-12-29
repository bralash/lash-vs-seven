import { memo, useEffect, useRef } from 'react'
import { BAR, CUP, R, WALL, gustAt, moverAt, spinAt, wallsOf, type Area, type Hole } from './physics'
import { placeById } from './places'

/*
 * A hole from above, for phones that can't draw the 3D one: a green in its place's colours, walls, bumpers, sand, water,
 * ice, slopes, everything that moves, and the cup with its flag. 300 px to the course's width, PAD px round it.
 */

export const S = 300
export const PAD = 10
export const X = (x: number) => PAD + x * S
export const Y = (y: number) => PAD + y * S

function AreaShape({ a, ...rest }: { a: Area } & React.SVGProps<SVGRectElement & SVGCircleElement>) {
  return a.length === 4 ? <rect x={X(a[0])} y={Y(a[1])} width={a[2] * S} height={a[3] * S} {...rest} /> : <circle cx={X(a[0])} cy={Y(a[1])} r={a[2] * S} {...rest} />
}

export const CourseArt = memo(function CourseArt({ hole }: { hole: Hole }) {
  const pts = hole.green.map(([x, y]) => `${X(x)},${Y(y)}`).join(' ')
  const clip = `golf-green-${hole.id}`
  const { mown } = placeById(hole.place)
  return (
    <>
      <defs>
        <pattern id="golf-mow" width="28" height="28" patternUnits="userSpaceOnUse" patternTransform="rotate(35)">
          <rect width="28" height="28" fill={mown[0]} />
          <rect width="14" height="28" fill={mown[1]} />
        </pattern>
        <pattern id="golf-sand" width="9" height="9" patternUnits="userSpaceOnUse">
          <rect width="9" height="9" fill="#efd28c" />
          <circle cx="2" cy="2" r="1" fill="#c9a654" />
          <circle cx="6.5" cy="6.5" r="0.9" fill="#d9b86a" />
        </pattern>
        <pattern id="golf-water" width="26" height="12" patternUnits="userSpaceOnUse">
          <rect width="26" height="12" fill="#2f8fd8" />
          <path d="M0 7 q6.5 -5 13 0 t13 0" fill="none" stroke="#8fd0ff" strokeWidth="2" />
        </pattern>
        <clipPath id={clip}>
          <polygon points={pts} />
        </clipPath>
        <radialGradient id="golf-gloss" cx="35%" cy="30%" r="75%">
          <stop offset="0" stopColor="#fff" stopOpacity=".75" />
          <stop offset=".5" stopColor="#fff" stopOpacity="0" />
          <stop offset="1" stopColor="#000" stopOpacity=".3" />
        </radialGradient>
      </defs>
      {/* the green, with a hard shadow under it */}
      <polygon points={pts} fill="#000" opacity={0.35} transform="translate(5 6)" />
      <polygon points={pts} fill="url(#golf-mow)" />
      <g clipPath={`url(#${clip})`}>
        {hole.sand?.map((a, k) => <AreaShape key={k} a={a} fill="url(#golf-sand)" stroke="#b08a3a" strokeWidth={2} />)}
        {hole.water?.map((a, k) => <AreaShape key={k} a={a} fill="url(#golf-water)" stroke="var(--ink)" strokeWidth={2.5} />)}
        {hole.ice?.map((a, k) => <AreaShape key={k} a={a} fill="#a8e0f5" />)}
      </g>
      {/* hollow logs: in at the ring, out at the far end */}
      {hole.pipes?.map((p, k) => (
        <g key={k}>
          <circle cx={X(p.from[0])} cy={Y(p.from[1])} r={p.r * S} fill="none" stroke="#ffd23f" strokeWidth={3} />
          <line x1={X(p.from[0])} y1={Y(p.from[1]) - 14} x2={X(p.to[0])} y2={Y(p.to[1]) + 14} stroke="var(--ink)" strokeWidth={29} />
          <line x1={X(p.from[0])} y1={Y(p.from[1]) - 15.5} x2={X(p.to[0])} y2={Y(p.to[1]) + 15.5} stroke="#8a5a34" strokeWidth={24} />
        </g>
      ))}
      {/* the tee */}
      <rect x={X(hole.tee[0]) - 13} y={Y(hole.tee[1]) - 13} width={26} height={26} fill="#f3ead8" opacity={0.35} />
      {/* the cup */}
      <circle cx={X(hole.cup[0])} cy={Y(hole.cup[1])} r={CUP * S + 3} fill="#f3ead8" />
      <circle cx={X(hole.cup[0])} cy={Y(hole.cup[1])} r={CUP * S} fill="#111" />
      {/* the walls: ink, with a paper line along the top */}
      <g strokeLinecap="round">
        {wallsOf(hole).map((w, k) => (
          <g key={k}>
            <line x1={X(w[0])} y1={Y(w[1])} x2={X(w[2])} y2={Y(w[3])} stroke="var(--ink)" strokeWidth={WALL * 2 * S + 2} />
            <line x1={X(w[0])} y1={Y(w[1])} x2={X(w[2])} y2={Y(w[3])} stroke="#f3ead8" strokeWidth={1.6} opacity={0.6} />
          </g>
        ))}
      </g>
      {hole.bumpers?.map(([x, y, r], k) => (
        <g key={k}>
          <circle cx={X(x) + 3} cy={Y(y) + 4} r={r * S} fill="#000" opacity={0.35} />
          <circle cx={X(x)} cy={Y(y)} r={r * S} fill="#ffd23f" stroke="var(--ink)" strokeWidth={3} />
          <circle cx={X(x)} cy={Y(y)} r={r * S * 0.45} fill="none" stroke="var(--ink)" strokeWidth={2} opacity={0.5} />
        </g>
      ))}
    </>
  )
})

/** Everything that moves, drawn where physics.ts has it at `phase`, and the arrows of slopes and wind. */
export function Moving({ hole, phase }: { hole: Hole; phase: () => number }) {
  const root = useRef<SVGGElement>(null)
  const clock = useRef(phase)
  clock.current = phase
  useEffect(() => {
    const g = root.current
    if (!g) return
    let raf = 0
    const tick = () => {
      raf = requestAnimationFrame(tick)
      const t = clock.current()
      const [pushes, movers, spinners] = g.children
      hole.pushes?.forEach((p, i) => pushes.children[i]?.setAttribute('opacity', String(0.2 + gustAt(p, t) * 0.7)))
      hole.movers?.forEach((m, i) => {
        const c = moverAt(m, t)[2]
        movers.children[i]?.setAttribute('transform', `translate(${X(c[0])} ${Y(c[1])}) rotate(${((m.angle ?? 0) * 180) / Math.PI})`)
      })
      hole.spinners?.forEach((s, i) => spinners.children[i]?.setAttribute('transform', `translate(${X(s.at[0])} ${Y(s.at[1])}) rotate(${(spinAt(s, t) * 180) / Math.PI})`))
    }
    tick()
    return () => cancelAnimationFrame(raf)
  }, [hole])
  const bar = (len: number, half: number, fill: string) => (
    <>
      <line x1={-(len * S) / 2} x2={(len * S) / 2 + 0.01} stroke="var(--ink)" strokeWidth={half * 2 * S} strokeLinecap="round" />
      <line x1={-(len * S) / 2} x2={(len * S) / 2 + 0.01} stroke={fill} strokeWidth={half * 2 * S - 4} strokeLinecap="round" />
    </>
  )
  return (
    <g ref={root} pointerEvents="none">
      <g>
        {hole.pushes?.map((p, k) => {
          const [x, y, w, h] = p.area as [number, number, number, number]
          const turn = (Math.atan2(p.by[1], p.by[0]) * 180) / Math.PI
          return (
            <g key={k}>
              {Array.from({ length: 15 }, (_, i) => (
                <path key={i} d="M-5 -7 L4 0 L-5 7" fill="none" stroke="#fff" strokeWidth={4} strokeLinecap="round" strokeLinejoin="round" transform={`translate(${X(x + (w * ((i % 5) + 0.5)) / 5)} ${Y(y + (h * (Math.floor(i / 5) + 0.5)) / 3)}) rotate(${turn})`} />
              ))}
            </g>
          )
        })}
      </g>
      {/* clipped, so nothing drives out over the kerb */}
      <g clipPath={`url(#golf-green-${hole.id})`}>
        {hole.movers?.map((m, k) => (
          <g key={k}>{bar(m.len, m.half ?? BAR, { bar: '#ffd23f', crab: '#e8452c', devil: '#d79a5b', trotro: ['#ff5a1f', '#1f9d55', '#ffd23f', '#e8291c'][k % 4], wall: k ? '#ffd23f' : '#e8291c', keeper: '#ff5a1f', snowball: '#fafdff' }[m.skin ?? 'bar'])}</g>
        ))}
      </g>
      <g>
        {hole.spinners?.map((s, k) => (
          <g key={k}>
            {Array.from({ length: s.arms }, (_, i) => (
              <g key={i} transform={`rotate(${i * 90})`}>{bar(s.len, s.half ?? BAR, { windmill: i ? '#fff7e8' : '#ff8a3c', flipper: '#ff3fb4', log: '#8a5a34' }[s.skin ?? 'windmill'])}</g>
            ))}
            <circle r={7} fill="#fff7e8" stroke="var(--ink)" strokeWidth={2.5} />
          </g>
        ))}
      </g>
    </g>
  )
}

/** The flag over the cup, drawn above the balls. */
export function Flag({ hole }: { hole: Hole }) {
  const x = X(hole.cup[0])
  const y = Y(hole.cup[1])
  return (
    <g pointerEvents="none">
      <line x1={x} y1={y} x2={x} y2={y - 46} stroke="var(--ink)" strokeWidth={3} />
      <path d={`M ${x} ${y - 46} l 24 7 l -24 7 z`} fill="var(--strike)" stroke="var(--ink)" strokeWidth={2} strokeLinejoin="round" />
    </g>
  )
}

/** A ball in a seat's colour, drawn at the origin. */
export function Ball({ seat }: { seat: 0 | 1 }) {
  const r = R * S
  return (
    <>
      <ellipse cx={2.5} cy={3.5} rx={r} ry={r * 0.9} fill="#000" opacity={0.35} />
      <circle r={r} fill={seat === 0 ? 'var(--lash)' : 'var(--seven)'} stroke="var(--ink)" strokeWidth={2} />
      <circle r={r} fill="url(#golf-gloss)" />
    </>
  )
}
