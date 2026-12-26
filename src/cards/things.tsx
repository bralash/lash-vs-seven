import { P } from '../components/crew/paper/folds'
import type { Art } from './art'
import { BLUE, Disc, ORANGE, Rays, Star } from './bits'

/* Things you keep: one object, held up to the light. A tag has a hole at the top, so nothing goes there. */

/** a paper dart parked on deck */
const Jet = ({ x, y, c }: { x: number; y: number; c: [string, string] }) => <g transform={`translate(${x} ${y}) rotate(-24)`}><P d="M26 0L-14 -16L-6 0Z" c={c[0]} /><P d="M26 0L-14 16L-6 0Z" c={c[1]} /></g>
export const CARRIER: Art = {
  far: <><P d="M0 0H300V320H0Z" c="#8ad3dc" /><P d="M0 0H300L0 210Z" c="#a4dfe6" /><circle cx="150" cy="166" r="106" fill="#5bb8c6" /><path d="M150 60A106 106 0 0 1 150 272Z" fill="#4aa8b8" /></>,
  near: (
    <>
      <P d="M8 268L70 292L200 262L296 216L282 200L60 262Z" c="#e6f7f8" />
      {/* hull */}
      <P d="M18 214L46 270L78 284L276 206L290 154L78 236Z" c="#8593a3" /><P d="M78 236L290 154L276 206L78 284Z" c="#66727f" /><P d="M18 214L78 236V247L24 226Z" c="#c3ccd4" /><P d="M78 236L290 154L287 164L78 247Z" c="#aab5bf" />
      {/* deck */}
      <P d="M18 214L58 172L250 116L290 154L78 236Z" c="#3d4658" /><P d="M154 144L250 116L290 154L186 194Z" c="#333b4b" />
      <path d="M62 206L262 138" stroke="#ffd23c" strokeWidth="4.500" strokeDasharray="15 11" /><path d="M46 210L70 186" stroke="#fffaf0" strokeWidth="4" />
      <Jet x={112} y={174} c={['#fffaf0', '#cfd6dc']} /><Jet x={160} y={160} c={['#ff9a5c', '#de6a2c']} /><Jet x={152} y={196} c={['#fffaf0', '#cfd6dc']} />
      {/* the island */}
      <P d="M204 168V122L222 114L252 124V152L232 166Z" c="#fff8ea" /><P d="M222 120L252 124V152L222 168Z" c="#d8c9b2" /><P d="M204 122L222 114L252 124L226 132Z" c="#fffdf8" /><P d="M212 122V96L224 90L240 96V120L226 126Z" c="#fff8ea" /><P d="M226 100L240 96V120L226 126Z" c="#d8c9b2" /><P d="M207 134L222 140V147L207 141Z" c="#33507a" /><P d="M226 140L249 132V139L226 147Z" c="#24395a" /><P d="M224 92V62H228V92Z" c="#5b6675" /><P d="M228 62L252 69L228 77Z" c="#e2593a" />
    </>
  ),
}

export const KNIGHT: Art = {
  far: <><P d="M0 0H300V320H0Z" c="#efe4cd" /><path fill="#48a18c" d={Array.from({ length: 30 }, (_, i) => [i % 5, Math.floor(i / 5)]).filter(([a, b]) => (a + b) % 2 === 0).map(([a, b]) => `M${a * 60} ${b * 60 - 20}h60v60h-60z`).join('')} /><path d="M0 0H300L0 320Z" fill="#fff" opacity=".14" /></>,
  near: (
    <>
      <ellipse cx="152" cy="296" rx="92" ry="9" fill="#17131c" opacity=".35" />
      <P d="M70 296V278L88 262H214L232 278V296Z" c="#3f3d50" /><P d="M150 262H214L232 278V296H150Z" c="#211f2b" /><P d="M88 262H150V276H72Z" c="#6a687f" />
      <P d="M96 262L110 238H194L206 262Z" c="#4d4b60" /><P d="M156 238H194L206 262H156Z" c="#2a2836" />
      {/* chest, neck and mane */}
      <P d="M108 240L118 196L148 166L112 178L88 194L70 186L66 164L96 122L118 92L128 62L146 82L178 88L204 116L214 160L208 206L196 240Z" c="#4d4b60" />
      <P d="M146 82L178 88L204 116L214 160L208 206L196 240H158L176 196L172 150L158 112Z" c="#2a2836" /><P d="M178 88L204 116L186 128ZM204 116L214 160L190 160ZM214 160L208 206L188 194Z" c="#17151d" />
      <P d="M118 92L128 62L146 82L132 104Z" c="#6a687f" /><P d="M96 122L118 92L132 104L116 138L88 152L66 164Z" c="#7a7891" /><P d="M66 164L88 152L104 160L88 194L70 186Z" c="#5d5b72" /><P d="M116 138L132 104L158 112L150 144Z" c="#5d5b72" />
      <P d="M112 118L126 114L124 126L114 128Z" c="#ffd23c" /><circle cx="77" cy="170" r="3.500" fill="#17151d" /><P d="M84 184L104 174L108 178L88 190Z" c="#17151d" />
    </>
  ),
}

