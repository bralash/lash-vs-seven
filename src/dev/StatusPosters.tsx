import type { ReactNode } from 'react'
import { LogoMark } from '../components/Logo'
import { PAPER } from '../components/crew/paper'
import type { Look } from '../components/crew/paper/faces'
import { PaperFigure, PaperHead } from '../components/crew/paper/kit'
import type { Wear } from '../components/faces/wardrobe'
import type { OpsStyle } from '../components/OpsFace'
import { GAMES } from '../games/registry'
import { THROW_ART } from '../match/throwArt'
import { ICONS } from '../pages/home/icons'

/*
 * Dev-only (route: /dev/status): the pictures people put on their WhatsApp status to bring friends in.
 * Each is 1080×1920. WhatsApp lays its own words over the top 200 and bottom 220, so nothing that has to
 * be read goes there. They're photographed into public/status/ (<id>.png to share, <id>.webp to show);
 * pages/Status.tsx lists them. /dev/status?only=<id> is one of them, full size.
 */

const INK = '#1c1512'
const CREAM = '#fffaec'

/** a character by where their feet are (x: the middle) */
function Who({ who, mood, x, y, w, turn = 0, wear, flip }: { who: OpsStyle; mood: Look; x: number; y: number; w: number; turn?: number; wear?: string[]; flip?: boolean }) {
  return (
    <div style={{ position: 'absolute', left: x - w / 2, top: y - (w * 338) / 300, width: w, transform: `rotate(${turn}deg)${flip ? ' scaleX(-1)' : ''}`, transformOrigin: '50% 60%' }}>
      <PaperFigure who={PAPER[who]} mood={mood} wear={wear as Wear} plain still />
    </div>
  )
}
const Say = ({ children, y, size, colour = INK, x = 70, align = 'left' }: { children: ReactNode; y: number; size: number; colour?: string; x?: number; align?: 'left' | 'center' }) => (
  <h1 style={{ position: 'absolute', left: x, right: x, top: y, margin: 0, font: `800 ${size}px/.92 "Bricolage Grotesque"`, letterSpacing: '-.05em', textTransform: 'none', textAlign: align, color: colour }}>{children}</h1>
)
const Sub = ({ children, y, colour = INK, x = 78, size = 50, align = 'left' }: { children: ReactNode; y: number; colour?: string; x?: number; size?: number; align?: 'left' | 'center' }) => (
  <p style={{ position: 'absolute', left: x, right: x, top: y, margin: 0, font: `700 ${size}px/1.1 "Bricolage Grotesque"`, letterSpacing: '-.03em', textAlign: align, color: colour }}>{children}</p>
)
/** where to play: the same slip on every one of them */
const Link = ({ y = 1548 }: { y?: number }) => (
  <div style={{ position: 'absolute', left: 60, right: 60, top: y, height: 140, display: 'flex', alignItems: 'center', gap: 18, padding: '0 34px 0 22px', borderRadius: 46, background: CREAM, color: INK }}>
    <LogoMark className="st-logo" />
    <div>
      <div style={{ font: '800 51px/1 "Bricolage Grotesque"', letterSpacing: '-.04em' }}>lash-vs-seven.web.app</div>
      <div style={{ marginTop: 7, font: '600 33px/1 "Bricolage Grotesque"', letterSpacing: '-.02em' }}>Free, and nothing to download</div>
    </div>
  </div>
)
const Rays = ({ x, y, colour = '#fff', o = 0.2, n = 16 }: { x: number; y: number; colour?: string; o?: number; n?: number }) => (
  <svg viewBox="0 0 1080 1920" style={{ position: 'absolute', inset: 0 }} fill={colour} opacity={o}>
    {Array.from({ length: n }, (_, i) => <path key={i} d={`M${x} ${y}L${x + 2400} ${y - (2400 * Math.tan(Math.PI / n / 2))}V${y + 2400 * Math.tan(Math.PI / n / 2)}Z`} transform={`rotate(${(i * 360) / n + 6} ${x} ${y})`} />)}
  </svg>
)
const Art = ({ children }: { children: ReactNode }) => <svg viewBox="0 0 1080 1920" style={{ position: 'absolute', inset: 0 }}>{children}</svg>
const Thing = ({ id, x, y, s, turn = 0 }: { id: keyof typeof THROW_ART; x: number; y: number; s: number; turn?: number }) => (
  <svg viewBox="0 0 40 40" style={{ position: 'absolute', left: x - s / 2, top: y - s / 2, width: s, height: s, overflow: 'visible', transform: `rotate(${turn}deg)` }}>{(THROW_ART[id] as () => ReactNode)()}</svg>
)
const P = ({ d, f }: { d: string; f: string }) => <polygon points={d} fill={f} />

