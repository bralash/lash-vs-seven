import type { CSSProperties, ReactNode } from 'react'
import { Ball, Rays, Star } from '../cards/bits'
import { PAPER } from '../components/crew/paper'
import type { Look } from '../components/crew/paper/faces'
import { P } from '../components/crew/paper/folds'
import { PaperFace, PaperFigure } from '../components/crew/paper/kit'
import type { OpsStyle } from '../components/OpsFace'

/*
 * Dev-only (route: /dev/wallpapers): the phone wallpapers people save from /wallpapers. Each is drawn at
 * 1080×2340. The phone puts its clock over y 180–620 and its buttons in the bottom corners, and an older,
 * shorter phone cuts 210 off the top and bottom, so the busy part of every picture sits between 700 and 2050.
 * No words, no address: it's their phone. scripts/wallpapers.mjs photographs them into public/wallpapers/;
 * pages/Wallpapers.tsx lists them. ?only=<id> is one of them, full size; ?clock lays a clock on top.
 */

const W = 1080
const H = 2340
const Art = ({ children, w = W }: { children: ReactNode; w?: number }) => <svg viewBox={`0 0 ${w} ${H}`} width={w} height={H} style={{ position: 'absolute', left: 0, top: 0 }}>{children}</svg>

/** a character by where their feet are (x: the middle) */
function Who({ who, mood, x, y, w, turn = 0, style }: { who: OpsStyle; mood: Look; x: number; y: number; w: number; turn?: number; style?: CSSProperties }) {
  return (
    <div className="wall-who" style={{ position: 'absolute', left: x - w / 2, top: y - (w * 336) / 300, width: w, transform: `rotate(${turn}deg)`, ...style }}>
      <PaperFigure who={PAPER[who]} mood={mood} plain still />
    </div>
  )
}
/** a little darker under the clock, for pictures that are busy all the way up */
const Dusk = () => <><defs><linearGradient id="dusk" x2="0" y2="1"><stop stopOpacity=".62" /><stop offset=".55" stopOpacity=".5" /><stop offset="1" stopOpacity="0" /></linearGradient></defs><rect width={W} height="960" fill="url(#dusk)" /></>
/** a number from 0 to 1 that is always the same for the same i */
const rnd = (i: number, k = 1) => { const s = Math.sin(i * 127.1 + k * 311.7) * 43758.5453; return s - Math.floor(s) }

/* ── Hold it steady: the crew stand on each other to hold the clock up ── */
const Tower = () => (
  <>
    <Art>
      <P d="M0 0H1080V2340H0Z" c="#1f8f86" /><P d="M0 0H1080L0 1500Z" c="#27a096" />
      <Rays x={540} y={640} n={14} len={2400} w={250} c="#7fe0cf" o={0.16} turn={8} />
      <P d="M0 2130H1080V2340H0Z" c="#12645e" /><P d="M0 2130H1080L300 2200L0 2180Z" c="#187a72" />
    </Art>
    <Who who="brute" mood="ouch" x={540} y={2190} w={690} />
    <Who who="die" mood="panic" x={540} y={1590} w={440} />
    <Who who="addo" mood="win" x={540} y={1190} w={430} />
  </>
)

/* ── Ananse and the pot: all the wisdom in the world is in there, and he wants it ── */
const Web = () => {
  const spokes = Array.from({ length: 9 }, (_, i) => (i * Math.PI) / 16)
  const at = (a: number, r: number) => [1080 - Math.cos(a) * r, Math.sin(a) * r]
  return (
    <>
      <Art>
        <P d="M0 0H1080V2340H0Z" c="#3b2350" /><P d="M0 0H1080L0 1900Z" c="#472b60" />
        <circle cx="540" cy="1300" r="520" fill="#5a3777" /><path d="M540 780A520 520 0 0 1 540 1820Z" fill="#523070" />
        <g stroke="#a98bc4" strokeWidth="5" fill="none" opacity=".55" strokeLinejoin="round">
          {spokes.map((a) => <path key={a} d={`M1080 0L${at(a, 900).join(' ')}`} />)}
          {[170, 310, 460, 620, 790].map((r) => <path key={r} d={spokes.map((a, i) => { const [x, y] = at(a, r); if (!i) return `M${x} ${y}`; const [qx, qy] = at(a - Math.PI / 32, r * 0.9); return `Q${qx} ${qy} ${x} ${y}` }).join('')} />)}
        </g>
        <path d="M540 0V900" stroke="#e9dbf5" strokeWidth="6" />
        <P d="M0 2060L260 2030L620 2064L1080 2024V2340H0Z" c="#24142f" /><P d="M0 2060L260 2030L620 2064L300 2110L0 2100Z" c="#301b40" />
        {/* the pot, glowing at the lid */}
        <P d="M456 1797L250 1290H830L624 1797Z" c="#ffd45c33" /><P d="M480 1797L390 1290H690L600 1797Z" c="#ffd45c33" />
        <P d="M400 1880Q372 1960 430 2040Q470 2084 540 2086Q610 2084 650 2040Q708 1960 680 1880Q640 1830 610 1822H470Q440 1830 400 1880Z" c="#c9623a" />
        <P d="M560 1822H610Q640 1830 680 1880Q708 1960 650 2040Q610 2084 540 2086Q610 1960 560 1822Z" c="#9a4526" />
        <P d="M390 1912L690 1912L694 1948H386Z" c="#f3b83a" /><P d="M560 1912H690L694 1948H566Z" c="#cc9222" />
        {[0, 1, 2, 3, 4, 5, 6].map((i) => <P key={i} d={`M${398 + i * 42} 1948l21 -36l21 36z`} c="#5c2413" />)}
        <P d="M452 1796H628L616 1828H464Z" c="#e07b4e" /><P d="M560 1796H628L616 1828H566Z" c="#b5542f" />
        <ellipse cx="540" cy="1797" rx="88" ry="17" fill="#fff0b4" />
      </Art>
      <Who who="anansi" mood="smug" x={540} y={1640} w={760} turn={180} />
    </>
  )
}