const falls: [number, number, number, 0 | 1][] = [[66, 196, 0, 0], [112, 214, 0, 1], [158, 192, 0, 0], [204, 220, 0, 1], [88, 256, 0, 1], [140, 262, 0, 0], [184, 272, 0, 0], [232, 260, 0, 1], [44, 284, 0, 0], [112, 300, 0, 0], [158, 308, 0, 1], [214, 306, 0, 0], [262, 300, 0, 0]]
export const RED_BAR: Art = {
  far: <><P d="M0 0H300V320H0Z" c="#ffcf5c" /><P d="M0 0H300L0 250Z" c="#ffdb80" /><Rays x={150} y={150} n={14} len={300} w={18} c="#fff3c4" o={0.6} turn={13} /></>,
  near: (
    <>
      <P d="M30 72H270V152H30Z" c="#fbeed3" /><P d="M190 72H270V152H160Z" c="#f1dfbd" /><P d="M30 72H270V78H30Z" c="#fffaf0" />
      {[66, 108, 150, 192, 234].map((x, i) => <g key={x}><circle cx={x} cy="116" r="17" fill="#4a3024" />{i % 2 ? <path d={`M${x - 17} 120A17 17 0 0 0 ${x + 17} 120Z`} fill={i === 1 ? '#4b66ea' : '#ff7a3d'} /> : null}</g>)}
      <P d="M16 60H32V170H16Z" c="#39a387" /><P d="M268 60H284V170H268Z" c="#23755f" />
      {falls.map(([x, y, , c]) => <Disc key={`${x}${y}`} x={x} y={y} r={18} c={c ? BLUE : ORANGE} />)}
      {/* pulled halfway out */}
      <g transform="rotate(-3 180 160)"><P d="M98 154H300V170H98Z" c="#f0573a" /><P d="M98 163H300V170H98Z" c="#bf3a22" /><P d="M98 154H300V157H98Z" c="#ff8a6c" /></g>
      <circle cx="86" cy="165" r="19" fill="#f0573a" /><path d="M86 146A19 19 0 0 1 86 184Z" fill="#bf3a22" /><circle cx="80" cy="158" r="5" fill="#ffb09a" />
    </>
  ),
}

/** a crinkled bottle top from above and in front */
const Top = ({ x, y, r, c, inside }: { x: number; y: number; r: number; c: [string, string, string]; inside?: boolean }) => {
  const f = 0.52, n = 21
  const at = (k: number, up: number, q: number) => { const a = (k / n) * Math.PI * 2; return `${(x + Math.cos(a) * r * q).toFixed(1)} ${(y + Math.sin(a) * r * q * f + up).toFixed(1)}` }
  return (
    <>
      {Array.from({ length: n }, (_, k) => <g key={k}><path d={`M${at(k, 0, 0.9)}L${at(k + 0.5, 0, 0.9)}L${at(k + 0.5, r * 0.3, 1.12)}L${at(k, r * 0.3, 1.02)}Z`} fill={c[1]} /><path d={`M${at(k + 0.5, 0, 0.9)}L${at(k + 1, 0, 0.9)}L${at(k + 1, r * 0.3, 1.02)}L${at(k + 0.5, r * 0.3, 1.12)}Z`} fill={c[2]} /></g>)}
      <ellipse cx={x} cy={y} rx={r * 0.92} ry={r * 0.92 * f} fill={c[0]} /><path d={`M${x} ${y - r * 0.92 * f}A${r * 0.92} ${r * 0.92 * f} 0 0 1 ${x} ${y + r * 0.92 * f}Z`} fill={c[1]} />
      {inside && <ellipse cx={x} cy={y} rx={r * 0.7} ry={r * 0.7 * f} fill="#fff3da" />}
    </>
  )
}
export const BOTTLE_KING: Art = {
  far: <><P d="M0 0H300V320H0Z" c="#2d5fc4" /><P d="M0 0H300L0 270Z" c="#3a6fd6" /><circle cx="150" cy="170" r="112" fill="#5b8bea" /><P d="M0 262H300V320H0Z" c="#1f4596" /></>,
  near: (
    <>
      <ellipse cx="150" cy="282" rx="112" ry="14" fill="#0d2456" opacity=".5" />
      <Top x={150} y={224} r={92} c={['#ff8a4d', '#ec6a2c', '#bb4715']} /><Top x={150} y={176} r={92} c={['#ffd75e', '#f0b52f', '#b97c14']} inside />
      <g transform="translate(0 44) scale(1 .74)"><P d="M112 196L102 156L128 174L150 144L172 174L198 156L188 196Z" c="#e2503a" /><P d="M150 144L172 174L198 156L188 196H150Z" c="#b43523" /></g>
      <Star x={54} y={104} r={15} c={['#fff3c4', '#ffd23c']} turn={10} /><Star x={244} y={96} r={19} c={['#fff3c4', '#ffd23c']} turn={-12} /><Star x={214} y={72} r={9} c={['#fff3c4', '#ffd23c']} />
    </>
  ),
}