/** a trotro in paper, side on: three heads at the windows and one seat going */
const Trotro = () => (
  <>
    <Art>
      <ellipse cx="560" cy="1492" rx="520" ry="26" fill="#0f3d2c" opacity=".3" />
      <P d="70,900 930,900 1000,960 1062,1190 1062,1440 40,1440 40,930" f="#fffaf0" />
      <P d="40,1190 1062,1190 1062,1440 40,1440" f="#ff7a3d" />
      <P d="560,1190 1062,1190 1062,1440 500,1440" f="#e85f22" />
      <P d="70,900 930,900 1000,960 40,960 40,930" f="#e9dcc0" />
      <P d="90,850 860,850 900,900 60,900" f="#7a4a2c" />
      {[[120, 770, 190, 80, '#5b7cf5', '#3f5fd8'], [330, 740, 150, 110, '#ffc93c', '#f0b420'], [500, 785, 230, 65, '#e0607a', '#b8415c'], [745, 765, 90, 85, '#45b07c', '#2f8f60']].map(([x, y, w, h, a, b]) => (
        <g key={x}><rect x={x} y={y} width={w} height={h} rx="10" fill={a as string} /><P d={`${+x + +w * 0.55},${y} ${+x + +w},${y} ${+x + +w},${+y + +h} ${+x + +w * 0.4},${+y + +h}`} f={b as string} /></g>
      ))}
      {[80, 296, 512].map((x) => <g key={x}><rect x={x} y="985" width="196" height="180" rx="20" fill="#9fd8f2" /><P d={`${x + 120},985 ${x + 176},985 ${x + 96},1165 ${x + 40},1165`} f="#c4e9f8" /></g>)}
      <rect x="728" y="985" width="126" height="180" rx="20" fill="#1c1512" />
      <P d="884,985 965,985 1022,1165 884,1165" f="#9fd8f2" />
      <circle cx="1040" cy="1262" r="18" fill="#ffe08a" />
      {[230, 850].map((x) => <g key={x}><circle cx={x} cy="1440" r="78" fill="#2a2430" /><circle cx={x} cy="1440" r="38" fill="#d9cdb4" /><path d={`M${x} 1402a38 38 0 0 1 0 76z`} fill="#b8a988" /></g>)}
    </Art>
    {([['die', 'win', 178], ['cyclops', 'idle', 394], ['queen', 'smug', 610]] as const).map(([who, mood, x]) => (
      <div key={who} style={{ position: 'absolute', left: x - 82, top: 996, width: 164, height: 169, display: 'grid', placeItems: 'end center', overflow: 'hidden', borderRadius: 18 }}><PaperHead who={PAPER[who]} mood={mood} size={158} /></div>
    ))}
    <div style={{ position: 'absolute', left: 728, top: 1040, width: 126, textAlign: 'center', font: '800 48px/1 "Bricolage Grotesque"', letterSpacing: '-.04em', color: '#ffc93c' }}>You?</div>
    <div style={{ position: 'absolute', left: 340, top: 1238, width: 470, font: '800 66px/1 "Bricolage Grotesque"', letterSpacing: '-.04em', color: CREAM }}>No Mercy</div>
  </>
)

const SHOWN = GAMES.filter((g) => !g.hidden && g.status === 'live')