/* ── Lights out: everyone's still up ── */
const Eyes = () => {
  const pair = (x: number, y: number, gap: number, turn: number, eye: (s: number) => ReactNode) => <g key={`${x}${y}`} transform={`translate(${x} ${y}) rotate(${turn})`}>{[-1, 1].map((s) => <g key={s} transform={`translate(${s * gap} 0) scale(${s} 1)`}>{eye(s)}</g>)}</g>
  const pill = (c: string, h = 1) => () => <rect x="-17" y={-38 * h} width="34" height={76 * h} rx="17" fill={c} />
  const angry = (c: string, d: string) => () => <><P d="M-46 -4L50 -34L40 22L-14 30Z" c={c} /><P d="M10 -21L50 -34L40 22L10 26Z" c={d} /></>
  const round = (c: string, r = 38, look = [0, 0]) => (s: number) => <><circle r={r} fill={c} /><circle cx={look[0] * s} cy={look[1]} r={r * 0.4} fill="#08070b" /></>
  const shut = (c: string) => () => <path d="M-36 -6Q0 28 36 -6" fill="none" stroke={c} strokeWidth="13" strokeLinecap="round" />
  const happy = (c: string) => () => <path d="M-34 16Q0 -36 34 16" fill="none" stroke={c} strokeWidth="14" strokeLinecap="round" />
  return (
    <Art>
      <P d="M0 0H1080V2340H0Z" c="#000" />
      {pair(300, 930, 62, -7, pill('#ffd23f'))}
      {pair(800, 860, 66, 6, angry('#fffaf2', '#cfc8dc'))}
      {pair(620, 1130, 74, 3, (s) => <><P d="M-34 30Q-50 -40 44 -60Q64 0 20 44Q-14 56 -34 30Z" c="#fff" />{s > 0 && <P d="M20 -54L44 -60Q64 0 20 44Z" c="#d5dbe8" />}</>)}
      <g transform="translate(215 1240) rotate(-5)"><circle r="82" fill="#58c7ff" /><path d="M0 -82A82 82 0 0 1 0 82Z" fill="#339fd8" /><circle cx="18" cy="10" r="33" fill="#08070b" /></g>
      {pair(890, 1330, 52, -4, shut('#8d7ab8'))}
      {pair(520, 1440, 58, -3, round('#a9ec6b', 42, [0, 10]))}
      {/* Anansops has six */}
      {pair(240, 1610, 42, 5, () => <><circle r="24" fill="#f3b83a" /><circle cx="50" cy="-24" r="12" fill="#f3b83a" /><circle cx="62" cy="14" r="12" fill="#c98d12" /></>)}
      {pair(800, 1610, 72, 5, angry('#ff5a3c', '#c93420'))}
      {pair(510, 1790, 52, 2, happy('#ff9cc0'))}
      {pair(860, 1900, 44, -8, round('#fff3da', 30, [-8, 0]))}
      {pair(230, 1930, 60, 8, () => <P d="M-34 -12H34Q32 26 0 26T-34 -12Z" c="#b48cff" />)}
      {pair(560, 2060, 40, -2, pill('#7fe0cf', 0.7))}
    </Art>
  )
}

/* ── Goodnight: asleep in the moon, over the roofs ── */
const House = ({ x, y, w, h, c, roof, lit = [] }: { x: number; y: number; w: number; h: number; c: [string, string]; roof: [string, string]; lit?: [number, number][] }) => (
  <g transform={`translate(${x} ${y})`}>
    <P d={`M0 0H${w}V${h}H0Z`} c={c[0]} /><P d={`M${w * 0.64} 0H${w}V${h}H${w * 0.56}Z`} c={c[1]} />
    <P d={`M-26 0L${w * 0.2} -84H${w * 0.8}L${w + 26} 0Z`} c={roof[0]} /><P d={`M${w * 0.55} -84H${w * 0.8}L${w + 26} 0H${w * 0.64}Z`} c={roof[1]} />
    {lit.map(([a, b]) => <g key={`${a}${b}`}><P d={`M${a} ${b}h58v72h-58z`} c="#ffd166" /><P d={`M${a} ${b}h58l-58 60z`} c="#ffe39a" /><P d={`M${a + 26} ${b}h6v72h-6zM${a} ${b + 32}h58v6h-58z`} c={c[1]} /></g>)}
  </g>
)
const Tank = ({ x, y }: { x: number; y: number }) => <g transform={`translate(${x} ${y})`}><P d="M-50 0H-38V80H-50ZM38 0H50V80H38ZM-62 -4H62V10H-62Z" c="#0b1029" /><P d="M-48 -100Q-48 -122 -20 -130H20Q48 -122 48 -100V-4H-48Z" c="#1b2450" /><P d="M12 -130H20Q48 -122 48 -100V-4H12Z" c="#10173a" /><P d="M-48 -84H48V-76H-48ZM-48 -48H48V-40H-48Z" c="#0b1029" /></g>
const Moon = () => (
  <>
    <Art>
      <P d="M0 0H1080V2340H0Z" c="#1d2a63" /><P d="M0 0H1080L0 1700Z" c="#24347a" />
      <circle cx="540" cy="1130" r="560" fill="#2c3f8e" opacity=".7" /><circle cx="540" cy="1130" r="430" fill="#3a50a6" opacity=".6" />
      {Array.from({ length: 34 }, (_, i) => { const x = 40 + rnd(i) * 1000, y = 60 + rnd(i, 2) * 1560; return Math.hypot(x - 540, y - 1130) > 470 && <Star key={i} x={x} y={y} r={9 + rnd(i, 3) * 17} turn={rnd(i, 4) * 70} c={['#fff3cf', '#d9c78f']} /> })}
      <P d="M170 1010Q150 1560 540 1590Q930 1560 910 1010Q820 1370 540 1376Q260 1370 170 1010Z" c="#c99b3c" />
    </Art>
    <div className="wall-moon"><Who who="bot" mood="sleep" x={540} y={1530} w={620} turn={-7} /></div>
    <Art>
      <P d="M170 1010Q120 1600 540 1640Q960 1600 910 1010Q850 1430 540 1440Q230 1430 170 1010Z" c="#ffe08a" />
      <P d="M910 1010Q960 1600 540 1640Q640 1560 640 1430Q850 1390 910 1010Z" c="#f2c14f" />
      {[[330, 1490, 26], [470, 1560, 18], [250, 1380, 15], [760, 1480, 22]].map(([x, y, r]) => <g key={x}><circle cx={x} cy={y} r={r} fill={x > 640 ? '#dba837' : '#f0c65f'} /></g>)}
      {/* the roofs */}
      <Tank x={905} y={1920} />
      <House x={690} y={2010} w={340} h={330} c={['#24306b', '#1a2452']} roof={['#36458f', '#283676']} lit={[[60, 90]]} />
      <House x={40} y={1960} w={330} h={380} c={['#2a3879', '#1e2a5e']} roof={['#4456a6', '#33448a']} lit={[[50, 80], [170, 80]]} />
      <path d="M150 1876V1770M112 1788H188M124 1812H176" stroke="#0b1029" strokeWidth="8" />
      <House x={330} y={2110} w={420} h={230} c={['#18214d', '#111839']} roof={['#2b3877', '#1e295c']} lit={[[180, 60]]} />
      <P d="M0 2250L180 2220L420 2262L760 2226L1080 2256V2340H0Z" c="#0b1029" />
    </Art>
  </>
)

