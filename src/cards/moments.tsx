import { P } from '../components/crew/paper/folds'
import type { Art } from './art'
import { Ball, BLUE, Disc, Floor, ORANGE, Piece, Rays, Seed, Tea } from './bits'

/* Things you did: one instant each, close up. */

const FULL = ['OBBOBO', 'BOOBOB', 'OBOOBB', 'BOBBOO', 'OBOBBO']
export const LAST_SLOT: Art = {
  far: <><P d="M0 0H300V320H0Z" c="#26306b" /><P d="M0 0H300V60L0 190Z" c="#303c80" /><P d="M128 0H214L188 130H152Z" c="#ffdf7a" /><P d="M171 0H214L188 130H171Z" c="#f7c94f" /></>,
  near: (
    <>
      <P d="M18 104H34V330H18Z" c="#39a387" /><P d="M266 104H282V330H266Z" c="#23755f" /><circle cx="26" cy="98" r="10" fill="#f0573a" /><circle cx="274" cy="98" r="10" fill="#c23c24" />
      <P d="M32 110H268V330H32Z" c="#fbeed3" /><P d="M32 110H268V117H32Z" c="#fffaf0" /><P d="M190 117H268V330H150Z" c="#f1dfbd" />
      {FULL.map((row, j) => [...row].map((q, i) => {
        const x = 51 + i * 39.6, y = 141 + j * 38
        return j === 0 && i === 3 ? <g key="gap"><circle cx={x} cy={y} r="17" fill="#4a3024" /><circle cx={x} cy={y} r="20.5" fill="none" stroke="#ffc93c" strokeWidth="5" /></g> : <Disc key={`${i}${j}`} x={x} y={y} r={17} c={q === 'O' ? ORANGE : BLUE} />
      }))}
      <Disc x={169.8} y={66} r={21} c={ORANGE} />
    </>
  ),
  shade: <><path fillRule="evenodd" d="M18 104H282V330H18ZM152.800 141a17 17 0 1 0 34 0a17 17 0 1 0 -34 0Z" /><circle cx="169.800" cy="66" r="21" /></>,
}

/** a king, standing on 0,0 */
const King = ({ c }: { c: [string, string, string] }) => (
  <>
    <P d="M-38 0V-14L-30 -24H30L38 -14V0Z" c={c[1]} /><P d="M0 -24H30L38 -14V0H0Z" c={c[2]} /><P d="M-30 -24H0V-14H-38Z" c={c[0]} />
    <P d="M-22 -24Q-14 -70 -16 -102H16Q14 -70 22 -24Z" c={c[1]} /><P d="M4 -102H16Q14 -70 22 -24H8Z" c={c[2]} /><P d="M-22 -24Q-14 -70 -16 -102H-8Q-8 -60 -12 -24Z" c={c[0]} />
    <P d="M-26 -102H26L20 -114H-20Z" c={c[0]} /><P d="M2 -102H26L20 -114H2Z" c={c[2]} />
    <P d="M-17 -114L-27 -150H27L17 -114Z" c={c[1]} /><P d="M3 -114L6 -150H27L17 -114Z" c={c[2]} /><P d="M-27 -150L0 -162L27 -150Z" c={c[0]} />
    <P d="M-5 -160H5V-169H14V-178H5V-188H-5V-178H-14V-169H-5Z" c={c[0]} />
  </>
)
export const QUICK_MATE: Art = {
  far: <><P d="M0 0H300V320H0Z" c="#5a3a78" /><P d="M0 0H300L0 200Z" c="#6d4a8e" /><Rays x={152} y={236} n={16} len={300} w={22} c="#ffb26b" o={0.32} turn={6} /><Floor y={206} h={114} a="#f3ead6" b="#37917c" /></>,
  near: (
    <>
      <Tea x={234} y={212} s={0.92} />
      <ellipse cx="128" cy="288" rx="88" ry="10" fill="#173f35" opacity=".4" />
      <g transform="translate(196 286) rotate(-62)"><King c={['#5b5a70', '#3b394c', '#25232f']} /></g>
      {/* the knock that did it */}
      {[[-34, 62, 216], [-8, 92, 178], [18, 136, 158]].map(([r, x, y]) => <path key={r} d="M-4 0L0 -26L4 0Z" fill="#ffd45c" transform={`translate(${x} ${y - 26}) rotate(${r})`} />)}
    </>
  ),
}

