import type { ReactNode } from 'react'
import { ANANSOPS, YAA } from '../../components/crew/paper/ghana'
import { Hand, Limb, P, Weave } from '../../components/crew/paper/kit'
import { OPS, OPS_SHADES as Z } from '../../components/crew/paper/ops'

/*
 * The pictures on the three big cards: our own characters, folded out of paper like everywhere else
 * (components/crew/paper), caught in the middle of the game. Each is a 300×300 sheet sitting on the
 * card's bottom edge; the bottom of the drawing runs off it.
 */

const CREAM = '#fffaf0'
const SHADE = '#d3c8b0'

const Scene = ({ children }: { children: ReactNode }) => <svg className="home-scene" viewBox="0 0 300 300" aria-hidden="true">{children}</svg>

/** small folded stars that twinkle */
const Stars = ({ at, c }: { at: [number, number, number][]; c: string }) => (
  <g className="home-twinkle" fill={c}>
    {at.map(([x, y, s]) => <path key={`${x}-${y}`} d={`M${x} ${y - s}L${x + s * 0.28} ${y - s * 0.28}L${x + s} ${y}L${x + s * 0.28} ${y + s * 0.28}L${x} ${y + s}L${x - s * 0.28} ${y + s * 0.28}L${x - s} ${y}L${x - s * 0.28} ${y - s * 0.28}Z`} />)}
  </g>
)

const Knight = () => (
  <>
    <P d="M-22 34L-12 14L-6 2L-20 8L-28-2L-12-18L-8-30L0-22L10-24L20-6L18 16L24 34Z" c={Z[2]} /><P d="M10-24L20-6L18 16L24 34H4L8 8L0-22Z" c={Z[4]} /><P d="M-28 34H28V46H-28Z" c={Z[3]} /><P d="M4 34H28V46H4Z" c={Z[5]} />
    <circle cx="-7" cy="-10" r="2.6" fill={Z[0]} />
  </>
)
const Pawn = ({ children }: { children?: ReactNode }) => (
  <>
    <P d="M-9-14H9L15 16H-15Z" c={CREAM} /><P d="M1-14H9L15 16H1Z" c={SHADE} /><P d="M-20 14H20V25H-20Z" c={CREAM} /><P d="M1 14H20V25H1Z" c={SHADE} />
    <Hand x={0} y={-24} r={14} lit={CREAM} shade={SHADE} />
    {children}
  </>
)

/** Ops at the far side of the board, your knight in her hand and one worried pawn left */
export function ChessScene() {
  const row = (y: number) => (y - 236) / 64
  const x = (i: number, y: number) => 150 + (i - 4) * (31 + row(y) * 13)
  const ys = [236, 250, 269, 300]
  return (
    <Scene>
      <P d="M150 6L292 252H8Z" c="#1a7157" /><P d="M150 62L238 214H62Z" c="#12604a" />
      <Stars c="#ffd23f" at={[[258, 66, 11], [36, 176, 7], [244, 158, 6]]} />
      <g transform="translate(0 -12)">
        <P d="M112 184H188L214 262H86Z" c={Z[4]} /><P d="M112 184H130L110 262H86Z" c={Z[3]} /><P d="M188 184L214 262H188L172 184Z" c={Z[6]} />
        <P d="M150 198L126 187V213ZM150 198L174 187V213Z" c="#ff5a1f" /><P d="M174 187V213L150 198Z" c="#cf4313" />
        {/* one arm on the table, the other showing you what she's taken */}
        <Limb at={[[186, 204], [228, 226], [196, 246]]} w={20} lit={Z[4]} shade={Z[6]} /><Hand x={192} y={244} r={13} lit={CREAM} shade={SHADE} />
        <g className="home-lift">
          <Limb at={[[116, 204], [64, 214], [50, 158]]} w={20} lit={Z[2]} shade={Z[4]} />
          <g transform="translate(46 104) rotate(-10)"><Knight /></g>
          <Hand x={48} y={148} r={15} lit={CREAM} shade={SHADE} />
        </g>
        <g className="home-bob">{OPS.head('smug')}</g>
      </g>
      {/* the board, coming towards you */}
      {ys.slice(1).map((y2, r) => Array.from({ length: 8 }, (_, i) => (
        <polygon key={`${r}${i}`} fill={(r + i) % 2 ? '#2b8f6d' : i > 4 ? '#f1e6cb' : '#fff3d8'} points={`${x(i, ys[r])},${ys[r]} ${x(i + 1, ys[r])},${ys[r]} ${x(i + 1, y2)},${y2} ${x(i, y2)},${y2}`} />
      )))}
      <ellipse cx="96" cy="277" rx="44" ry="6" fill="#0c3f31" opacity=".45" />
      <g transform="translate(96 264) rotate(-84) scale(1.05)"><Pawn /></g>
      <ellipse cx="212" cy="291" rx="30" ry="5" fill="#0c3f31" opacity=".45" />
      <g className="home-shake">
        <g transform="translate(212 262) scale(1.15)">
          <Pawn><rect x="-7" y="-29" width="4" height="9" rx="2" fill={Z[6]} /><rect x="3" y="-29" width="4" height="9" rx="2" fill={Z[6]} /><path d="M-4-15q4-4 8 0" fill="none" stroke={Z[6]} strokeWidth="2.5" strokeLinecap="round" /></Pawn>
          <path className="home-drip" d="M20-38q-6 9 0 12q6-3 0-12z" fill="#9fdcf5" />
        </g>
      </g>
    </Scene>
  )
}

const SKIN = ['#935c3c', '#7b4a30', '#613824'] as const
const GOLD = '#f3b83a'