/* ── One more bag: the back of a trotro with everybody's things on top ── */
const Load = () => (
  <Art>
    <P d="M0 0H1080V2340H0Z" c="#f28a5b" /><P d="M0 0H1080V420L0 760Z" c="#e8704e" /><P d="M0 1180L1080 900V1720H0Z" c="#f9b36b" />
    <circle cx="540" cy="1140" r="400" fill="#ffd98a" /><path d="M540 740A400 400 0 0 1 540 1540Z" fill="#ffcb6b" />
    <P d="M0 1620L190 1500L380 1590L640 1470L860 1580L1080 1500V1800H0Z" c="#8a5a6a" /><P d="M190 1500L380 1590L300 1700H60ZM640 1470L860 1580L780 1700H560Z" c="#744858" />
    <P d="M0 1690H1080V2340H0Z" c="#5f9a5a" /><P d="M0 1690H1080L0 1860Z" c="#73ad69" />
    <P d="M430 1690H650L1180 2340H-100Z" c="#c9653f" /><P d="M540 1690H650L1180 2340H540Z" c="#b45433" />
    {/* the pile, bottom to top */}
    <P d="M226 1488H854V1512H226Z" c="#3b2f3c" />
    <P d="M250 1386H590V1490H250Z" c="#f7f1e6" /><P d="M470 1386H590V1490H440Z" c="#dccfbb" />
    {Array.from({ length: 24 }, (_, i) => [i % 8, Math.floor(i / 8)]).filter(([a, b]) => (a + b) % 2 === 0).map(([a, b]) => <P key={`${a}${b}`} d={`M${250 + a * 42.5} ${1386 + b * 35}h42.500v35h-42.500z`} c={b === 1 ? '#3d62c9' : '#d2433a'} />)}
    <P d="M610 1352H836V1490H610Z" c="#4aa7a0" /><P d="M744 1352H836V1490H726Z" c="#33817b" /><P d="M600 1340H846V1366H600Z" c="#6cc3bb" /><P d="M690 1408H756V1424H690Z" c="#fff3da" />
    {/* a mattress, folded over, and a chair with nobody in it */}
    <P d="M210 1276H640Q672 1276 672 1310T640 1386H210Z" c="#ef8fae" /><P d="M210 1322H640V1336H210Z" c="#b94f76" /><P d="M470 1276H640Q672 1276 672 1310T640 1386H450Z" c="#d56c90" /><P d="M210 1322H650V1336H210Z" c="#b94f76" />
    <P d="M690 1340V1130H712V1236H814V1130H836V1340H814V1262H712V1340Z" c="#7a4426" /><P d="M814 1130H836V1340H814Z" c="#59301a" /><P d="M700 1232H826V1262H700Z" c="#a9683a" /><P d="M712 1144H814V1196H712Z" c="#a9683a" />
    {/* yellow gallons, a suitcase, a drum */}
    {[232, 338].map((x) => <g key={x}><P d={`M${x} 1152h94v124h-94z`} c="#ffd23c" /><P d={`M${x + 58} 1152h36v124h-46z`} c="#dba61a" /><P d={`M${x + 16} 1122h46v30h-46z`} c="#dba61a" /><P d={`M${x + 20} 1190h42l-42 48z`} c="#ffe487" /></g>)}
    <P d="M452 1130H668V1276H452Z" c="#8c3b2f" /><P d="M580 1130H668V1276H560Z" c="#6b2a21" /><P d="M486 1130H506V1276H486ZM614 1130H634V1276H614Z" c="#e0b04a" /><P d="M524 1108H596V1130H582V1120H538V1130H524Z" c="#3b1a14" />
    <P d="M262 1014H414L398 1122H278Z" c="#c98350" /><P d="M348 1014H414L398 1122H340Z" c="#9b5c33" /><ellipse cx="338" cy="1014" rx="76" ry="17" fill="#fff3da" /><P d="M262 1024L278 1100L300 1030L320 1108L342 1032L362 1108L382 1030L400 1098L414 1024" c="#5b321c" />
    {/* a basin of oranges, and the goat, who paid for a seat */}
    <P d="M440 1046H690L650 1130H480Z" c="#5b7cf5" /><P d="M590 1046H690L650 1130H580Z" c="#3f5cd0" />
    {[[486, 1034], [536, 1024], [590, 1026], [642, 1034], [512, 1000], [564, 990], [616, 1000]].map(([x, y]) => <Ball key={x} x={x} y={y} r={29} c={['#ffa83c', '#e67d1c']} />)}
    <P d="M430 1040H700V1058H430Z" c="#8aa2ff" />
    <g transform="translate(766 1130)">
      <P d="M-56 -70H-42V4H-56ZM-30 -70H-18V4H-30ZM30 -70H42V4H30ZM52 -70H66V4H52Z" c="#d8c9b2" />
      <P d="M-66 -128L-40 -146H48L72 -122L68 -62H-60Z" c="#fffaf0" /><P d="M10 -146H48L72 -122L68 -62H-4Z" c="#e0d2bc" /><P d="M66 -128L92 -150L84 -110Z" c="#e0d2bc" />
      <P d="M-66 -128L-40 -146L-52 -214L-112 -196L-126 -166L-104 -152L-78 -156Z" c="#fffaf0" /><P d="M-40 -146L-52 -214L-74 -207L-66 -150Z" c="#e0d2bc" />
      <P d="M-62 -210L-40 -258L-30 -252L-46 -206ZM-82 -206L-74 -254L-64 -252L-66 -206Z" c="#7a6a60" /><P d="M-52 -200L-18 -190L-46 -178Z" c="#cdbda4" /><P d="M-112 -156L-100 -120L-90 -154Z" c="#cdbda4" /><circle cx="-88" cy="-184" r="6" fill="#2a1a12" />
    </g>
    <path d="M226 1490Q300 1220 260 1010M854 1490Q800 1330 690 1060" fill="none" stroke="#3b2f3c" strokeWidth="6" />
    {/* the bus from behind */}
    <ellipse cx="540" cy="2150" rx="410" ry="34" fill="#5a2413" opacity=".4" />
    <P d="M258 2030H372V2150H258ZM708 2030H822V2150H708Z" c="#241c26" />
    <P d="M222 1560L250 1512H830L858 1560V2070H222Z" c="#fff6e4" /><P d="M600 1512H830L858 1560V2070H560Z" c="#eedfc4" />
    <P d="M222 1840H858V1960H222Z" c="#f6b820" /><P d="M572 1840H858V1960H566Z" c="#dd9a10" /><P d="M222 1822H858V1840H222Z" c="#d2433a" /><P d="M222 1960H858V1978H222Z" c="#2f8a55" />
    <P d="M276 1572H524V1790H276ZM556 1572H804V1790H556Z" c="#35566e" /><P d="M276 1572H484L276 1760ZM556 1572H764L556 1760Z" c="#4f7a96" />
    {/* who got the back seat */}
    {[[340, '#7b4a30', '#613824', '#d2433a'], [456, '#935c3c', '#7b4a30', '#f6b820'], [626, '#613824', '#4a2918', '#5fb07a'], [738, '#7b4a30', '#613824', '#ef8fae']].map(([x, a, b, c]) => <g key={x as number}><P d={`M${+x - 52} 1790Q${+x - 44} 1728 ${x} 1728T${+x + 52} 1790Z`} c={c as string} /><Ball x={x as number} y={1694} r={34} c={[a as string, b as string]} /></g>)}
    <P d="M536 1530H544V2070H536Z" c="#c9b799" /><P d="M500 1880H526V1912H500ZM554 1880H580V1912H554Z" c="#6d6470" />
    {[[238, 0], [790, 1]].map(([x, s]) => <g key={x}><P d={`M${x} 1852h52v96h-52z`} c={s ? '#c3352b' : '#e2503a'} /><P d={`M${x} 1910h52v38h-52z`} c="#ffd98a" /></g>)}
    <P d="M204 2036H876V2084H204Z" c="#4a4050" /><P d="M560 2036H876V2084H560Z" c="#352d3a" /><P d="M452 1992H628V2032H452Z" c="#ffd23c" /><P d="M560 1992H628V2032H552Z" c="#e2a91b" />
  </Art>
)

