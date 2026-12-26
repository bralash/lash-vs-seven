import type { ReactNode } from 'react'
import { P, Weave } from '../components/crew/paper/folds'
import { BLUE, Disc, ORANGE } from './bits'

/*
 * The pictures on the cards, cut from paper like the crew: no outlines, light from the left. A card is
 * 300×420 and its picture is the top 318; the name goes below. Each picture comes in two parts: `far` is
 * the scenery, `near` is the thing itself, which also makes the shadow on a card nobody has found yet.
 */

export interface Art { far: ReactNode; near: ReactNode; /** the shadow, when the thing itself makes a poor one */ shade?: ReactNode }

/* ── Moment: four in a column, the last one just in ── */
const col = [58, 119, 180, 241]
const rows = [104, 161, 218, 275]
export const QUICK_FOUR: Art = {
  far: (
    <>
      <P d="M0 0H300V320H0Z" c="#1d4a3d" /><P d="M0 0H300V70L0 104Z" c="#24594a" />
      {/* light bursting from behind the last disc */}
      {Array.from({ length: 12 }, (_, i) => <path key={i} d="M0 0L-15 -260H15Z" fill="#ffd45c" opacity={i % 2 ? 0.3 : 0.5} transform={`translate(108 64) rotate(${i * 30 + 8})`} />)}
    </>
  ),
  near: (
    <g transform="rotate(-6 150 200)">
      <P d="M-30 68H330V360H-30Z" c="#fbeed3" /><P d="M-30 68H330V79H-30Z" c="#fffaf0" /><P d="M210 68H330V360H150Z" c="#f1dfbd" />
      {rows.map((y) => col.map((x) => <circle key={`${x}${y}`} cx={x} cy={y} r="23" fill="#4a3024" />))}
      {rows.slice(1).map((y) => <Disc key={y} x={119} y={y} r={24} c={ORANGE} />)}
      {rows.slice(1).map((y) => <Disc key={y} x={180} y={y} r={24} c={BLUE} />)}
      <Disc x={119} y={rows[0]} r={24} c={ORANGE} />
      {rows.map((y) => <circle key={y} cx="119" cy={y} r="27.5" fill="none" stroke="#ffc93c" strokeWidth="5" />)}
    </g>
  ),
  shade: <g transform="rotate(-6 150 200)">{rows.map((y) => <circle key={y} cx="150" cy={y + 6} r="27" />)}</g>,
}

