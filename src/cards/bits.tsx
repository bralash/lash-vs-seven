import { P } from '../components/crew/paper/folds'

/* Small pieces shared by the pictures. Everything is lit from the left: the first colour is the lit side. */

export type Two = [lit: string, shade: string]

/** a circle folded down the middle */
export const Ball = ({ x, y, r, c }: { x: number; y: number; r: number; c: Two }) => <><circle cx={x} cy={y} r={r} fill={c[0]} /><path d={`M${x} ${y - r}A${r} ${r} 0 0 1 ${x} ${y + r}Z`} fill={c[1]} /></>

/** a twelve-sided disc, folded down the middle */
export const Disc = ({ x, y, r, c }: { x: number; y: number; r: number; c: [string, string, string] }) => {
  const pts = (k: number, half?: boolean) => Array.from({ length: 12 }, (_, i) => (i * Math.PI) / 6 - Math.PI / 2 + 0.26).filter((a) => !half || Math.cos(a) > -0.01).map((a) => `${(x + Math.cos(a) * r * k).toFixed(1)},${(y + Math.sin(a) * r * k).toFixed(1)}`).join(' ')
  return <><polygon points={pts(1)} fill={c[0]} /><polygon points={pts(1, true)} fill={c[1]} /><polygon points={pts(0.62)} fill={c[2]} /><polygon points={pts(0.62, true)} fill={c[0]} /></>
}
export const ORANGE: [string, string, string] = ['#ff7a3d', '#e35a20', '#ffa06b']
export const BLUE: [string, string, string] = ['#4b66ea', '#3248c4', '#7f95ff']

/** a draughts piece lying flat, seen from above and in front */
export const Piece = ({ x, y, r = 24, h = 11, c }: { x: number; y: number; r?: number; h?: number; c: [string, string, string] }) => {
  const f = r * 0.42
  return (
    <>
      <path d={`M${x - r} ${y}V${y + h}A${r} ${f} 0 0 0 ${x + r} ${y + h}V${y}Z`} fill={c[0]} /><path d={`M${x} ${y}V${y + h + f}A${r} ${f} 0 0 0 ${x + r} ${y + h}V${y}Z`} fill={c[1]} />
      <ellipse cx={x} cy={y} rx={r} ry={f} fill={c[2]} /><path d={`M${x} ${y - f}A${r} ${f} 0 0 1 ${x} ${y + f}Z`} fill={c[0]} /><ellipse cx={x} cy={y} rx={r * 0.58} ry={f * 0.58} fill={c[1]} opacity=".45" />
    </>
  )
}

/** an oware seed */
export const Seed = ({ x, y, r = 8 }: { x: number; y: number; r?: number }) => <Ball x={x} y={y} r={r} c={['#d5dccb', '#a0ac99']} />

/** light bursting from a point */
export const Rays = ({ x, y, n = 12, len = 280, w = 15, c, o = 0.5, turn = 0 }: { x: number; y: number; n?: number; len?: number; w?: number; c: string; o?: number; turn?: number }) => (
  <>{Array.from({ length: n }, (_, i) => <path key={i} d={`M0 0L${-w} ${-len}H${w}Z`} fill={c} opacity={i % 2 ? o * 0.6 : o} transform={`translate(${x} ${y}) rotate(${(i * 360) / n + turn})`} />)}</>
)

/** a five-pointed star, folded along every point */
export const Star = ({ x, y, r, c, turn = 0 }: { x: number; y: number; r: number; c: Two; turn?: number }) => (
  <g transform={`translate(${x} ${y}) rotate(${turn}) scale(${r})`}>
    {[0, 1, 2, 3, 4].map((i) => <g key={i} transform={`rotate(${i * 72})`}><path d="M0 0V-1L-.23-.31Z" fill={c[0]} /><path d="M0 0V-1L.23-.31Z" fill={c[1]} /></g>)}
  </g>
)

/** a leaning chessboard floor, two colours, going away from you */
export const Floor = ({ y, h, a, b, n = 6, rows = 4 }: { y: number; h: number; a: string; b: string; n?: number; rows?: number }) => {
  const row = (k: number) => y + h * (k / rows) ** 1.5
  const at = (k: number, i: number) => 150 + (i - n / 2) * (300 / n) * (0.75 + 0.85 * ((row(k) - y) / h))
  return <><P d={`M-40 ${y}H340V${y + h}H-40Z`} c={a} /><path fill={b} d={Array.from({ length: rows * (n + 4) }, (_, q) => [Math.floor(q / (n + 4)), (q % (n + 4)) - 2]).filter(([k, i]) => (k + i) % 2 === 0).map(([k, i]) => `M${at(k, i)} ${row(k)}L${at(k, i + 1)} ${row(k)}L${at(k + 1, i + 1)} ${row(k + 1)}L${at(k + 1, i)} ${row(k + 1)}Z`).join('')} /></>
}

/** a cup of tea on its saucer; x, y is the middle of the saucer */
export const Tea = ({ x, y, s = 1 }: { x: number; y: number; s?: number }) => (
  <g transform={`translate(${x} ${y}) scale(${s})`}>
    <ellipse cx="0" cy="4" rx="40" ry="10" fill="#d8cbb6" /><ellipse cx="0" cy="0" rx="40" ry="10" fill="#fffaf0" /><path d="M0 -10A40 10 0 0 1 0 10Z" fill="#e9dcc6" />
    <path d="M22 -34Q46 -38 42 -20Q38 -6 16 -10" fill="none" stroke="#e2d3b8" strokeWidth="6" />
    <P d="M-28 -42H28Q26 -4 10 0H-10Q-26 -4 -28 -42Z" c="#fffaf0" /><P d="M0 -42H28Q26 -4 10 0H0Z" c="#e2d3b8" /><ellipse cx="0" cy="-42" rx="28" ry="7" fill="#fffdf8" /><ellipse cx="0" cy="-41" rx="23" ry="5" fill="#8a3f1c" />
    {[-10, 8].map((q, i) => <path key={q} d={`M${q} -54q-10 -14 0 -26t0 -26q12 12 3 26t0 26z`} fill="#fff" opacity={0.6 - i * 0.15} />)}
  </g>
)
