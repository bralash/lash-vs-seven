import type { CSSProperties } from 'react'
import { P } from '../components/crew/paper/folds'

/* Folded-paper pieces for the ultimates of the free robots and Ghops (match/Ultimates.tsx). */

/** where the pips sit on each face of a die, on a 3×3 grid */
export const PIPS: Record<number, [number, number][]> = {
  1: [[1, 1]],
  2: [[0, 0], [2, 2]],
  3: [[0, 0], [1, 1], [2, 2]],
  4: [[0, 0], [2, 0], [0, 2], [2, 2]],
  5: [[0, 0], [2, 0], [1, 1], [0, 2], [2, 2]],
  6: [[0, 0], [2, 0], [0, 1], [2, 1], [0, 2], [2, 2]],
}
/** the six sides, folded round a cube: which number, how it's turned, and its paper */
const SIDES: [number, string, string][] = [
  [6, 'rotateY(0deg)', '#f5ead0'],
  [1, 'rotateY(180deg)', '#e6d3a8'],
  [3, 'rotateY(90deg)', '#cbb27d'],
  [4, 'rotateY(-90deg)', '#d9c596'],
  [2, 'rotateX(90deg)', '#fffdf5'],
  [5, 'rotateX(-90deg)', '#a58c5a'],
]
/** Die's giant die: a real cube, so it tumbles properly; it comes to rest with the six to you. */
export function CubeArt({ size }: { size: number }) {
  return (
    <span className="ult__cube" style={{ width: size, height: size } as CSSProperties}>
      {SIDES.map(([n, turn, c]) => (
        <svg key={n} viewBox="0 0 60 60" style={{ background: c, transform: `${turn} translateZ(${size / 2 - 0.5}px)` }}>
          {PIPS[n].map(([x, y], i) => <circle key={i} cx={15 + x * 15} cy={15 + y * 15} r="5.6" fill={n === 1 ? '#c8402f' : '#3b2e18'} />)}
        </svg>
      ))}
    </span>
  )
}

/** Bot's fist, flying to the right with its rocket lit (a 130×70 box). */
export function RocketFistArt({ width }: { width: number }) {
  return (
    <svg viewBox="0 0 130 70" width={width} height={width * (70 / 130)} aria-hidden="true">
      <g className="ult__flame">
        <P d="M42 18L4 35L42 52Z" c="#f08a2c" /><P d="M42 25L18 35L42 45Z" c="#ffd54a" />
      </g>
      <P d="M40 16H62V54H40Z" c="#22638d" /><P d="M40 16H62V28H40Z" c="#2f83b5" /><P d="M58 11H70V59H58Z" c="#b9e4f6" /><P d="M58 40H70V59H58Z" c="#7ec8ea" />
      <P d="M70 13L84 6H112L124 17V54L112 64H82L70 56Z" c="#47a5d6" /><P d="M70 13L84 6H112L124 17L110 20H84Z" c="#7ec8ea" /><P d="M124 44V54L112 64H82L70 56V48L96 54Z" c="#2f83b5" />
      {/* four knuckles, and the thumb folded across them */}
      <P d="M108 20H124V30H108ZM110 32H126V42H110ZM108 44H123V53H108Z" c="#b9e4f6" /><P d="M108 27H124V30H108ZM110 39H126V42H110ZM108 50H123V53H108Z" c="#2f83b5" />
      <P d="M78 28L102 24L106 34L98 41H80Z" c="#b9e4f6" /><P d="M79 36L105 32L106 34L98 41H80Z" c="#7ec8ea" />
    </svg>
  )
}

/** The burst where the fist lands. */
export function BurstArt({ size }: { size: number }) {
  const star = (r: number, dip: number) => Array.from({ length: 24 }, (_, i) => {
    const a = (i / 24) * Math.PI * 2, d = i % 2 ? r * dip : r * (i % 4 ? 0.86 : 1)
    return `${(Math.cos(a) * d).toFixed(1)} ${(Math.sin(a) * d).toFixed(1)}`
  }).join('L')
  return (
    <svg viewBox="-50 -50 100 100" width={size} height={size} aria-hidden="true">
      <P d={`M${star(50, 0.62)}Z`} c="#e4572e" /><P d={`M${star(39, 0.64)}Z`} c="#ffd54a" /><P d={`M${star(24, 0.66)}Z`} c="#fffaf0" />
    </svg>
  )
}

/** Ghops' smoke canister (a 30×54 box). */
export function CanisterArt({ size }: { size: number }) {
  return (
    <svg viewBox="0 0 30 54" width={size} height={size * 1.8} aria-hidden="true">
      <P d="M9 0H21V8H9Z" c="#85835f" /><P d="M20 2L28 8L26 24L22 23V9Z" c="#aeab86" />
      <P d="M4 8H26V52H4Z" c="#646447" /><P d="M4 8H12V52H4Z" c="#85835f" /><P d="M21 8H26V52H21Z" c="#494a34" />
      <P d="M4 22H26V31H4Z" c="#f4f1e2" /><P d="M21 22H26V31H21Z" c="#d9d5b9" />
    </svg>
  )
}

/** One puff of paper smoke. */
export function PuffArt({ tone }: { tone: number }) {
  const [lit, main, shade] = [['#fbfaf4', '#e4e2d8', '#c9c7bb'], ['#eceae0', '#d3d1c5', '#b5b3a6'], ['#dedcd0', '#c2c0b3', '#a3a194']][tone % 3]
  return (
    <svg viewBox="0 0 100 100" aria-hidden="true">
      <P d="M50 4L76 12L94 34L96 60L80 86L52 96L24 88L6 66L6 36L24 12Z" c={main} />
      <P d="M50 4L24 12L6 36L30 44L56 26Z" c={lit} /><P d="M96 60L80 86L52 96L58 74L78 62Z" c={shade} />
    </svg>
  )
}