export const QUEENLESS: Art = {
  far: <><P d="M0 0H300V320H0Z" c="#2f7f74" /><P d="M0 0H300L0 260Z" c="#3a9184" /><circle cx="150" cy="150" r="118" fill="#f7cf62" /><path d="M150 32A118 118 0 0 1 150 268Z" fill="#edb944" /><P d="M0 262H300V320H0Z" c="#1f5a53" /></>,
  near: (
    <>
      <ellipse cx="150" cy="300" rx="82" ry="9" fill="#10332f" opacity=".45" />
      <P d="M84 300V280L100 266H200L216 280V300Z" c="#efe0c4" /><P d="M150 266H200L216 280V300H150Z" c="#cdb893" /><P d="M100 266H150V280H84Z" c="#fffaf0" />
      <P d="M108 266Q130 226 128 194H172Q170 226 192 266Z" c="#f6ead2" /><P d="M154 194H172Q170 226 192 266H160Z" c="#cdb893" /><P d="M108 266Q130 226 128 194H140Q140 230 128 266Z" c="#fffdf6" />
      <P d="M112 196H188L178 182H122Z" c="#fffdf6" /><P d="M152 196H188L178 182H152Z" c="#d9c6a3" />
      <P d="M150 92L190 108L204 142L188 174L150 184L112 174L96 142L110 108Z" c="#f6ead2" /><P d="M150 92L190 108L204 142L188 174L150 184Z" c="#d9c6a3" /><P d="M150 92L110 108L96 142L128 136Z" c="#fffdf6" />
      {/* somebody else's crown, slipping over one side */}
      <g transform="rotate(9 150 104)">
        <P d="M84 124L70 44L108 78L126 30L150 72L174 30L192 78L230 44L216 124Z" c="#d8433a" /><P d="M150 72L174 30L192 78L230 44L216 124H150Z" c="#ad2d2a" />
        <P d="M84 104H216L213 126H87Z" c="#ffd75e" /><P d="M150 104H216L213 126H150Z" c="#eab13a" />
        {[70, 126, 174, 230].map((x, i) => <circle key={x} cx={x} cy={i % 3 ? 27 : 41} r="8.5" fill={i > 1 ? '#eab13a' : '#ffd75e'} />)}{[106, 150, 194].map((x) => <P key={x} d={`M${x} 107l8 8l-8 8l-8 -8z`} c="#4b66ea" />)}
      </g>
    </>
  ),
}