/* ── Place: the white fort, late in the afternoon ── */
const Palm = ({ x, y, s = 1, flip }: { x: number; y: number; s?: number; flip?: boolean }) => (
  <g transform={`translate(${x} ${y}) scale(${flip ? -s : s} ${s})`}>
    <P d="M-5 0Q-4 -50 10 -92L16 -90Q6 -48 6 0Z" c="#8a5a36" /><P d="M0 0Q2 -50 13 -91L16 -90Q6 -48 6 0Z" c="#6b4326" />
    <P d="M13 -92L-34 -104L-46 -78L-22 -88Z" c="#3f9a62" /><P d="M13 -92L-12 -128L-38 -120L-10 -112Z" c="#57b377" /><P d="M13 -92L34 -130L58 -118L34 -112Z" c="#3f9a62" /><P d="M13 -92L56 -98L68 -70L44 -84Z" c="#2d7a4c" /><P d="M13 -92L4 -58L-14 -48L-6 -74Z" c="#2d7a4c" /><P d="M13 -92L32 -62L28 -44L18 -66Z" c="#246640" />
  </g>
)
export const FORT: Art = {
  far: (
    <>
      <P d="M0 0H300V320H0Z" c="#f9b36b" /><P d="M0 0H300V60L0 92Z" c="#f08c5f" /><P d="M0 92L300 60V108L0 140Z" c="#f5a063" />
      <circle cx="216" cy="122" r="46" fill="#ffe08a" /><path d="M216 76A46 46 0 0 1 216 168Z" fill="#ffd163" />
      <P d="M0 200H300V320H0Z" c="#2a86a8" /><P d="M0 200H300L190 226H60Z" c="#3f9fbd" /><P d="M178 200H254L232 262H200Z" c="#ffd98a" />
      <P d="M0 246L70 236L150 250L230 238L300 248V320H0Z" c="#1f7192" />
    </>
  ),
  near: (
    <>
      <Palm x={48} y={206} s={0.95} flip />
      {/* rock */}
      <P d="M18 236L42 196L110 186L206 192L238 236L150 252Z" c="#7a6a72" /><P d="M42 196L110 186L96 246L18 236Z" c="#94838a" /><P d="M206 192L238 236L176 250L160 190Z" c="#5e5059" />
      {/* the keep, then the long wall in front */}
      <P d="M92 88H128V150H92Z" c="#fff8ea" /><P d="M114 88H128V150H114Z" c="#dccbb4" /><P d="M86 90L110 62L134 90Z" c="#d5603f" /><P d="M110 62L134 90H110Z" c="#ad4630" />
      <P d="M128 118H196V160H128Z" c="#f3e5cf" /><P d="M122 120L136 98H188L202 120Z" c="#d5603f" /><P d="M170 98H188L202 120H176Z" c="#ad4630" />
      <P d="M48 146H214V202H48Z" c="#fff8ea" /><P d="M160 146H214V202H146Z" c="#e4d4bd" />
      {[52, 76, 100, 124, 148, 172, 196].map((x, i) => <P key={x} d={`M${x} 136h14v11h-14z`} c={i > 4 ? '#e4d4bd' : '#fff8ea'} />)}
      <P d="M36 142H66V206H36Z" c="#fffdf6" /><P d="M54 142H66V206H54Z" c="#dccbb4" /><P d="M196 142H228V206H196Z" c="#f3e5cf" /><P d="M214 142H228V206H214Z" c="#c9b59b" />
      {[84, 112, 168].map((x) => <P key={x} d={`M${x} 164h12v14h-12z`} c="#33507a" />)}<P d="M134 202V178Q143 166 152 178V202Z" c="#7b4a30" />{[104, 144, 164].map((x, i) => <P key={x} d={`M${x} ${i ? 128 : 104}h9v13h-9z`} c="#33507a" />)}
      {/* a fishing boat coming home */}
      <P d="M152 268L268 260L250 288H172Z" c="#c8402f" /><P d="M152 268L268 260L264 268L156 275Z" c="#f3c13a" /><P d="M210 280L254 277L250 288H206Z" c="#992c21" /><P d="M206 266L206 196L254 254Z" c="#fffaf0" /><P d="M206 196L254 254L222 260Z" c="#e2d3b8" /><P d="M203 192H207V268H203Z" c="#6b4326" />
      <P d="M130 292L176 286L262 288L292 296L210 304Z" c="#7cc4d6" />
    </>
  ),
}

