import type { ReactNode } from 'react'
import { YAA } from '../../components/crew/paper/ghana'

/* One small picture per game (a 48×48 box): flat paper shapes on the game's colour, folded across
   the corner, with ink only where something really is a line. */

const W = '#fffaf0'
const K = '#1c1512'
const O = '#ff5a1f'
const B = '#2d5bff'
const Y = '#ffd23f'
const G = '#178a55'
const none = { fill: 'none', stroke: K }
const dot = (x: number, y: number, r: number, fill: string) => <circle key={`${x}-${y}`} cx={x} cy={y} r={r} fill={fill} />
const tile = (x: number, y: number, s: number, l: string, fill = W) => (
  <g key={`${x}-${y}`}>
    <rect x={x} y={y} width={s} height={s} rx="4" fill={fill} />
    <text x={x + s / 2} y={y + s * 0.74} textAnchor="middle" fontSize={s * 0.68} fontWeight="800" fill={K} stroke="none">{l}</text>
  </g>
)

export const ICONS: Record<string, { bg: string; art: ReactNode }> = {
  wordhunt: { bg: '#ffc531', art: <>{tile(7, 7, 16, 'H')}{tile(25, 7, 16, 'U')}{tile(25, 25, 16, 'N', O)}{tile(7, 25, 16, 'T')}</> },
  anagram: { bg: '#b9a5ff', art: <><path d="M12 15q12-13 24 0M36 9v7h-7M36 33q-12 13-24 0M12 39v-7h7" {...none} />{tile(6, 17, 14, 'A')}{tile(28, 17, 14, 'B', Y)}</> },
  battleword: { bg: '#8fd4ff', art: <>{tile(5, 17, 12, 'W', G)}{tile(18, 17, 12, 'O', Y)}{tile(31, 17, 12, 'W')}</> },
  hangman: { bg: '#ffa9c8', art: <><path d="M9 41h20M15 41V8h18v6" {...none} /><circle cx="33" cy="19" r="5" fill={W} /><path d="M33 24v9M33 27l-5 4M33 27l5 4M33 33l-4 6M33 33l4 6" {...none} /></> },
  spar: { bg: '#ffc531', art: <><rect x="8" y="12" width="18" height="26" rx="3" fill="#f3dfae" transform="rotate(-12 17 25)" /><rect x="22" y="11" width="18" height="26" rx="3" fill={W} transform="rotate(10 31 24)" /><path d="M31 29c-7-4-5-9-2.500-9q2 0 2.500 2 .5-2 2.500-2c2.500 0 4.500 5-2.500 9z" fill={O} strokeWidth="1.5" /></> },
  uno: { bg: '#ff7a5c', art: <><rect x="14" y="6" width="22" height="36" rx="4" fill={B} transform="rotate(12 25 24)" /><rect x="11" y="6" width="22" height="36" rx="4" fill={Y} /><ellipse cx="22" cy="24" rx="7" ry="11" fill={W} transform="rotate(22 22 24)" /><path d="M20 20l4-2v12" {...none} /></> },
  crossword: { bg: '#fff0c4', art: <><rect x="8" y="8" width="32" height="32" rx="4" fill={W} /><path d="M19 8v32M29 8v32M8 19h32M8 29h32" {...none} /><path d="M19 8h10v11H19zM8 29h11v11H8zM29 29h11v11H29z" fill={K} /></> },
  battleship: { bg: '#6fc3ff', art: <><path d="M7 27h34l-5 11H13z" fill={W} /><path d="M15 27v-8h16v8M22 19v-7h6v7M28 14h8" fill={O} /><path d="M5 42q5-4 9.500 0t9.500 0 9.500 0 9.500 0" {...none} /></> },
  tictactoe: { bg: '#ffa9c8', art: <><path d="M18 8v32M30 8v32M8 18h32M8 30h32" {...none} /><path d="M9 9l6 6M15 9l-6 6M33 33l6 6M39 33l-6 6" {...none} stroke={B} strokeWidth="3.5" /><circle cx="24" cy="24" r="3.5" {...none} stroke={O} strokeWidth="3.5" /></> },
  connect4: { bg: '#8fd4ff', art: <><rect x="6" y="9" width="36" height="31" rx="5" fill={B} />{dot(15, 18, 4, W)}{dot(24, 18, 4, W)}{dot(33, 18, 4, Y)}{dot(15, 31, 4, O)}{dot(24, 31, 4, Y)}{dot(33, 31, 4, O)}</> },
  chess: { bg: '#7fd0a8', art: <><path d="M15 34q0-10 6-14l-8 4q-5 0-5-4l8-11 2-5 5 4q13 3 12 18v8z" fill={W} /><rect x="11" y="34" width="27" height="7" rx="3" fill={W} />{dot(20, 15, 1.2, K)}</> },
  checkers: { bg: '#ff9a7c', art: <><path d="M8 27v6q0 6 16 6t16-6v-6" fill={K} /><ellipse cx="24" cy="27" rx="16" ry="6" fill={K} /><path d="M8 17v6q0 6 16 6t16-6v-6" fill={W} /><ellipse cx="24" cy="17" rx="16" ry="7" fill={W} /><path d="M18 19v-5l3 2 3-4 3 4 3-2v5z" fill={Y} strokeWidth="1.8" /></> },
  othello: { bg: '#7fd0a8', art: <><circle cx="24" cy="24" r="16" fill={W} /><path d="M24 8a16 16 0 0 1 0 32z" fill={K} /></> },
  oware: { bg: '#e0a878', art: <><rect x="4" y="13" width="40" height="23" rx="11" fill="#9a5b2e" />{[13, 24, 35].map((x) => <circle key={x} cx={x} cy="24.5" r="5" fill="#6e3d1b" />)}<g strokeWidth="1.5">{dot(12, 24, 2, Y)}{dot(15, 26, 2, W)}{dot(35, 24, 2, Y)}</g></> },
  ludo: { bg: '#fff0c4', art: <><rect x="7" y="7" width="34" height="34" rx="5" fill={W} /><path d="M7 20V12a5 5 0 0 1 5-5h8v13z" fill={O} /><path d="M28 7h8a5 5 0 0 1 5 5v8H28z" fill={G} /><path d="M28 28h13v8a5 5 0 0 1-5 5h-8z" fill={Y} /><path d="M7 28h13v13h-8a5 5 0 0 1-5-5z" fill={B} />{dot(24, 24, 3, K)}</> },
  quoridor: { bg: '#b9a5ff', art: <><circle cx="14" cy="14" r="6" fill={O} /><circle cx="34" cy="34" r="6" fill={B} /><path d="M8 27h20M30 8v14" {...none} strokeWidth="6" /></> },
  dots: { bg: '#8fd4ff', art: <><path d="M12 12h12v12H12z" fill={Y} /><path d="M24 24h12v12" {...none} />{[12, 24, 36].flatMap((x) => [12, 24, 36].map((y) => dot(x, y, 2.4, K)))}</> },
  sudoku: { bg: '#7fd0a8', art: <>{tile(7, 7, 16, '7')}{tile(25, 7, 16, '3', Y)}{tile(7, 25, 16, '1')}{tile(25, 25, 16, '9')}</> },
  memory: { bg: '#ff9a7c', art: <><rect x="6" y="11" width="17" height="26" rx="3" fill={B} /><path d="M11 18l7 12M18 18l-7 12" {...none} stroke={W} /><rect x="26" y="11" width="17" height="26" rx="3" fill={W} /><path d="M34.500 17l2 5 5 .5-4 3 1.500 5-4.500-3-4.500 3 1.500-5-4-3 5-.5z" fill={Y} strokeWidth="1.5" /></> },
  ampe: { bg: '#ffa9c8', art: <svg x="3" y="2" width="42" height="44" viewBox={YAA.headBox}>{YAA.head('win')}</svg> },
  dotrush: { bg: '#fff0c4', art: <><path d="M13 13h22v22H13z" {...none} stroke={O} strokeWidth="5" />{dot(13, 13, 5, O)}{dot(35, 13, 5, O)}{dot(13, 35, 5, O)}{dot(35, 35, 5, O)}{dot(24, 24, 4, B)}</> },
  ring: { bg: '#b9a5ff', art: <><circle cx="24" cy="25" r="14" {...none} strokeWidth="4" /><path d="M24 11V5" {...none} strokeWidth="4" />{dot(35, 14, 4.500, O)}<rect x="8" y="33" width="7" height="7" rx="1.5" fill={W} /></> },
  hoops: { bg: '#ffc531', art: <><rect x="9" y="6" width="30" height="20" rx="3" fill={W} /><path d="M19 21v-8h10v8" {...none} stroke={O} strokeWidth="2.5" /><path d="M16 24l3 13h10l3-13M20 24l7 13M28 24l-7 13" {...none} strokeWidth="1.6" /><path d="M14 24h20" {...none} stroke={O} strokeWidth="4" /><circle cx="37" cy="37" r="8" fill={O} /><path d="M29 37h16M37 29v16" {...none} strokeWidth="1.6" /></> },
  shootout: { bg: '#7fd0a8', art: <><path d="M7 38V11h34v27" {...none} strokeWidth="3.5" /><path d="M7 20h34M7 29h34M16 11v27M25 11v27M34 11v27" {...none} strokeWidth="1.2" /><circle cx="29" cy="34" r="8" fill={W} /><path d="M29 30l4 3-1.500 4.500h-5L25 33z" fill={K} strokeWidth="1" /></> },
  pong: { bg: '#ff9a7c', art: <><path d="M26 30l10 11" {...none} strokeWidth="7" /><circle cx="19" cy="21" r="13" fill={O} /><path d="M10 31l19-6" {...none} />{dot(38, 13, 4.500, W)}</> },
  pool: { bg: '#8fd4ff', art: <><circle cx="24" cy="24" r="17" fill={K} /><circle cx="24" cy="21" r="8" fill={W} /><text x="24" y="25.5" textAnchor="middle" fontSize="12" fontWeight="800" fill={K} stroke="none">8</text></> },
  dash: { bg: '#a9dcf5', art: <><path d="M5 43V33h17v10zM29 43V27h14v16z" fill={G} /><path d="M36 27V8" {...none} /><path d="M36 8l-12 4.500L36 17z" fill={Y} /><path d="M10 27c2-9 8-13 14-11" {...none} strokeDasharray="1 5" />{dot(12, 27, 5.500, O)}</> },
  football: { bg: '#7fd0a8', art: <><circle cx="16" cy="16" r="9" fill={B} /><circle cx="34" cy="32" r="8" fill={W} /><path d="M34 28l4 3-1.500 4.500h-5L30 31z" fill={K} strokeWidth="1" /><path d="M23 21l5 5" {...none} strokeDasharray="1 5" /></> },
  golf: { bg: '#ffc531', art: <><ellipse cx="24" cy="38" rx="17" ry="5" fill={G} /><path d="M27 38V7" {...none} /><path d="M27 8l13 5-13 6z" fill={O} />{dot(14, 35, 3.500, W)}</> },
}

/** what a 3D game's card carries: a little paper cube */
export const Mark3D = () => (
  <em className="home-3d">
    <svg viewBox="0 0 20 22" aria-hidden="true"><path d="M10 1l9 5-9 5-9-5z" fill="#a9beff" /><path d="M1 6l9 5v10l-9-5z" fill="#4a7af2" /><path d="M19 6l-9 5v10l9-5z" fill="#2a4fb8" /></svg>
    3D
  </em>
)

export function GameIcon({ slug }: { slug: string }) {
  const icon = ICONS[slug] ?? { bg: '#fff0c4', art: <circle cx="24" cy="24" r="12" fill={O} /> }
  return (
    <span className="home-icon" style={{ backgroundColor: icon.bg }} aria-hidden="true">
      <svg viewBox="0 0 48 48" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">{icon.art}</svg>
    </span>
  )
}