/* a net of seeds, hauled in at sunset */
const NET = 'M150 74L176 96Q236 150 232 208Q226 268 150 272Q74 268 68 208Q64 150 124 96Z'
const CATCH = [[150, 108], [128, 128], [152, 134], [176, 128], [106, 152], [130, 156], [156, 160], [182, 154], [202, 160], [88, 180], [112, 182], [138, 184], [164, 186], [190, 182], [214, 186], [84, 208], [106, 210], [130, 212], [156, 214], [182, 210], [206, 212], [94, 234], [118, 238], [144, 242], [170, 240], [196, 234], [126, 260], [152, 264], [176, 258]]
export const BIG_HAUL: Art = {
  far: <><P d="M0 0H300V320H0Z" c="#f3a63f" /><P d="M0 0H300L0 280Z" c="#f9b957" /><Rays x={150} y={180} n={14} len={320} w={20} c="#fff0b0" o={0.5} turn={12} /><P d="M0 246H300V320H0Z" c="#1f7f86" /><P d="M0 246H300L180 268H40Z" c="#35979d" /></>,
  near: (
    <>
      <path d={NET} fill="#7a4a26" />
      {CATCH.map(([x, y]) => <Seed key={`${x}${y}`} x={x} y={y} r={14} />)}
      <clipPath id="haul-net"><path d={NET} /></clipPath>
      <path clipPath="url(#haul-net)" d={Array.from({ length: 13 }, (_, i) => `M${-60 + i * 34} 60L${100 + i * 34} 290M${360 - i * 34} 60L${200 - i * 34} 290`).join('')} stroke="#5a2f14" strokeWidth="3" fill="none" />
      <path d={NET} fill="none" stroke="#5a2f14" strokeWidth="5" strokeLinejoin="round" />
      {/* the rope, and the knot */}
      <P d="M145 0H157V74H145Z" c="#f3e3b8" /><P d="M152 0H157V74H152Z" c="#cfb87f" />{[8, 24, 40, 56].map((y) => <P key={y} d={`M145 ${y + 6}L157 ${y}V${y + 4}L145 ${y + 10}Z`} c="#a98f55" />)}<P d="M136 72L142 64H160L166 72L160 88H142Z" c="#e2503a" /><P d="M151 64H160L166 72L160 88H151Z" c="#b43523" />
      {/* the ones that got away, and the water running off */}
      <Seed x={52} y={236} r={12} /><Seed x={250} y={226} r={12} />{[[104, 282], [150, 288], [196, 280]].map(([x, y]) => <path key={x} d={`M${x} ${y}q8 14 0 18q-8 -4 0 -18z`} fill="#e6fbf8" />)}
      <ellipse cx="150" cy="306" rx="70" ry="6" fill="#8fd3d2" />
    </>
  ),
  shade: <><path d={NET} /><P d="M145 0H157V74H145ZM136 72L142 64H160L166 72L160 88H142Z" c="#000" /></>,
}

const Pan = ({ x, y, n }: { x: number; y: number; n: number }) => (
  <g transform={`translate(${x} ${y})`}>
    <path d="M0 0L-40 82M0 0L40 82" stroke="#8a5a1c" strokeWidth="3" />
    {[[-16, 74], [0, 70], [16, 74], [-8, 60], [8, 60], [0, 46]].slice(0, n).map(([a, b]) => <Seed key={`${a}${b}`} x={a} y={b} r={9.500} />)}
    <P d="M-46 80H46Q36 112 0 112T-46 80Z" c="#d99a4e" /><P d="M0 80H46Q36 112 0 112Z" c="#b57631" /><P d="M-46 80H46L44 87H-44Z" c="#f0bb76" />
  </g>
)
export const NAIL_BITER: Art = {
  far: <><P d="M0 0H300V320H0Z" c="#1f6f86" /><P d="M0 0H300L0 230Z" c="#2a8199" /><P d="M0 272H300V320H0Z" c="#14505f" /><circle cx="150" cy="120" r="92" fill="#3795ab" /></>,
  near: (
    <>
      <P d="M96 300L112 282H188L204 300Z" c="#f2c14e" /><P d="M150 282H188L204 300H150Z" c="#c8922a" />
      <P d="M143 78H157V284H143Z" c="#f2c14e" /><P d="M150 78H157V284H150Z" c="#c8922a" />
      <g transform="rotate(9 150 80)"><P d="M62 74L150 68L238 74V84L150 92L62 84Z" c="#ffd873" /><P d="M150 80H238V84L150 92L62 84V80Z" c="#d49d33" /></g>
      <circle cx="150" cy="78" r="13" fill="#fff0bf" /><path d="M150 65A13 13 0 0 1 150 91Z" fill="#e4b04a" /><P d="M150 40L156 66H144Z" c="#ffd873" />
      <Pan x={65} y={66} n={5} /><Pan x={235} y={94} n={6} />
    </>
  ),
}