/* ── Thing: the oware board ── */
const PITS = [65, 99, 133, 167, 201, 235]
const seeds = [[-6, -2], [5, -3], [0, 4], [-9, 4], [9, 4]]
const Pit = ({ x, y, n }: { x: number; y: number; n: number }) => (
  <g transform={`translate(${x} ${y})`}>
    <ellipse rx="14.5" ry="11" fill="#5b321c" /><path d="M-14.5 0A14.5 11 0 0 0 14.5 0A14.5 7 0 0 1 -14.5 0Z" fill="#a8683f" />
    {seeds.slice(0, n).map(([a, b]) => <g key={a} transform={`translate(${a} ${b})`}><circle r="5" fill="#c9d2c0" /><path d="M0-5A5 5 0 0 1 0 5Z" fill="#96a391" /></g>)}
  </g>
)
export const OWARE: Art = {
  far: (
    <>
      <P d="M0 0H300V320H0Z" c="#f0b98a" /><P d="M0 0H300L0 230Z" c="#f6c99f" />
      {/* Sankofa's round cousin, the sun on a compound wall */}
      <circle cx="150" cy="150" r="104" fill="#e39a66" /><circle cx="150" cy="150" r="78" fill="#eeb083" />
      <P d="M0 250H300V320H0Z" c="#b5673e" /><P d="M0 250H300L90 272Z" c="#c87b4e" />
    </>
  ),
  near: (
    <g transform="rotate(-5 150 190)">
      <ellipse cx="152" cy="272" rx="92" ry="11" fill="#5b2f1b" opacity=".35" />
      {/* a carved stand, a foot at each end */}
      <P d="M98 268H202L188 252H112Z" c="#7a4426" /><P d="M112 252H188L170 206H130Z" c="#96572f" /><P d="M150 206H170L188 252H150Z" c="#6d3b20" />
      <P d="M36 176L264 176L236 216H64Z" c="#8a4d2a" /><P d="M150 176H264L236 216H150Z" c="#6d3b20" />
      <P d="M46 118H254L276 178H24Z" c="#c98350" /><P d="M46 118H150V178H24Z" c="#d9966a" /><P d="M24 178H276L272 188H28Z" c="#5b321c" />
      <ellipse cx="41" cy="150" rx="5" ry="12" fill="#6d3b20" /><ellipse cx="259" cy="150" rx="5" ry="12" fill="#5b321c" />
      {PITS.map((x, i) => <Pit key={x} x={150 + (x - 150) * 0.94} y={136} n={[4, 5, 0, 3, 4, 1][i]} />)}
      {PITS.map((x, i) => <Pit key={x} x={x} y={163} n={[3, 0, 5, 4, 2, 4][i]} />)}
      <Weave x={78} y={196} w={144} cols={16} rows={2} h={6} c="#e8b04b" />
    </g>
  ),
}