/* ── Canoes: the beach from above, first thing in the morning ── */
const Canoe = ({ x, y, s = 1, turn, a, b, c, net }: { x: number; y: number; s?: number; turn: number; a: [string, string]; b: string; c: string; net?: string }) => (
  <g transform={`translate(${x} ${y}) rotate(${turn}) scale(${s})`}>
    <path d="M0 -400Q96 -220 92 0T0 400Q-96 220 -92 0T0 -400Z" fill="#06303f" opacity=".28" transform="translate(34 26)" />
    <path d="M0 -400Q96 -220 92 0T0 400Q-96 220 -92 0T0 -400Z" fill={a[0]} /><path d="M0 -400Q96 -220 92 0T0 400Z" fill={a[1]} />
    {[-1, 1].map((k) => <g key={k} transform={`scale(1 ${k})`}>
      <path d="M-61 -238Q-36 -330 0 -400Q36 -330 61 -238Z" fill={b} /><path d="M0 -400Q36 -330 61 -238H0Z" fill="#000" opacity=".14" />
      <path d="M-43 -290L0 -262L43 -290L34 -316L0 -292L-34 -316Z" fill={c} />
    </g>)}
    <path d="M0 -226Q66 -150 64 0T0 226Q-66 150 -64 0T0 -226Z" fill="#5b321c" /><path d="M0 -226Q-66 -150 -64 0T0 226Z" fill="#7a4628" />
    {[-130, -45, 45, 130].map((q) => <g key={q}><P d={`M${-(62 - Math.abs(q) * 0.12)} ${q - 13}H${62 - Math.abs(q) * 0.12}V${q + 13}H${-(62 - Math.abs(q) * 0.12)}Z`} c="#e0a868" /><P d={`M0 ${q - 13}H${62 - Math.abs(q) * 0.12}V${q + 13}H0Z`} c="#c08443" /></g>)}
    {net && <g><P d="M-46 -30L-20 -36L26 -30L48 -8L38 28L0 34L-42 26Z" c={net} /><P d="M26 -30L48 -8L38 28L0 34Z" c="#000" /><P d="M26 -30L48 -8L38 28L0 34Z" c={net} />{[[-20, -10], [12, -16], [26, 12], [-14, 16]].map(([p, q]) => <circle key={p} cx={p} cy={q} r="8" fill="#fff3da" />)}</g>}
  </g>
)
/** a long edge that wanders, from the left side to the right, closed along the bottom */
const edge = (y: number, tilt: number, deep: number, k: number) => `M-20 ${y}${Array.from({ length: 9 }, (_, i) => `L${(i + 0.5) * 122} ${(y + (tilt * i) / 8 + (rnd(i, k) - 0.5) * deep).toFixed(0)}`).join('')}L1100 ${y + tilt}V${H}H-20Z`
const Shore = () => (
  <Art>
    <P d="M0 0H1080V2340H0Z" c="#0f5a74" /><P d="M0 0H1080L0 900Z" c="#136783" />
    <P d={edge(620, -190, 90, 1)} c="#177b96" /><P d={edge(980, -230, 90, 2)} c="#2394ab" /><P d={edge(1290, -260, 80, 3)} c="#3fb0bd" />
    <P d={edge(1530, -290, 80, 4)} c="#7fd3d2" /><P d={edge(1600, -290, 90, 5)} c="#fffaf0" /><P d={edge(1650, -290, 80, 6)} c="#d8a96c" /><P d={edge(1730, -300, 60, 7)} c="#f0cd92" /><P d={edge(2010, -340, 80, 8)} c="#f6d9a6" />
    {[[120, 330, 170], [700, 210, 210], [420, 700, 150], [860, 640, 120], [90, 1080, 130]].map(([x, y, w]) => <P key={x} d={`M${x} ${y}l${w / 2} -16l${w / 2} 8l${-w / 2} 14z`} c="#5cc0cc" />)}
    <Canoe x={700} y={960} s={0.86} turn={62} a={['#e2503a', '#b83a29']} b="#ffd23c" c="#1c5fa8" net="#3f9a62" />
    <Canoe x={250} y={1790} s={0.9} turn={24} a={['#2c64c4', '#1f4b98']} b="#fff3da" c="#e2503a" net="#e58aa7" />
    <Canoe x={545} y={1790} s={0.98} turn={15} a={['#ffc93c', '#dfa21e']} b="#2f8a55" c="#fff3da" />
    <Canoe x={850} y={1700} s={0.9} turn={20} a={['#2f9a6a', '#22764f']} b="#e2503a" c="#ffd23c" net="#4b66ea" />
  </Art>
)

/* ── Woven: kente where every block is a board. One letter is one 30px square of cloth. ── */
const THREAD: Record<string, string> = { r: '#c9382c', y: '#f6b92f', g: '#1d7a4b', k: '#1c1512', w: '#fff1d4', b: '#2b57bd', o: '#f0762f' }
const mirror = (rows: string[]) => [...rows, ...rows.slice(0, -1).reverse()]
const BLOCKS: Record<string, [ground: string, rows: string[]]> = {
  x: ['y', mirror(['rr.....rr', 'rrr...rrr', '.rrr.rrr.', '..rrrrr..', '...rrr...'])],
  o: ['k', mirror(['..yyyyy..', '.yyyyyyy.', 'yyy...yyy', 'yy.....yy', 'yy.....yy'])],
  ludo: ['w', ['rrrwwwyyy', 'rrrwywyyy', 'rrrwywyyy', 'wwwwywwww', 'wrrrkgggw', 'wwwwbwwww', 'bbbwbwggg', 'bbbwbwggg', 'bbbwwwggg']],
  chess: ['w', ['kkkwwwkkk', 'kkkwwwkkk', 'kkkwwwkkk', 'wwwkkkwww', 'wwwkkkwww', 'wwwkkkwww', 'kkkwwwkkk', 'kkkwwwkkk', 'kkkwwwkkk']],
  four: ['b', ['k.k.k.k.k', '.........', 'k.k.k.r.k', '.........', 'k.k.r.y.k', '.........', 'k.r.y.y.k', '.........', 'r.y.r.y.y']],
  steps: ['r', mirror(['....y....', '...yyy...', '..yygyy..', '.yygggyy.', 'yyggkggyy'])],
}
const Kente = () => {
  const order = [['ludo', 'o', 'steps'], ['x', 'four', 'chess'], ['chess', 'steps', 'o'], ['four', 'ludo', 'x']]
  const warp = ['gygkgygkg'.split(''), 'ryrgrygrr'.split(''), 'kykrkykrk'.split(''), 'ygybgbygy'.split('')]
  return (
    <Art>
      {order.map((blocks, s) => (
        <g key={s} transform={`translate(${s * 270} 0)`}>
          {Array.from({ length: 6 }, (_, i) => {
            const y = i * 390
            if ((i + s) % 2) return <g key={i}>{warp[s].map((t, q) => <rect key={q} x={q * 30} y={y} width="31" height="391" fill={THREAD[t]} />)}{[3, 6, 9].map((r) => warp[s].map((_, q) => (q + r / 3) % 2 === 0 && <rect key={`${r}${q}`} x={q * 30 + 8} y={y + r * 30 + 8} width="14" height="14" fill={THREAD.w} />))}</g>
            const [ground, rows] = BLOCKS[blocks[Math.floor(i / 2)]]
            return (
              <g key={i}>
                <rect y={y} width="270" height="391" fill={THREAD[ground]} />
                {[['y', 0], ['k', 1], ['k', 11], ['y', 12]].map(([t, r]) => <rect key={r} y={y + +r * 30} width="270" height="30.500" fill={THREAD[t]} />)}
                {[1, 11].map((r) => [0, 2, 4, 6, 8].map((q) => <rect key={`${r}${q}`} x={q * 30} y={y + r * 30} width="30" height="30" fill={THREAD.r} />))}
                {rows.map((row, r) => [...row].map((t, q) => t !== '.' && t !== ground && <rect key={`${r}-${q}`} x={q * 30} y={y + (r + 2) * 30} width="30.500" height="30.500" fill={THREAD[t]} />))}
              </g>
            )
          })}
          {/* each strip is its own fold: lit on the left, a shadow where it meets the next */}
          <rect width="18" height={H} fill="#fff" opacity=".22" /><rect x="150" width="120" height={H} fill="#000" opacity=".12" /><rect x="258" width="12" height={H} fill="#000" opacity=".3" />
        </g>
      ))}
      <Dusk />
    </Art>
  )
}