export const SHUTOUT: Art = {
  far: <><P d="M0 0H300V320H0Z" c="#a9dfe8" /><P d="M0 0H300L0 180Z" c="#c1eaf0" /><P d="M0 176L80 128L160 170L240 120L300 158V240H0Z" c="#7cc08a" /><P d="M80 128L160 170L130 230H80ZM240 120L300 158V230H250Z" c="#63aa74" /><Floor y={216} h={104} a="#f3ead6" b="#54433a" /></>,
  near: (
    <>
      <ellipse cx="152" cy="256" rx="136" ry="12" fill="#2b1d16" opacity=".35" />
      {[[52, 6], [101, 4], [150, 7], [199, 4], [248, 6]].map(([x, n]) => Array.from({ length: n }, (_, k) => <Piece key={`${x}${k}`} x={x} y={236 - k * 20} r={27} h={19} c={ORANGE} />))}
      <P d="M147 40H152V116H147Z" c="#6b4326" /><P d="M152 42L214 58L152 76Z" c="#ffd23c" /><P d="M152 59H214L152 76Z" c="#e8ac1c" />
      {/* what's left of the attack */}
      <Piece x={66} y={284} r={26} h={13} c={BLUE} /><g transform="rotate(-38 232 280)"><Piece x={232} y={280} r={26} h={13} c={BLUE} /></g><Piece x={150} y={298} r={26} h={13} c={BLUE} />
    </>
  ),
}

export const TRIPLE_JUMP: Art = {
  far: <><P d="M0 0H300V320H0Z" c="#d9487a" /><P d="M0 0H300L0 230Z" c="#e65f8d" /><Rays x={252} y={60} n={12} len={330} w={20} c="#ffc3d3" o={0.35} turn={4} /><Floor y={176} h={144} a="#ffe9d6" b="#7a2347" n={5} rows={4} /></>,
  near: (
    <>
      {[[66, 270, 31], [146, 224, 26], [216, 188, 22]].map(([x, y, r]) => <Piece key={x} x={x} y={y} r={r} h={r * 0.45} c={BLUE} />)}
      {/* where it's been */}
      <path d="M14 292Q52 150 112 250Q142 118 188 204Q208 84 246 82" fill="none" stroke="#fff6e6" strokeWidth="7" strokeDasharray="1 14" strokeLinecap="round" />
      <g transform="rotate(-18 244 78)"><Piece x={244} y={70} r={34} h={17} c={ORANGE} /></g>
    </>
  ),
}

/** a grey ship from the side, waterline at 0 */
const Ship = ({ x, y, s, flag }: { x: number; y: number; s: number; flag: string }) => (
  <g transform={`translate(${x} ${y}) scale(${s})`}>
    <P d="M-2 -86H2V-40H-2Z" c="#5b6675" /><P d="M2 -86L34 -78L2 -68Z" c={flag} />
    <P d="M-30 -48H22V-24H-30Z" c="#fff8ea" /><P d="M0 -48H22V-24H0Z" c="#dccbb4" /><P d="M-14 -64H12V-46H-14Z" c="#f3e5cf" /><P d="M24 -56H40V-24H24Z" c="#e2593a" /><P d="M32 -56H40V-24H32Z" c="#b43f27" />{[-22, -8, 6].map((q) => <P key={q} d={`M${q} -42h8v8h-8z`} c="#33507a" />)}
    <P d="M-72 -28H76L60 6H-54Z" c="#8c99a8" /><P d="M4 -28H76L60 6H-4Z" c="#6a7685" /><P d="M-72 -28H76L73 -20H-68Z" c="#c3ccd4" />
    <P d="M-60 -32L-84 -40L-83 -44L-46 -38V-28H-60Z" c="#5b6675" />
  </g>
)
/** a shell landing in the sea */
const Splash = ({ x, y, s = 1 }: { x: number; y: number; s?: number }) => (
  <g transform={`translate(${x} ${y}) scale(${s})`}>
    <path d="M-14 0Q-10 -34 -30 -52Q-8 -48 -5 -26Q-8 -62 0 -88Q8 -62 5 -26Q8 -48 30 -52Q10 -34 14 0Z" fill="#fff" /><path d="M0 0V-88Q8 -62 5 -26Q8 -48 30 -52Q10 -34 14 0Z" fill="#c5e6ef" />
    {[[-20, -72, 4], [18, -78, 5], [-34, -36, 3.5], [36, -34, 4]].map(([a, b, r]) => <circle key={a} cx={a} cy={b} r={r} fill="#fff" />)}
    <ellipse cx="0" cy="0" rx="30" ry="7" fill="#e3f5f9" />
  </g>
)
export const UNTOUCHED: Art = {
  far: <><P d="M0 0H300V320H0Z" c="#ffe1a0" /><P d="M0 0H300L0 130Z" c="#ffecbd" /><circle cx="78" cy="70" r="30" fill="#ff9d5c" /><path d="M78 40A30 30 0 0 1 78 100Z" fill="#f5813f" /><P d="M0 138H300V320H0Z" c="#2c93b5" /><P d="M0 138H300L170 166H40Z" c="#47abc9" /></>,
  near: (
    <>
      <Splash x={44} y={166} s={0.7} /><Ship x={208} y={156} s={0.62} flag="#ffd23c" /><P d="M0 166L90 158L190 170L300 160V330H0Z" c="#2486a8" />
      <Splash x={262} y={222} s={0.95} /><Ship x={98} y={222} s={0.86} flag="#e2593a" /><P d="M0 230L110 220L200 234L300 222V330H0Z" c="#1d7796" />
      <Splash x={38} y={304} s={1.1} /><Ship x={186} y={296} s={1.08} flag="#2f9a5c" /><P d="M0 304L90 294L200 308L300 296V330H0Z" c="#17637e" />
    </>
  ),
  shade: <><Ship x={208} y={156} s={0.62} flag="#000" /><Ship x={98} y={222} s={0.86} flag="#000" /><Ship x={186} y={296} s={1.08} flag="#000" /></>,
}