/** Yaa Asantewops in the air, hands up, one foot out */
export function AmpeScene() {
  const r = YAA.shades
  return (
    <Scene>
      <g fill="#ffb7d0">{Array.from({ length: 9 }, (_, i) => <path key={i} d="M136 22L150-6L164 22L157 130H143Z" transform={`rotate(${i * 22.5 - 90} 150 160)`} />)}<circle cx="150" cy="160" r="104" /></g>
      <ellipse className="home-shade" cx="150" cy="290" rx="64" ry="7" fill="#b84d74" opacity=".5" />
      <Stars c="#fff6e2" at={[[36, 66, 10], [272, 210, 8], [30, 222, 6]]} />
      <g className="home-jump">
        <g transform="translate(25.5 14) scale(.83)">
          <Limb at={[[132, 262], [116, 290], [138, 314]]} w={20} lit={SKIN[0]} shade={SKIN[2]} /><P d="M118 328L128 306L148 310L152 328Z" c="#ff5a1f" /><P d="M134 328L140 308L148 310L152 328Z" c="#cf4313" />
          <Limb at={[[170, 260], [212, 276], [250, 252]]} w={20} lit={SKIN[1]} shade={SKIN[2]} /><P d="M240 246L258 234L278 252L268 266Z" c="#ff5a1f" /><P d="M258 234L278 252L268 266L262 250Z" c="#cf4313" />
          <g className="home-clap-l"><Limb at={[[122, 190], [70, 186], [46, 132]]} w={20} lit={SKIN[0]} shade={SKIN[2]} /><Hand x={44} y={122} r={16} lit={SKIN[0]} shade={SKIN[1]} /></g>
          <g className="home-clap-r"><Limb at={[[178, 190], [230, 186], [254, 132]]} w={20} lit={SKIN[1]} shade={SKIN[2]} /><Hand x={256} y={122} r={16} lit={SKIN[0]} shade={SKIN[1]} /></g>
          <P d="M118 174H182L220 268L186 262L150 272L114 262L80 268Z" c={r[3]} /><P d="M118 174H134L112 262L80 268Z" c={r[2]} /><P d="M182 174L220 268L186 262L168 174Z" c={r[5]} />
          <P d="M98 224H202L210 246H90Z" c={GOLD} /><Weave x={94} y={224} w={112} cols={9} rows={2} h={11} c="#2c7d4d" />
          <P d="M124 174H176L164 190L150 196L136 190Z" c={SKIN[1]} /><path d="M126 178Q150 202 174 178" fill="none" stroke={GOLD} strokeWidth="8" strokeDasharray="7 3" />
          {YAA.head('win')}
        </g>
      </g>
    </Scene>
  )
}

const RED = '#d8392b'
const INK = '#241a16'
const SUIT = {
  heart: 'M0 7L-8-1L-5-7L0-4L5-7L8-1Z', diamond: 'M0-9L7 0L0 9L-7 0Z', spade: 'M0-8L8 1L4 5L1 3L3 8H-3L-1 3L-4 5L-8 1Z', club: 'M0-8L4-4L3-1L8 0L6 5L1 3L3 8H-3L-1 3L-6 5L-8 0L-3-1L-4-4Z',
}
/** a playing card, folded down the middle; its middle is at 0,0 */
const PlayingCard = ({ rank, suit }: { rank: string; suit: keyof typeof SUIT }) => {
  const c = suit === 'heart' || suit === 'diamond' ? RED : INK
  return (
    <>
      <P d="M-29-43H29V43H-29Z" c={CREAM} /><P d="M29-43V43H-29Z" c="#f0e7d4" />
      <text x="-16" y="-20" textAnchor="middle" fontSize="22" fontWeight="800" letterSpacing="-1" fill={c}>{rank}</text>
      <path d={SUIT[suit]} transform="translate(-16 -6) scale(.9)" fill={c} /><path d={SUIT[suit]} transform="translate(7 16) scale(1.9)" fill={c} />
    </>
  )
}

/** Anansops with a hand he likes far too much, and one more card up a leg */
export function SparScene() {
  const hand: [string, keyof typeof SUIT][] = [['9', 'club'], ['Q', 'heart'], ['6', 'spade'], ['K', 'club'], ['8', 'diamond']]
  return (
    <Scene>
      <g transform="translate(0 4)"><circle cx="150" cy="146" r="132" fill="#ffd05c" />{Array.from({ length: 8 }, (_, i) => <ellipse key={i} cx="150" cy="60" rx="24" ry="34" fill="#ffbd2e" transform={`rotate(${i * 45} 150 146)`} />)}</g>
      <Stars c="#fff6e2" at={[[34, 72, 10], [270, 60, 7], [22, 262, 7]]} />
      <g transform="translate(0 6)">
        <g className="crew-legs home-card-up"><g transform="translate(249 128) rotate(12) scale(.8)"><PlayingCard rank="7" suit="spade" /></g></g>
        {ANANSOPS.body('smug')}
        <g className="home-sly">{ANANSOPS.head('smug')}</g>
      </g>
      <g className="home-swing">
        {hand.map(([rank, suit], i) => <g key={rank} transform={`rotate(${(i - 2) * 15} 150 372) translate(150 248)`}><PlayingCard rank={rank} suit={suit} /></g>)}
        <Hand x={112} y={286} r={15} lit={ANANSOPS.shades[2]} shade={ANANSOPS.shades[3]} /><Hand x={190} y={286} r={15} lit={ANANSOPS.shades[3]} shade={ANANSOPS.shades[4]} />
      </g>
    </Scene>
  )
}