/* ── Last kick: just you, the ball and the goal ── */
const Pitch = () => (
  <Art>
    {Array.from({ length: 9 }, (_, i) => <P key={i} d={`M0 ${i * 260}H1080V${(i + 1) * 260 + 1}H0Z`} c={i % 2 ? '#3f9b58' : '#4aa964'} />)}
    <P d="M1080 0V2340H420Z" c="#0d4a2b" /><P d="M1080 0V2340H420Z" c={'#3c9656'} />
    {Array.from({ length: 5 }, (_, i) => { const y = i * 520, at = (q: number) => 1080 - (660 * q) / 2340; return <P key={i} d={`M1080 ${y}V${Math.min(H, y + 260)}H${at(Math.min(H, y + 260))}L${at(y)} ${y}Z`} c="#348a4c" /> })}
    <g fill="none" stroke="#fffaf0" strokeWidth="14">
      <path d="M-20 130H1100M120 130V960H960V130" /><path d="M330 130V440H750V130" opacity=".45" /><path d="M330 960A250 250 0 0 0 750 960" />
    </g>
    {/* the goal, from above */}
    <P d="M380 40H700V130H380Z" c="#fffaf0" /><g stroke="#8fbf9c" strokeWidth="4">{Array.from({ length: 13 }, (_, i) => <path key={i} d={`M${392 + i * 24.6} 40V126`} />)}{[62, 84, 106].map((y) => <path key={y} d={`M380 ${y}H700`} />)}</g><P d="M372 118H708V136H372Z" c="#fffaf0" />
    {/* your shadow, long because it's late */}
    <g fill="#10482b" opacity=".62">
      <path d="M392 2360L436 2070L432 1960L392 2010L296 1880Q286 1862 298 1842L380 1690Q392 1668 420 1660L506 1634V1604Q470 1574 470 1518Q472 1446 540 1446T610 1518Q610 1574 574 1604V1634L660 1660Q688 1668 700 1690L782 1842Q794 1862 784 1880L688 2010L648 1960L644 2070L688 2360H574L540 2150L506 2360ZM428 1916L436 1796L372 1866ZM652 1916L708 1866L644 1796Z" fillRule="evenodd" />
      <path d="M476 1240L492 1080Q500 1030 540 1030T588 1080L604 1240Z" />
    </g>
    <circle cx="540" cy="1240" r="16" fill="#fffaf0" />
    <g transform="translate(540 1240)">
      <circle r="64" fill="#fffaf0" /><path d="M0 -64A64 64 0 0 1 0 64Z" fill="#dcd6c8" />
      <P d="M0 -26L25 -8L15 21H-15L-25 -8Z" c="#1c1512" />{[0, 72, 144, 216, 288].map((r) => <g key={r} transform={`rotate(${r})`}><path d="M0 -26V-46" stroke="#1c1512" strokeWidth="5" /><path d="M-17 -61.500L0 -46L17 -61.500A64 64 0 0 0 -17 -61.500Z" fill="#1c1512" /></g>)}
    </g>
  </Art>
)

/* ── Oware: the whole phone is the board ── */
const Board = () => {
  const n = [[4, 0, 5, 3, 4, 1], [2, 4, 6, 0, 3, 5]]
  const lie = [[-44, 20], [36, 34], [0, -34], [-4, 46], [58, -14], [-56, -30]]
  return (
    <Art>
      <P d="M0 0H1080V2340H0Z" c="#a45c33" /><P d="M0 0H540V2340H0Z" c="#b86c3f" />
      {Array.from({ length: 11 }, (_, i) => <path key={i} d={`M${30 + i * 104} 0C${60 + i * 104} 700 ${-10 + i * 104} 1500 ${40 + i * 104} 2340`} fill="none" stroke="#7d4122" strokeWidth={i % 3 ? 5 : 9} opacity=".32" />)}
      <P d="M504 0H576V2340H504Z" c="#6d3a1f" /><P d="M540 0H576V2340H540Z" c="#552b15" />
      {Array.from({ length: 27 }, (_, i) => <g key={i} transform={`translate(540 ${30 + i * 88})`}><P d="M-26 0L0 -34V34Z" c="#f0b840" /><P d="M26 0L0 -34V34Z" c="#c98d1f" /></g>)}
      {[262, 818].map((x, s) => n[s].map((k, i) => (
        <g key={`${s}${i}`} transform={`translate(${x} ${222 + i * 380})`}>
          <circle r="172" fill={s ? '#8a4a28' : '#cc8150'} />
          <circle r="156" fill="#4d2713" /><path d="M-156 0A156 156 0 0 1 0 -156A178 178 0 0 0 -110 110A156 156 0 0 1 -156 0Z" fill="#36190b" /><path d="M156 0A156 156 0 0 1 -60 144A190 190 0 0 0 140 -68A156 156 0 0 1 156 0Z" fill="#6f3b20" />
          {lie.slice(0, k).map(([a, b]) => <g key={a}><circle cx={a + 9} cy={b + 11} r="34" fill="#1f0d05" opacity=".5" /><g transform={`rotate(${a} ${a} ${b})`}><Ball x={a} y={b} r={33} c={['#dfe5d3', '#a7b39d']} /></g><circle cx={a - 10} cy={b - 12} r="6" fill="#fff" /></g>)}
        </g>
      )))}
      <Dusk />
    </Art>
  )
}

/* ── Ops: the phone is her face ── */
const Ops = () => (
  <Art>
    <P d="M0 0H1080V2340H0Z" c="#121018" /><P d="M0 0H1080L0 2050Z" c="#1a1722" /><P d="M0 0H640L0 1220Z" c="#221e2c" />
    <g className="wall-ops"><PaperFace x={540} y={1330} gap={33} dark="#ffd23f" pupil="#121018" brow="#ffd23f" mouth="#ffd23f" mouthY={42} mood="smug" s={7.4} /></g>
    <P d="M0 2110H1080V2340H0Z" c="#484354" /><P d="M0 2110H1080L0 2250Z" c="#676174" /><P d="M0 2110H1080V2124H0Z" c="#8d879b" />
    <P d="M392 2212H688V2228H392Z" c="#26232e" />
  </Art>
)