/** black smoke climbing, wider as it goes */
const Smoke = ({ x, y, flip }: { x: number; y: number; flip?: boolean }) => (
  <g transform={`translate(${x} ${y}) scale(${flip ? -1 : 1} 1)`}>
    {[[0, -6, 11], [-5, -26, 15], [6, -46, 19], [-8, -72, 24], [10, -98, 29], [-14, -126, 34], [20, -150, 36], [-22, -172, 40], [14, -204, 46]].map(([a, b, r], i) => <Ball key={b} x={a} y={b} r={r} c={i % 2 ? ['#54405f', '#3f2f4b'] : ['#483653', '#352740']} />)}
  </g>
)
export const LAST_SHIP: Art = {
  far: <><P d="M0 0H300V320H0Z" c="#3a2a4e" /><P d="M0 96H300V240H0Z" c="#8c3a4c" /><P d="M0 150H300V240H0Z" c="#d9613f" /><circle cx="150" cy="206" r="44" fill="#ffb84d" /><path d="M150 162A44 44 0 0 1 150 250Z" fill="#f79a35" /><Smoke x={52} y={204} /><Smoke x={254} y={200} flip /><P d="M0 208H300V320H0Z" c="#24435e" /><path d="M112 208H188L236 320H64Z" fill="#e08a4a" opacity=".55" /></>,
  near: (
    <>
      {/* two that didn't make it */}
      <P d="M30 226L52 168L74 178L82 226Z" c="#8c99a8" /><P d="M52 168L74 178L82 226H58Z" c="#66727f" /><P d="M30 226L36 210H79L82 226Z" c="#b43f27" /><P d="M222 224L238 186L276 172L280 224Z" c="#8c99a8" /><P d="M256 180L276 172L280 224H254Z" c="#66727f" /><P d="M222 224L228 210H279L280 224Z" c="#b43f27" /><P d="M14 228L50 220L96 228L60 234ZM208 226L250 218L296 226L250 233Z" c="#6f93a8" />
      <Ship x={148} y={272} s={1.15} flag="#ffd23c" />
      <P d="M0 284L80 272L160 284L230 272L300 282V330H0Z" c="#183249" /><P d="M60 280L160 284L230 274L250 280L170 294Z" c="#4f7892" />
    </>
  ),
  shade: <Ship x={148} y={272} s={1.15} flag="#000" />,
}
