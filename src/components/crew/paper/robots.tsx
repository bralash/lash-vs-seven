import { useContext, useId } from 'react'
import { heart, Pulling, star } from './faces'
import { Hand, Legs, Limb, P, PaperFace, type Mood, type PaperCharacter, type Shades } from './kit'

/* Bot, Cyclops, Die and Opstimus. */

/* ── Bot: all boxes, always waving ── */
const B: Shades = ['#eefaff', '#b9e4f6', '#7ec8ea', '#47a5d6', '#2f83b5', '#22638d', '#123a57']
export const BOT: PaperCharacter = {
  id: 'bot', name: 'Bot', bg: '#e2f1f7', shades: B, shadow: 84, headBox: '64 32 172 172',
  hat: [150, 78, 100], torso: { d: 'M92 198H208L218 296H82Z', at: [150, 200], w: 30, hem: 292 },
  back: <><P d="M42 32H258V248H42Z" c="#bfe0ee" /><P d="M66 56H234V224H66Z" c="#e2f1f7" /><P d="M84 74H216V206H84Z" c="#bfe0ee" /></>,
  body: (_, on) => (
    <>
      <Legs gap={25} w={22} c={[B[4], B[5]]} shoe={[B[3], B[4]]} />
      <Limb at={[[98, 212], [62, 236], [84, 270]]} w={18} lit={B[2]} shade={B[4]} />
      <Hand x={88} y={274} r={13} lit={B[1]} shade={B[2]} />
      <g className="crew-chest">
        <P d="M138 180h24v20h-24z" c={B[5]} />
        <P d="M92 198H208L218 296H82Z" c={B[3]} /><P d="M92 198H110L102 296H82Z" c={B[2]} /><P d="M208 198L218 296H190L184 198Z" c={B[4]} />
        <P d="M116 214H184V258H116Z" c={B[0]} /><P d="M150 214H184V258H150Z" c={B[1]} />
        <circle cx="132" cy="236" r="6" fill={B[2]} /><circle cx="150" cy="236" r="6" fill={B[3]} /><circle cx="168" cy="236" r="6" fill={B[5]} />
        <P d="M108 272h84v7h-84z" c={B[4]} />
        {on?.clothes}
      </g>
      <g className="crew-hail">
        <Limb at={[[204, 214], [244, 218], [250, 172]]} w={18} lit={B[3]} shade={B[5]} />
        <P d="M236 168L230 138L242 146L244 156H256L258 146L270 138L264 168Z" c={B[1]} /><P d="M250 156H256L258 146L270 138L264 168H250Z" c={B[2]} />
      </g>
    </>
  ),
  head: (mood) => (
    <>
      <P d="M146 46h8v30h-8z" c={B[5]} /><g className="crew-bulb"><Hand x={150} y={42} r={10} lit={B[1]} shade={B[2]} /></g>
      <P d="M70 112h16v36H70z" c={B[4]} /><P d="M214 112h16v36h-16z" c={B[5]} />
      <P d="M84 86L98 72H202L216 86V172L202 186H98L84 172Z" c={B[3]} /><P d="M98 72H202L216 86H84Z" c={B[1]} /><P d="M216 86V172L202 186V98Z" c={B[4]} /><P d="M84 172L98 186H202L216 172Z" c={B[5]} />
      <P d="M98 98H202V168H98Z" c={B[0]} /><P d="M150 98H202V168H150Z" c="#d9f1fb" />
      <PaperFace x={150} y={128} gap={27} dark={B[6]} brow={B[5]} mouth={B[6]} mouthY={27} mood={mood} calm />
    </>
  ),
}

/* ── Cyclops: a raincoat with one enormous eye looking out ── */
const C: Shades = ['#fff3f6', '#fbd0dd', '#f4a7bf', '#e67f9f', '#c95c81', '#9f4164', '#4a1730']