/* ── The queen mother: her sun behind her ── */
const Queen = () => (
  <>
    <Art>
      <P d="M0 0H1080V2340H0Z" c="#8b2238" /><P d="M0 0H1080L0 1900Z" c="#9e2b43" />
      {Array.from({ length: 24 }, (_, i) => <g key={i} transform={`translate(540 1230) rotate(${i * 15})`}><P d="M0 -500L-46 -640L0 -780Z" c={i % 2 ? '#f6c04a' : '#e2963a'} /><P d="M0 -500L46 -640L0 -780Z" c={i % 2 ? '#d99a24' : '#bd6f24'} /></g>)}
      <circle cx="540" cy="1230" r="540" fill="#f8cf66" /><path d="M540 690A540 540 0 0 1 540 1770Z" fill="#efb843" />
      <circle cx="540" cy="1230" r="440" fill="#c9423f" /><path d="M540 790A440 440 0 0 1 540 1670Z" fill="#b03336" />
      {Array.from({ length: 24 }, (_, i) => <circle key={i} cx={540 + Math.cos((i * Math.PI) / 12) * 490} cy={1230 + Math.sin((i * Math.PI) / 12) * 490} r="17" fill="#8b2238" />)}
    </Art>
    <Who who="queen" mood="idle" x={515} y={2410} w={1330} />
  </>
)

/* ── Half a cup each: two phones, one trophy. The join is the middle of a 2160-wide picture. ── */
const Halves = ({ side }: { side: 0 | 1 }) => (
  <div style={{ position: 'absolute', left: -W * side, top: 0, width: W * 2, height: H }}>
    <Art w={W * 2}>
      <P d="M0 0H1080V2340H0Z" c="#ff8a4c" /><P d="M0 0H1080L0 1900Z" c="#ff9b63" /><P d="M1080 0H2160V2340H1080Z" c="#3f5ad8" /><P d="M2160 0V2340H1300Z" c="#354dc2" />
      <Rays x={1080} y={1330} n={18} len={2600} w={210} c="#fff" o={0.14} turn={10} />
    </Art>
    <Who who="titan" mood="smug" x={430} y={2010} w={880} />
    <Who who="queen" mood="angry" x={1740} y={2010} w={880} />
    <Art w={W * 2}>
      <P d="M-20 1800H2180V1880H-20Z" c="#fff3da" /><P d="M1080 1800H2180V1880H1080Z" c="#dccbb4" />
      <P d="M-20 1880H1080V2340H-20Z" c="#c2392f" /><P d="M1080 1880H2180V2340H1080Z" c="#9c2a24" />
      {Array.from({ length: 18 }, (_, i) => <P key={i} d={`M${i * 120} 1880h120l-60 92z`} c={i < 9 ? '#f3b83a' : '#d0962a'} />)}
      {/* the cup: its lit side goes to one of you, its shady side to the other */}
      <ellipse cx="1080" cy="1806" rx="300" ry="26" fill="#8a5a1c" opacity=".35" />
      <path d="M850 1120Q640 1100 660 1240Q690 1420 930 1450" fill="none" stroke="#f0b52e" strokeWidth="46" /><path d="M1310 1120Q1520 1100 1500 1240Q1470 1420 1230 1450" fill="none" stroke="#b87d12" strokeWidth="46" />
      <P d="M820 1050H1080V1640H1036Q1036 1560 980 1530Q820 1440 820 1050Z" c="#ffd257" /><P d="M1340 1050H1080V1640H1124Q1124 1560 1180 1530Q1340 1440 1340 1050Z" c="#dd9f1c" />
      <P d="M820 1050H920Q920 1380 1010 1546L980 1530Q820 1440 820 1050Z" c="#ffe596" /><P d="M1340 1050H1250Q1250 1380 1150 1546L1180 1530Q1340 1440 1340 1050Z" c="#b97d10" />
      <P d="M796 1026H1080V1076H796Z" c="#fff0b8" /><P d="M1080 1026H1364V1076H1080Z" c="#f0b52e" />
      <P d="M960 1640H1080V1700H930Z" c="#ffd257" /><P d="M1080 1640H1200L1230 1700H1080Z" c="#c98a14" />
      <P d="M880 1700H1080V1806H860Z" c="#5b321c" /><P d="M1080 1700H1280L1300 1806H1080Z" c="#3f2010" />
      <Star x={1080} y={1270} r={118} c={['#fffaf0', '#fff0b8']} />
    </Art>
  </div>
)

/* ── 2027: the four numbers, each cut from a game, with the crew moving in ── */
const TWO = 'M0 118L118 0H302L420 118V262L190 440H420V580H0V432L262 226V160L240 138H180L158 160V206H0Z'
const NOUGHT = 'M118 0H302L420 118V462L302 580H118L0 462V118ZM180 140L158 162V418L180 440H240L262 418V162L240 140Z'
const SEVEN = 'M0 0H420V146L232 580H66L250 146H0Z'
const Numeral = ({ id, x, y, d, children }: { id: string; x: number; y: number; d: string; children: ReactNode }) => (
  <g transform={`translate(${x} ${y})`}>
    <clipPath id={id}><path d={d} clipRule="evenodd" /></clipPath>
    <path d={d} fillRule="evenodd" fill="#7c1f47" opacity=".38" transform="translate(26 24)" />
    <g clipPath={`url(#${id})`}>{children}<P d="M210 0H420V580H210Z" c="#00000024" /><path d="M0 0H420L0 330Z" fill="#fff" opacity=".12" /></g>
  </g>
)
const NewYear = () => {
  const heart = 'M0 34L-36 -4L-32 -22L-17 -29L0 -13L17 -29L32 -22L36 -4Z', diamond = 'M0 -38L29 0L0 38L-29 0Z'
  return (
    <>
      <Art>
        <P d="M0 0H1080V2340H0Z" c="#f2719b" /><P d="M0 0H1080L0 1980Z" c="#f98bb0" />
        {/* paper thrown in the air */}
        {Array.from({ length: 46 }, (_, i) => { const x = 30 + rnd(i, 7) * 1020, y = 60 + rnd(i, 8) * 2240; return !(y > 150 && y < 660 && x > 190 && x < 890) && <g key={i} transform={`translate(${x} ${y}) rotate(${rnd(i, 9) * 180})`}><P d="M-17 -11H17V11H-17Z" c={['#ffd257', '#fffaf0', '#3f5fd8', '#2f9a6a', '#c9382c'][i % 5]} /><P d="M0 -11H17V11H0Z" c="#0000001f" /></g> })}
        <Numeral id="n2" x={90} y={800} d={TWO}>
          <P d="M0 0H420V580H0Z" c="#fff1d4" />{Array.from({ length: 56 }, (_, i) => [i % 7, Math.floor(i / 7)]).map(([a, b]) => (a + b) % 2 === 0 && <rect key={`${a}${b}`} x={a * 60} y={b * 73} width="60" height="73" fill="#2a2430" />)}
        </Numeral>
        <Numeral id="n0" x={570} y={800} d={NOUGHT}>
          <P d="M0 0H420V580H0Z" c="#b86c3f" />
          {[[80, 150], [80, 290], [80, 430], [340, 150], [340, 290], [340, 430], [210, 70], [210, 510]].map(([x, y], i) => <g key={i}><circle cx={x} cy={y} r="55" fill="#4d2713" /><path d={`M${x - 55} ${y}A55 55 0 0 1 ${x + 20} ${y - 51}A64 64 0 0 0 ${x - 40} ${y + 37}Z`} fill="#36190b" />{[[-17, 9], [17, 11], [1, -17], [3, 30]].slice(0, [4, 2, 3, 1, 4, 3, 2, 4][i]).map(([a, b]) => <Ball key={a} x={x + a} y={y + b} r={15} c={['#dfe5d3', '#a7b39d']} />)}</g>)}
        </Numeral>
        <Numeral id="n2b" x={90} y={1430} d={TWO}>
          {/* a ludo board: four yards and the road between */}
          <P d="M0 0H210V290H0Z" c="#c9382c" /><P d="M210 0H420V290H210Z" c="#f6b92f" /><P d="M0 290H210V580H0Z" c="#2b57bd" /><P d="M210 290H420V580H210Z" c="#1d7a4b" />
          {[[60, 80], [150, 60], [330, 60], [368, 180], [60, 500], [150, 510], [280, 510], [370, 510]].map(([x, y]) => <Ball key={`${x}${y}`} x={x} y={y} r={27} c={['#fffaf0', '#ddd2bd']} />)}
          <path d="M210 0V580M0 290H420" stroke="#fff1d4" strokeWidth="34" />
        </Numeral>
        <Numeral id="n7" x={570} y={1430} d={SEVEN}>
          {/* a playing card, like the logo */}
          <P d="M0 0H420V580H0Z" c="#fffaf0" />
          {[[60, 74, 0], [160, 74, 1], [260, 74, 0], [356, 82, 1], [288, 220, 0], [230, 350, 1], [166, 490, 0]].map(([x, y, k]) => <path key={`${x}${y}`} d={k ? diamond : heart} transform={`translate(${x} ${y})`} fill={k ? '#e85a26' : '#d2342b'} />)}
        </Numeral>
      </Art>
      <Who who="bot" mood="hello" x={290} y={806} w={170} />
      <Who who="die" mood="win" x={782} y={1244} w={138} />
      <Who who="anansi" mood="win" x={400} y={2012} w={230} />
      <Who who="queen" mood="gotcha" x={900} y={2012} w={250} />
    </>
  )
}

