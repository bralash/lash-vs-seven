import { P } from '../components/crew/paper/folds'
import type { Art } from './art'
import { Ball, Rays } from './bits'

/* What stands behind each of the crew; they come in front of it themselves. */

/** Bot waves hello: a front door, wide open */
export const BOT_BACK: Art = {
  near: null,
  far: <><P d="M0 0H300V320H0Z" c="#ffc24a" /><P d="M0 0H300L0 300Z" c="#ffd06d" /><P d="M52 24H248V292H52Z" c="#fffaf0" /><P d="M66 38H234V292H66Z" c="#f5835e" /><P d="M66 38L150 60V292H66Z" c="#ff9f7c" /><path d="M150 292V60L234 38V292Z" fill="#e06a46" /><Rays x={150} y={180} n={18} len={122} w={9} c="#ffe9c9" o={0.75} /><P d="M0 286H300V320H0Z" c="#c98a2a" /><P d="M34 296H266L286 320H14Z" c="#2c7d4d" /></>,
}
/** Cyclops sees you: one enormous eye */
export const CYCLOPS_BACK: Art = {
  near: null,
  far: <><P d="M0 0H300V320H0Z" c="#24706b" /><P d="M0 0H300L0 280Z" c="#2d827c" />{Array.from({ length: 9 }, (_, i) => <path key={i} d="M-9 -128L0 -176L9 -128Z" fill="#a9e0c8" transform={`translate(150 168) rotate(${(i - 4) * 19})`} />)}<P d="M-6 160Q150 6 306 160Q150 314 -6 160Z" c="#f4fbf2" /><P d="M150 83Q250 90 306 160Q150 314 150 237Z" c="#d3eadd" /><circle cx="150" cy="160" r="76" fill="#ffd257" /><path d="M150 84A76 76 0 0 1 150 236Z" fill="#f0b52f" /><circle cx="150" cy="160" r="48" fill="#1b2f3a" /><P d="M0 288H300V320H0Z" c="#174f4b" /></>,
}
const Dice = ({ x, y, s, r, n }: { x: number; y: number; s: number; r: number; n: number }) => <g transform={`translate(${x} ${y}) rotate(${r}) scale(${s})`}><P d="M-22 -18H22V26H-22Z" c="#fffaf0" /><P d="M-22 -18L-10 -30H34L22 -18Z" c="#ffffff" /><P d="M22 -18L34 -30V14L22 26Z" c="#d8cbb6" />{[[0, 4], [-11, -7], [11, 15], [11, -7], [-11, 15]].slice(n === 1 ? 0 : 1, n === 1 ? 1 : n + 1).map(([a, b]) => <circle key={`${a}${b}`} cx={a} cy={b} r="4.500" fill="#c2392f" />)}</g>
/** Die never knows either: a green table and everything still in the air */
export const DIE_BACK: Art = {
  near: null,
  far: <><P d="M0 0H300V320H0Z" c="#2a2350" /><P d="M0 0H300L0 270Z" c="#342b62" /><circle cx="150" cy="150" r="120" fill="#4a3d88" /><P d="M0 268H300V320H0Z" c="#2f8a5c" /><P d="M0 268H300L100 288H0Z" c="#3da06d" /><Dice x={54} y={82} s={0.95} r={-22} n={4} /><Dice x={236} y={64} s={0.8} r={24} n={2} /><Dice x={256} y={164} s={1.05} r={-14} n={1} /><Dice x={42} y={188} s={0.8} r={30} n={2} /><Dice x={150} y={48} s={0.6} r={8} n={1} /></>,
}
/** Opstimus gives the speech at sunrise, on an empty road */
export const PRIME_BACK: Art = {
  near: null,
  far: <><P d="M0 0H300V320H0Z" c="#ff8f5a" /><P d="M0 0H300V70L0 110Z" c="#e8604e" /><P d="M0 110L300 70V130L0 170Z" c="#f5784f" /><Ball x={150} y={188} r={82} c={['#ffe28a', '#ffcf5c']} /><P d="M0 218L54 150L98 200L132 176L180 214L236 142L300 206V250H0Z" c="#7a3b63" /><P d="M54 150L98 200L80 240H54ZM236 142L300 206V250H244Z" c="#5e2b4e" /><P d="M0 232H300V320H0Z" c="#c4623c" /><P d="M126 232H174L262 320H38Z" c="#3b3346" />{[[238, 5, 12], [258, 8, 18], [286, 12, 26]].map(([y, w, h]) => <P key={y} d={`M${150 - w / 2} ${y}h${w}l${w * 0.3} ${h}h${-w * 1.6}z`} c="#ffe9c9" />)}</>,
}