function OneEye({ mood }: { mood: Mood }) {
  const id = useId()
  const arc = { fill: 'none', stroke: C[0], strokeWidth: 9, strokeLinecap: 'round', strokeLinejoin: 'round' } as const
  const pulling = useContext(Pulling)
  const eyes = pulling?.eyes ?? { idle: 'pill', smug: 'half', shock: 'small', win: 'happy', sulk: 'sad', ouch: 'squint' }[mood]
  if (eyes === 'happy' || eyes === 'wink') return <path d="M122 126Q150 88 178 126" {...arc} />
  if (eyes === 'shut') return <path d="M122 116Q150 148 178 116" {...arc} />
  if (eyes === 'heart') return <path className="crew-beat" transform="translate(150 120)" d={heart(33)} fill="#ff5c86" stroke={C[0]} strokeWidth="5" strokeLinejoin="round" />
  if (eyes === 'star') return <path className="crew-beat" transform="translate(150 120)" d={star(38)} fill="#ffc531" />
  if (eyes === 'squint') return <path d="M130 98L168 118L130 138" {...arc} />
  const small = eyes === 'small' || eyes === 'wide' ? 0.55 : 1
  // cross: the lid comes down at a slant
  const cross = pulling?.cheeks === 'hot'
  return (
    <>
      <clipPath id={id}><circle cx="150" cy="118" r="35" /></clipPath>
      <circle cx="150" cy="118" r="35" fill="#fff" />
      <g clipPath={`url(#${id})`}>
        <g transform={eyes === 'up' ? 'translate(9 -12)' : undefined}><g className={eyes === 'side' ? 'crew-glance' : 'crew-gaze crew-gaze--big'}><circle cx="150" cy="118" r={21 * small} fill={C[4]} /><circle cx="150" cy="118" r={12 * small} fill={C[6]} /><circle cx="157" cy="110" r="5" fill="#fff" /></g></g>
        {!cross && (eyes === 'half' || eyes === 'line') && <P d={eyes === 'line' ? 'M110 78H190V113H110ZM110 126H190V160H110Z' : 'M110 78H190V113H110Z'} c={C[2]} />}
        {cross && <P d="M110 78H190V96L150 118L110 96Z" c={C[4]} />}
        {eyes === 'sad' && <P d="M110 78H190V124L110 106Z" c={C[2]} />}
        <rect className="crew-blink" x="112" y="82" width="76" height="74" fill={C[2]} />
      </g>
    </>
  )
}
/** she sulks in tears; other sad faces bring their own */
function Tear({ mood }: { mood: Mood }) {
  const pulling = useContext(Pulling)
  return mood === 'sulk' && !pulling ? <path className="crew-tear" d="M150 150q-8 12 0 16q8-4 0-16z" fill="#fff" /> : null
}
export const CYCLOPS: PaperCharacter = {
  id: 'cyclops', name: 'Cyclops', bg: '#faeaee', shades: C, shadow: 96, headBox: '76 40 148 148',
  hat: [150, 68, 86], torso: { d: 'M94 180L150 160L206 180L226 280H74Z', at: [150, 196], w: 34, hem: 276 },
  back: <><ellipse cx="150" cy="140" rx="138" ry="86" fill="#f3cfd9" /><ellipse cx="150" cy="140" rx="108" ry="64" fill="#faeaee" /><ellipse cx="150" cy="140" rx="86" ry="48" fill="#f3cfd9" /></>,
  body: (_, on) => (
    <>
      <Legs gap={20} w={24} top={296} c={[C[5], C[5]]} shoe={[C[4], C[5]]} />
      <g className="crew-chest">
        <P d="M150 150L208 184L240 312L196 322L150 314L104 322L60 312L92 184Z" c={C[3]} />
        <P d="M92 184L122 166L104 322L60 312Z" c={C[2]} /><P d="M92 184L104 176L78 316L60 312Z" c={C[1]} /><P d="M208 184L178 166L196 322L240 312Z" c={C[4]} />
        <P d="M150 178L156 314L144 314Z" c={C[5]} />
        <circle cx="136" cy="222" r="5" fill={C[0]} /><circle cx="134" cy="252" r="5" fill={C[0]} /><circle cx="132" cy="282" r="5" fill={C[0]} />
        <P d="M96 176L150 192L204 176L196 206L150 214L104 206Z" c={C[1]} /><P d="M150 192L204 176L196 206L150 214Z" c={C[2]} />
        {on?.clothes}
        {/* arms tucked in the sleeves, hands meeting */}
        <Limb at={[[92, 212], [92, 256], [140, 266]]} w={24} lit={C[1]} shade={C[2]} /><Limb at={[[208, 212], [208, 256], [160, 266]]} w={24} lit={C[3]} shade={C[4]} />
        <Hand x={143} y={266} lit={C[0]} shade={C[1]} /><Hand x={158} y={266} lit={C[0]} shade={C[1]} />
      </g>
    </>
  ),
  head: (mood) => (
    <>
      <P d="M158 26L198 74L212 128L190 178L150 192L110 178L88 128L102 74Z" c={C[3]} />
      <P d="M158 26L102 74L88 128L110 178L118 90Z" c={C[1]} /><P d="M158 26L118 90L150 72L182 90Z" c={C[2]} /><P d="M158 26L198 74L212 128L190 178L182 90Z" c={C[4]} />
      <P d="M150 68L186 84L196 120L184 158L150 170L116 158L104 120L114 84Z" c={C[5]} />
      <OneEye mood={mood} />
      <Tear mood={mood} />
    </>
  ),
}