/* ── Almanac: the calendar on everybody's grandmother's wall, with this year on it ── */
const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December']
const Almanac = () => {
  const year = 2027
  return (
    <>
      <Art>
        <P d="M0 0H1080V2340H0Z" c="#2f9187" /><P d="M0 0H1080L0 1900Z" c="#379d92" />
        <P d="M0 2150H1080V2340H0Z" c="#1c5f59" /><P d="M0 2150H1080V2166H0Z" c="#4db3a7" />
        {/* the nail, the string, and the shadow on the wall */}
        <P d="M96 700H1010V2126H96Z" c="#17534d66" />
        <path d="M130 664L540 596L950 664" fill="none" stroke="#fff3da" strokeWidth="6" /><circle cx="540" cy="594" r="13" fill="#d9d4cc" /><path d="M540 581A13 13 0 0 1 540 607Z" fill="#8d8794" />
        <P d="M66 690H990V2100H66Z" c="#fffaf0" /><P d="M700 2100L990 1940V2100Z" c="#efe2c6" />
        <P d="M52 660H1004V696H52Z" c="#c9382c" /><P d="M528 660H1004V696H528Z" c="#a32a21" />
      </Art>
      {/* the picture: the family at the photo studio, in front of a painted beach */}
      <div style={{ position: 'absolute', left: 90, top: 716, width: 876, height: 330, overflow: 'hidden' }}>
        <svg viewBox="0 0 876 330" width="876" height="330" style={{ position: 'absolute' }}>
          <P d="M0 0H876V330H0Z" c="#ffb765" /><P d="M0 0H876V60L0 130Z" c="#f98f5c" /><circle cx="438" cy="150" r="96" fill="#ffe08a" /><path d="M438 54A96 96 0 0 1 438 246Z" fill="#ffd166" />
          <P d="M0 186H876V330H0Z" c="#2394ab" /><P d="M0 186H876L300 226H0Z" c="#3fb0bd" /><P d="M0 270L300 252L876 276V330H0Z" c="#f0cd92" />
          <P d="M0 0H70L42 330H0ZM876 0H806L834 330H876Z" c="#8b2238" /><P d="M34 0H70L42 330H22ZM842 0H806L834 330H850Z" c="#a93049" />
        </svg>
        <Who who="trotro" mood="gg" x={232} y={378} w={270} />
        <Who who="die" mood="win" x={690} y={352} w={236} />
        <Who who="queen" mood="idle" x={440} y={410} w={340} />
      </div>
      <Art>
        <g fontFamily="Bricolage Grotesque" fill="#1c1512">
          <text x="528" y="1132" textAnchor="middle" fontSize="92" fontWeight="800" letterSpacing="-3">{year}</text>
          {[[96, 372], [684, 960]].map(([a, b]) => <g key={a}>{Array.from({ length: 6 }, (_, i) => <P key={i} d={`M${a + i * 46} 1082h46v34h-46z`} c={['#1d7a4b', '#f6b92f', '#c9382c'][i % 3]} />)}<P d={`M${a} 1094H${b}V1104H${a}Z`} c="#1c1512" /></g>)}
          {MONTHS.map((m, i) => {
            const x = 96 + (i % 3) * 298, y = 1190 + Math.floor(i / 3) * 228
            const first = new Date(year, i, 1).getDay(), days = new Date(year, i + 1, 0).getDate()
            return (
              <g key={m} transform={`translate(${x} ${y})`}>
                <text x="4" fontSize="31" fontWeight="800" letterSpacing="-.6" fill="#a32a21">{m}</text>
                {Array.from({ length: days }, (_, d) => { const q = first + d; return <text key={d} x={18 + (q % 7) * 39} y={34 + Math.floor(q / 7) * 30} textAnchor="middle" fontSize="24.500" fontWeight={q % 7 ? 600 : 800} letterSpacing="-.5" fill={q % 7 ? '#1c1512' : '#d2342b'}>{d + 1}</text> })}
              </g>
            )
          })}
        </g>
      </Art>
    </>
  )
}