export const POSTERS: Record<string, { bg: string; art: ReactNode }> = {
  tonight: { bg: '#ffc93c', art: (
    <>
      <Rays x={540} y={1050} o={0.26} />
      <Say y={236} size={196}>Who’s losing tonight?</Say>
      <Who who="brute" mood="smug" x={820} y={1370} w={560} />
      <Who who="titan" mood="smug" x={250} y={1360} w={530} />
      <Who who="queen" mood="win" x={545} y={1385} w={470} />
      <Who who="trotro" mood="win" x={890} y={1552} w={400} />
      <Who who="bot" mood="shock" x={185} y={1552} w={390} />
      <Who who="cyclops" mood="smug" x={540} y={1556} w={390} />
      <Link />
    </>
  ) },
  nobody: { bg: '#ff8a68', art: (
    <>
      <Rays x={540} y={900} o={0.2} />
      <Say y={236} size={160}>I’ve run out of people to beat.</Say>
      <Who who="titan" mood="ouch" x={250} y={1500} w={430} turn={-84} />
      <Who who="bat" mood="ouch" x={800} y={1510} w={420} turn={82} />
      <Who who="die" mood="sulk" x={545} y={1500} w={410} turn={12} />
      <Who who="prime" mood="ouch" x={385} y={1330} w={390} turn={-70} />
      <Who who="spider" mood="sulk" x={745} y={1330} w={360} turn={64} />
      <Who who="addo" mood="win" x={545} y={1150} w={470} wear={['crown']} />
      <Link />
    </>
  ) },
  trotro: { bg: '#7fd0a8', art: (
    <>
      <Art><P d="0,1420 1080,1420 1080,1920 0,1920" f="#58a883" /><P d="0,1590 1080,1590 1080,1920 0,1920" f="#4a9674" /></Art>
      <Say y={240} size={218}>One more! One more!</Say>
      <Sub y={672} size={54}>Then we move.</Sub>
      <Trotro />
      <Link y={1560} />
    </>
  ) },
  kenkey: { bg: '#ffa9c8', art: (
    <>
      <Art>
        <ellipse cx="540" cy="1180" rx="500" ry="330" fill="#e688ad" />
        <ellipse cx="540" cy="1150" rx="490" ry="318" fill={CREAM} /><ellipse cx="540" cy="1150" rx="390" ry="240" fill="#efe2c4" />
      </Art>
      <Say y={236} size={206}>Loser buys the kenkey.</Say>
      <Thing id="tilapia" x={655} y={1110} s={540} turn={-14} />
      <Thing id="kenkey" x={345} y={1080} s={400} turn={-8} />
      <Thing id="tomato" x={560} y={1335} s={130} turn={12} />
      <Who who="anansi" mood="win" x={215} y={1590} w={400} />
      <Who who="warrior" mood="shock" x={860} y={1590} w={410} />
      <Link />
    </>
  ) },
  ops: { bg: '#5a3fa8', art: (
    <>
      <Rays x={540} y={1150} colour="#b9a5ff" o={0.22} />
      <Say y={236} size={198} colour={CREAM}>Nobody to play with? Play me.</Say>
      <Who who="screen" mood="smug" x={540} y={2010} w={1130} />
      <Link />
    </>
  ) },
  lost: { bg: '#8fbfe8', art: (
    <>
      <Art>
        {Array.from({ length: 26 }, (_, i) => { const x = 345 + ((i * 137) % 420), y = 1010 + ((i * 211) % 480); return <P key={i} d={`${x},${y} ${x + 9},${y + 4} ${x - 4},${y + 46} ${x - 13},${y + 42}`} f="#d9efff" /> })}
        <P d="250,960 330,850 450,870 520,770 680,790 730,870 830,880 870,985 800,1050 320,1050" f="#fffaf0" />
        <P d="520,770 680,790 730,870 830,880 870,985 800,1050 560,1050 640,930" f="#cfdbe8" />
        <ellipse cx="540" cy="1520" rx="330" ry="34" fill="#5f93c2" />
      </Art>
      <Say y={236} size={192}>I lost at Ludo. Don’t talk to me.</Say>
      <Who who="bot" mood="sulk" x={540} y={1525} w={400} />
      <Link />
    </>
  ) },
  games: { bg: '#fff0c4', art: (
    <>
      <Say y={236} size={176}>Every game you argue about.</Say>
      <div style={{ position: 'absolute', left: 60, right: 60, top: 760, display: 'grid', gridTemplateColumns: 'repeat(6, 1fr)', gap: 18 }}>
        {SHOWN.slice(0, 24).map((g) => <div key={g.slug} style={{ aspectRatio: '1', borderRadius: 34, background: ICONS[g.slug]?.bg, display: 'grid', placeItems: 'center', boxShadow: '0 0 0 4px #1c15120f' }}><svg viewBox="0 0 48 48" width="124" fill="none" strokeWidth="2.500" strokeLinecap="round" strokeLinejoin="round">{ICONS[g.slug]?.art}</svg></div>)}
      </div>
      <Link />
    </>
  ) },
  card: { bg: '#fff', art: (
    <>
      <Art><P d="0,0 1080,1920 0,1920" f="#ff8f5e" /><P d="0,0 540,960 0,1920" f="#ff9f73" /><P d="0,0 1080,0 1080,1920" f="#5b7cf5" /><P d="1080,1920 540,960 1080,0" f="#7590fa" /></Art>
      <div style={{ position: 'absolute', inset: 0, transform: 'rotate(180deg)' }}>
        <Who who="die" mood="sulk" x={330} y={1700} w={560} />
        <Say y={1240} x={570} size={196} colour={CREAM}>You lose.</Say>
      </div>
      <Who who="trotro" mood="win" x={330} y={1582} w={600} />
      <Say y={1150} x={680} size={206}>I win.</Say>
      <Link y={1590} />
    </>
  ) },
}

export default function StatusPosters() {
  const only = new URLSearchParams(location.search).get('only')
  const ids = only ? [only] : Object.keys(POSTERS)
  return (
    <main style={only ? { position: 'fixed', inset: 0, zIndex: 99 } : { display: 'flex', flexWrap: 'wrap', gap: 16, padding: 16, background: '#444' }}>
      <style>{'.st-poster *, .st-poster *::before { animation: none !important; transition: none !important } .st-logo { width: 116px; height: 116px; flex: none }'}</style>
      {ids.map((id) => (
        <div key={id} style={only ? {} : { width: 324, height: 576 }}>
          <div className="st-poster" data-poster={id} style={{ position: 'relative', width: 1080, height: 1920, overflow: 'hidden', background: POSTERS[id].bg, transform: only ? undefined : 'scale(.3)', transformOrigin: '0 0' }}>{POSTERS[id].art}</div>
        </div>
      ))}
    </main>
  )
}