/* ── Die: a pair of dice, the white one balanced on the red one ── */
const D: Shades = ['#fffdf5', '#f5ead0', '#e6d3a8', '#cbb27d', '#a58c5a', '#7d6840', '#3b2e18']
const dot = (x: number, y: number, rx: number, ry: number, r = 0) => <ellipse key={`${x},${y}`} cx={x} cy={y} rx={rx} ry={ry} fill={D[5]} transform={`rotate(${r} ${x} ${y})`} />
const R = ['#ffb3a3', '#f27a64', '#dd4f3e', '#b8382c', '#8d2620']
export const DIE: PaperCharacter = {
  id: 'die', name: 'Die', bg: '#f6e9df', shades: D, shadow: 78, headBox: '58 58 184 184',
  hat: [146, 98, 88], hand: [D[0], D[2]], torso: { d: 'M92 222H182L210 198V288L182 314H92Z', at: [138, 236], w: 24, hem: 312, badge: [164, 266] },
  back: <><P d="M150 6L286 142L150 278L14 142Z" c="#efcfc2" /><P d="M150 42L250 142L150 242L50 142Z" c="#f6e9df" /><P d="M150 66L226 142L150 218L74 142Z" c="#efcfc2" /></>,
  body: (mood, on) => (
    <>
      <P d="M102 306H128V336H94V326Z" c={R[3]} /><P d="M150 306H176L190 324V336H150Z" c={R[4]} />
      {mood === 'win'
        ? <><Limb at={[[98, 250], [58, 238], [46, 190]]} w={18} lit={R[1]} shade={R[2]} /><Hand x={45} y={182} r={13} lit={D[0]} shade={D[2]} /></>
        : <><Limb at={[[98, 246], [64, 262], [72, 296]]} w={18} lit={R[1]} shade={R[2]} /><Hand x={74} y={300} r={13} lit={D[0]} shade={D[2]} /></>}
      <P d="M92 222H182V314H92Z" c={R[2]} /><P d="M92 314L182 222V314Z" c="#cf4434" /><P d="M182 222L210 198V288L182 314Z" c={R[4]} />
      {[[112, 250], [162, 250], [137, 272], [112, 294], [162, 294]].map(([x, y]) => <circle key={x + y * 9} cx={x} cy={y} r="7" fill={D[0]} />)}
      {[[191, 246], [201, 264]].map(([x, y]) => <ellipse key={x} cx={x} cy={y} rx="3.5" ry="7" fill={R[0]} transform={`rotate(8 ${x} ${y})`} />)}
      {on?.clothes}
      <g className="crew-hail"><Limb at={[[200, 236], [242, 240], [252, 196]]} w={18} lit={R[2]} shade={R[4]} /><Hand x={253} y={187} r={13} lit={D[0]} shade={D[2]} /></g>
    </>
  ),
  head: (mood) => (
    <g className="crew-tip">
      <P d="M72 106H192V230H72Z" c={D[0]} /><P d="M72 106L106 74H228L192 106Z" c={D[1]} /><P d="M192 106L228 74V196L192 230Z" c={D[3]} />
      <P d="M72 230L192 106V230Z" c="#fbf4e2" />
      {[[108, 92], [150, 90], [192, 88]].map(([x, y]) => dot(x, y, 9, 4.5))}
      {[[203, 124], [210, 152], [217, 178]].map(([x, y]) => dot(x, y, 4.5, 9, 8))}
      <PaperFace x={132} y={156} gap={28} dark={D[6]} brow={D[5]} mouth={D[6]} mouthY={38} mood={mood} calm s={1.1} />
    </g>
  ),
}