/* ── Ghana: a trotro, full, with everybody's luggage on top ── */
const Wheel = ({ x }: { x: number }) => <g transform={`translate(${x} 256)`}><circle r="23" fill="#2a2430" /><circle r="11" fill="#d9d4cc" /><path d="M0-11A11 11 0 0 1 0 11Z" fill="#a7a09a" /></g>
export const TROTRO: Art = {
  far: (
    <>
      <P d="M0 0H300V320H0Z" c="#8fd0ea" /><P d="M0 0H300V40L0 150Z" c="#a8dcf0" />
      <circle cx="62" cy="66" r="26" fill="#ffd861" /><path d="M62 40A26 26 0 0 1 62 92Z" fill="#ffc531" />
      <P d="M0 196L60 150L128 190L206 140L300 186V270H0Z" c="#5fb07a" /><P d="M60 150L128 190L96 250H60Z" c="#4c9a68" /><P d="M206 140L300 186V260H220Z" c="#4c9a68" />
      <P d="M0 246H300V320H0Z" c="#d0714a" /><P d="M0 246H300L120 264Z" c="#e08a62" />
      {[20, 110, 200].map((x) => <P key={x} d={`M${x} 296h52l-6 8h-52z`} c="#fff1d6" />)}
    </>
  ),
  near: (
    <>
      <ellipse cx="152" cy="278" rx="124" ry="8" fill="#5a2413" opacity=".35" />
      {/* the load: a mattress, a yellow gallon, a Ghana-must-go bag, a basin */}
      <P d="M62 104H188V122H62Z" c="#ef8fae" /><P d="M130 104H188V122H120Z" c="#d56c90" /><P d="M74 66H118V104H74Z" c="#ffd23c" /><P d="M100 66H118V104H96Z" c="#e2a91b" /><P d="M82 58H98V67H82Z" c="#e2a91b" />
      <P d="M124 62L176 58L180 104H122Z" c="#f6f1e8" /><Weave x={124} y={64} w={52} cols={6} rows={4} h={10} c="#3d62c9" /><Weave x={128.3} y={64} w={52} cols={6} rows={4} h={10} c="#d2433a" /><P d="M136 60Q150 40 164 58L160 60Q150 48 141 61Z" c="#d2433a" />
      <P d="M188 98H238L228 122H198Z" c="#4aa7a0" /><P d="M214 98H238L228 122H212Z" c="#358882" />
      <P d="M44 120H236V128H44Z" c="#6d6470" />
      {/* the bus */}
      <P d="M30 138L42 126H222L252 176L276 188V256H30Z" c="#fff6e4" /><P d="M160 126H222L252 176L276 188V256H140Z" c="#eedfc4" />
      <P d="M30 196H276V226H30Z" c="#f6b820" /><P d="M150 196H276V226H146Z" c="#dd9a10" /><P d="M30 226H276V233H30Z" c="#2f8a55" /><P d="M30 189H262L276 196H30Z" c="#d2433a" />
      {[[44, 40], [90, 40], [136, 40]].map(([x, w]) => <g key={x}><P d={`M${x} 142h${w}v38h${-w}z`} c="#35566e" /><P d={`M${x} 142h${w}l${-w} 30z`} c="#5f8aa6" /></g>)}
      {/* passengers */}
      {[[64, '#7b4a30', '#d2433a'], [110, '#935c3c', '#2f8a55'], [156, '#613824', '#f6b820']].map(([x, skin, cloth]) => <g key={x as number}><path d={`M${+x - 12} 180Q${x} 162 ${+x + 12} 180Z`} fill={cloth as string} /><circle cx={x as number} cy="161" r="8.5" fill={skin as string} /></g>)}
      <P d="M188 142H218L240 180H188Z" c="#35566e" /><P d="M188 142H214L188 172Z" c="#5f8aa6" />
      <P d="M262 200H276V214H262Z" c="#fff3b8" /><P d="M258 240H284V252H258Z" c="#6d6470" /><P d="M22 240H40V252H22Z" c="#6d6470" />
      <text x="148" y="217.5" textAnchor="middle" fontSize="19" fontWeight="800" letterSpacing="-.3" fill="#3a1d0c">Sea Never Dry</text>
      <Wheel x={82} /><Wheel x={220} />
    </>
  ),
}

/* ── behind the queen mother: her stool's crescent and a gold sun ── */
export const YAA_BACK: Art = {
  far: (
    <>
      <P d="M0 0H300V320H0Z" c="#8e2f3f" /><P d="M0 0H300L0 300Z" c="#a63c4c" />
      {Array.from({ length: 16 }, (_, i) => <path key={i} d="M0 -96L-15 -150H15Z" fill={i % 2 ? '#f0b63a' : '#d8932a'} transform={`translate(150 160) rotate(${i * 22.5})`} />)}
      <circle cx="150" cy="160" r="98" fill="#f6c957" /><path d="M150 62A98 98 0 0 1 150 258Z" fill="#e9b03c" />
      <P d="M0 276H300V320H0Z" c="#6d2030" />
    </>
  ),
  near: null,
}

/* ── the two of you, one side each ── */
/** your wins on the left, theirs on the right */
export const rivalsBack = (w: number, l: number): Art => ({
  far: (
    <>
      <P d="M0 0H176L124 420H0Z" c="#ff9a6c" /><P d="M0 0H120L0 240Z" c="#ffb08a" /><P d="M176 0H300V420H124Z" c="#8fa2ff" /><P d="M300 60V420H200Z" c="#7a8df0" />
      <P d="M168 0H182L130 420H116Z" c="#fffaf0" />
      <text x="82" y="92" fontSize={w > 99 ? 50 : 76} fontWeight="800">{w}</text><text x="226" y="92" fontSize={l > 99 ? 50 : 76} fontWeight="800">{l}</text>
    </>
  ),
  near: null,
})