/* ── Crossover night: everybody at Black Star Gate as the year turns ── */
const Firework = ({ x, y, r, c, n = 16, turn = 0 }: { x: number; y: number; r: number; c: [string, string]; n?: number; turn?: number }) => (
  <g transform={`translate(${x} ${y}) rotate(${turn})`}>
    {Array.from({ length: n }, (_, i) => <g key={i} transform={`rotate(${(i * 360) / n}) scale(${r})`}><P d="M0 -.24L-.045 -.72L0 -.86Z" c={c[0]} /><P d="M0 -.24L.045 -.72L0 -.86Z" c={c[1]} /><P d="M0 -.92L-.032 -.965L0 -1.01L.032 -.965Z" c={c[0]} /></g>)}
    {Array.from({ length: n }, (_, i) => <g key={i} transform={`rotate(${((i + 0.5) * 360) / n}) scale(${r})`}><P d="M0 -.2L-.025 -.42L0 -.52L.025 -.42Z" c={c[1]} /></g>)}
    <circle r={r * 0.07} fill="#fffaf0" />
  </g>
)
const Crossover = () => {
  const skins = ['#7b4a30', '#613824', '#935c3c'], cloths: [string, string][] = [['#c9382c', '#9f2a20'], ['#f6b92f', '#cf9420'], ['#1d7a4b', '#155c38'], ['#fff1d4', '#d8c8a6'], ['#3f5fd8', '#2f49ad'], ['#e58aa7', '#c26585']]
  const row = (y: number, s: number, n: number, k: number) => Array.from({ length: n }, (_, i) => {
    const x = ((i + 0.5) * 1080) / n + (rnd(i, k) - 0.5) * 34, [a, b] = cloths[Math.floor(rnd(i, k + 1) * 6)], skin = skins[Math.floor(rnd(i, k + 2) * 3)], up = rnd(i, k + 3)
    return (
      <g key={`${k}${i}`} transform={`translate(${x} ${y + (rnd(i, k + 4) - 0.5) * 30}) scale(${s})`}>
        {up > 0.4 && <path d={up > 0.72 ? 'M-34 20L-58 -84M34 20L58 -84' : 'M34 20L50 -92'} stroke={skin} strokeWidth="17" strokeLinecap="round" />}
        {up > 0.4 && up < 0.58 && <><P d="M34 -134H70V-84H34Z" c="#0b1029" /><P d="M39 -129H65V-91H39Z" c="#bfe4ff" /></>}
        <P d="M-52 200V32L-30 4H30L52 32V200Z" c={a} /><P d="M8 4H30L52 32V200H0Z" c={b} />
        <circle cy="-26" r="33" fill={skin} /><path d="M0 -59A33 33 0 0 1 0 7Z" fill="#00000026" /><path d="M-33 -28A33 33 0 0 1 33 -28Q0 -46 -33 -28Z" fill="#17110f" />
      </g>
    )
  })
  return (
    <Art>
      <P d="M0 0H1080V2340H0Z" c="#161c4d" /><P d="M0 0H1080L0 1900Z" c="#1d2560" />
      {Array.from({ length: 26 }, (_, i) => <circle key={i} cx={rnd(i, 3) * 1080} cy={rnd(i, 5) * 1300} r={2 + rnd(i, 6) * 3} fill="#fff3cf" opacity=".7" />)}
      {/* smoke trails, then the fireworks */}
      <g fill="none" stroke="#5b67b8" strokeWidth="7" strokeLinecap="round" opacity=".7"><path d="M300 1500Q330 1200 290 960" /><path d="M770 1500Q740 1240 800 1000" /><path d="M560 1420Q540 1120 548 830" /></g>
      <circle cx="540" cy="1080" r="470" fill="#2c3a8c" opacity=".55" />
      <Firework x={545} y={860} r={250} n={18} c={['#ffd861', '#f0a92c']} />
      <Firework x={250} y={1110} r={200} n={16} turn={8} c={['#ff8a7a', '#e2503a']} />
      <Firework x={850} y={1090} r={215} n={16} turn={4} c={['#8fe6b4', '#3fae76']} />
      <Firework x={110} y={760} r={96} n={12} c={['#9fb4ff', '#6a83ec']} /><Firework x={975} y={760} r={110} n={12} turn={12} c={['#ffb3d0', '#e5709d']} />
      {/* the gate */}
      <P d="M0 1900H1080V2340H0Z" c="#3a2f55" />
      <P d="M170 1590H910V1960H170Z" c="#fff3df" /><P d="M650 1590H910V1960H610Z" c="#cdbfae" />
      <P d="M146 1562H934V1602H146Z" c="#fffaf0" /><P d="M640 1562H934V1602H632Z" c="#dccfb8" />
      <P d="M318 1440H762V1562H318Z" c="#fff3df" /><P d="M620 1440H762V1562H606Z" c="#cdbfae" /><P d="M292 1412H788V1446H292Z" c="#fffaf0" /><P d="M620 1412H788V1446H614Z" c="#dccfb8" />
      {[360, 420, 480, 540, 600, 660, 720].map((x) => <P key={x} d={`M${x - 13} 1472h26v62h-26z`} c={x > 610 ? '#a89a8c' : '#d9cab2'} />)}
      <P d="M440 1960V1716Q540 1604 640 1716V1960Z" c="#2b3576" /><P d="M540 1660Q590 1660 640 1716V1960H606V1742Z" c="#1a2154" />
      {[[212, 368], [712, 868]].map(([a, b], i) => <P key={a} d={`M${a} 1960V1768Q${(a + b) / 2} 1684 ${b} 1768V1960Z`} c={i ? '#1a2154' : '#2b3576'} />)}
      <P d="M470 1412L494 1368H586L610 1412Z" c="#cdbfae" />
      <Star x={540} y={1290} r={122} c={['#3d3550', '#0c0a12']} />
      <path d={`M${Array.from({ length: 10 }, (_, i) => { const a = (i * Math.PI) / 5, q = i % 2 ? 0.386 * 122 : 122; return `${540 + Math.sin(a) * q} ${1290 - Math.cos(a) * q}` }).join('L')}Z`} fill="none" stroke="#ffd861" strokeWidth="9" strokeLinejoin="round" />
      {row(1990, 0.62, 13, 11)}{row(2085, 0.86, 10, 21)}{row(2215, 1.2, 7, 34)}
    </Art>
  )
}

export const WALLS: Record<string, ReactNode> = {
  2027: <NewYear />, almanac: <Almanac />, crossover: <Crossover />,
  tower: <Tower />, eyes: <Eyes />, load: <Load />, moon: <Moon />, shore: <Shore />, ops: <Ops />, kente: <Kente />, web: <Web />,
  oware: <Board />, queen: <Queen />, pitch: <Pitch />, 'cup-left': <Halves side={0} />, 'cup-right': <Halves side={1} />,
}

export default function Wallpapers() {
  const q = new URLSearchParams(location.search)
  const only = q.get('only')
  const k = Number(q.get('k')) || 0.24
  return (
    <main style={only ? { position: 'fixed', inset: 0, zIndex: 99 } : { display: 'flex', flexWrap: 'wrap', gap: 12, padding: 12, background: '#777' }}>
      <style>{'.wall *, .wall *::before { animation: none !important; transition: none !important } .wall-who svg { display: block; width: 100%; height: auto; overflow: visible } .wall-who svg > ellipse:first-of-type { display: none } .wall-moon [fill="#4b4658"] { fill: #fff3cf }'}</style>
      {(only ? [only] : Object.keys(WALLS)).map((id) => (
        <div key={id} style={only ? {} : { width: W * k, height: H * k }}>
          <div className="wall" data-wall={id} style={{ position: 'relative', width: W, height: H, overflow: 'hidden', transform: only ? undefined : `scale(${k})`, transformOrigin: '0 0' }}>
            {WALLS[id]}
            {q.has('clock') && <div style={{ position: 'absolute', top: 190, left: 0, right: 0, textAlign: 'center', color: '#fff', font: '600 56px/1.1 system-ui' }}>Monday 28 December<div style={{ font: '600 270px/1 system-ui' }}>9:41</div></div>}
          </div>
        </div>
      ))}
    </main>
  )
}