/* ── Opstimus: a lorry that stood up ── */
const O: Shades = ['#eef0fb', '#c3c9ee', '#949edb', '#5f6cc0', '#4450a0', '#323b7c', '#191d44']
export const OPSTIMUS: PaperCharacter = {
  id: 'opstimus', name: 'Opstimus', bg: '#e7e9f5', shades: O, shadow: 116, headBox: '74 24 152 152',
  hat: [150, 62, 84], torso: { d: 'M76 158H224L212 268H88Z', at: [150, 168], w: 30, hem: 266 },
  back: <><P d="M150 4L272 74V214L150 284L28 214V74Z" c="#c8cdea" /><P d="M150 34L246 89V199L150 254L54 199V89Z" c="#e7e9f5" /></>,
  body: (mood, on) => (
    <>
      {[84, 216].map((x) => <g key={x}><circle cx={x} cy="288" r="22" fill={O[6]} /><circle cx={x} cy="288" r="9" fill={O[2]} /></g>)}
      <P d="M104 256H146V336H96Z" c={O[3]} /><P d="M154 256H196L204 336H154Z" c={O[4]} /><P d="M100 296H146V310H98ZM154 296H200L202 310H154Z" c={O[1]} /><P d="M88 336L96 318H146V336ZM154 336V318H204L212 336Z" c={O[5]} />
      <g className="crew-chest">
        <P d="M52 92h12v64H52z" c={O[1]} /><P d="M236 92h12v64h-12z" c={O[2]} />
        {mood === 'win' ? (
          <><Limb at={[[62, 190], [32, 166], [44, 110]]} w={34} lit={O[2]} shade={O[3]} /><Hand x={45} y={98} r={21} lit={O[1]} shade={O[2]} /><Limb at={[[238, 190], [268, 166], [256, 110]]} w={34} lit={O[4]} shade={O[5]} /><Hand x={255} y={98} r={21} lit={O[1]} shade={O[2]} /></>
        ) : (
          <><Limb at={[[62, 196], [42, 240], [88, 262]]} w={32} lit={O[2]} shade={O[3]} /><Limb at={[[238, 196], [258, 240], [212, 262]]} w={32} lit={O[4]} shade={O[5]} /></>
        )}
        <P d="M76 158H224L212 268H88Z" c={O[3]} /><P d="M76 158H100L106 268H88Z" c={O[2]} /><P d="M224 158L212 268H194L200 158Z" c={O[5]} />
        <P d="M94 172H146V210H98Z" c={O[0]} /><P d="M154 172H206L202 210H154Z" c={O[1]} /><P d="M94 172H120L104 210H98Z" c="#fff" />
        <P d="M116 222H184V260H116Z" c={O[1]} /><P d="M116 230h68v5h-68zM116 241h68v5h-68zM116 252h68v5h-68z" c={O[5]} />
        {on?.clothes}
        <P d="M42 152L94 144V198L48 208Z" c={O[2]} /><P d="M42 152L94 144V156L44 166Z" c={O[1]} /><P d="M258 152L206 144V198L252 208Z" c={O[4]} /><P d="M258 152L206 144V156L256 166Z" c={O[3]} />
      </g>
    </>
  ),
  head: (mood) => (
    <>
      <P d="M86 34L100 48V124H86Z" c={O[1]} /><P d="M214 34L200 48V124H214Z" c={O[3]} />
      <P d="M100 72L124 46H176L200 72V138L178 164H122L100 138Z" c={O[3]} /><P d="M100 72L124 46L118 92V160L100 138Z" c={O[2]} /><P d="M200 72L176 46L182 92V160L200 138Z" c={O[5]} />
      <P d="M138 32H162L170 76L150 88L130 76Z" c={O[1]} /><P d="M150 32H162L170 76L150 88Z" c={O[2]} />
      <P d="M114 92H186V126H114Z" c={O[0]} /><P d="M114 122H186V138L170 158H130L114 138Z" c={O[1]} /><P d="M150 122H186V138L170 158H150Z" c={O[2]} />
      <PaperFace x={150} y={110} gap={20} dark={O[6]} brow={O[5]} mouth={O[6]} mouthY={31} mood={mood} s={0.9} />
    </>
  ),
}
