import type { ReactNode } from 'react'

// Dev-only: the six ideas the logo was picked from, 3 won (route: /dev/logos), each in a 100×100 box: big, as an app icon,
// tiny, and beside the name. Flat folded paper, no outlines, like the rest of the site now.

const O = ['#ff9b66', '#ff7a3d', '#e85f22', '#c94a14']
const B = ['#8ea6ff', '#5b7cf5', '#3f5fd8', '#2d48b4']
const Y = ['#ffe08a', '#ffc93c', '#f0b420', '#d4950c']
const CREAM = '#fffaec'
const INK = '#1c1512'
/** a piece of paper: points, colour */
const P = ({ d, f }: { d: string; f: string }) => <polygon points={d} fill={f} />
/** the same thing turned half a circle: every L makes a 7 */
const Turned = ({ children }: { children: ReactNode }) => <g transform="rotate(180 50 50)">{children}</g>

/* 1. one strip of paper folded into an L, and the same strip turned round */
const strip = (c: string[]) => (
  <>
    <P d="6,6 36,14 36,64 6,94" f={c[1]} />
    <P d="6,94 36,64 56,64 56,94" f={c[2]} />
    <P d="6,94 36,64 36,78" f={c[3]} />
  </>
)
const Folds = () => <>{strip(O)}<Turned>{strip(B)}</Turned></>

/* 2. the letters square up to each other */
const Eye = ({ x, y, look }: { x: number; y: number; look: number }) => <><circle cx={x} cy={y} r="7.600" fill={CREAM} /><circle cx={x + look * 2.800} cy={y + 0.800} r="3.900" fill={INK} /></>
const FaceOff = () => (
  <>
    <P d="5,6 40,12 40,62 5,94" f={O[1]} />
    <P d="5,94 40,62 57,62 57,94" f={O[2]} />
    <Eye x={14} y={36} look={1} /><Eye x={29.500} y={36} look={1} />
    <P d="6,20 40,30 40,35 6,26" f={O[3]} />
    <P d="95,94 60,88 60,38 95,6" f={B[2]} />
    <P d="95,6 60,38 43,38 43,6" f={B[1]} />
    <Eye x={65} y={25} look={-1} /><Eye x={81} y={25} look={-1} />
    <P d="93,10 58,19 58,24 93,16" f={B[3]} />
  </>
)

/* 3. a playing card: turn it round and the L is a 7 */
const Turn = () => (
  <g transform="rotate(9 50 50)">
    <clipPath id="lg-card"><rect x="17" y="4" width="66" height="92" rx="10" /></clipPath>
    <g clipPath="url(#lg-card)">
      <P d="17,4 83,96 17,96" f={O[1]} />
      <P d="17,4 50,50 17,96" f={O[0]} />
      <P d="17,4 83,4 83,96" f={B[2]} />
      <P d="83,96 50,50 83,4" f={B[1]} />
    </g>
    <path d="M25 43H38V75H57V88H25Z" fill={CREAM} />
    <Turned><path d="M25 43H38V75H57V88H25Z" fill={CREAM} /></Turned>
  </g>
)

/* 4. one crown, and both of them have hold of it */
const Crown = () => (
  <>
    <g transform="translate(3 3) scale(.93) rotate(-6 14 88)">
      <P d="6,28 28,50 50,14 43,32 55,44 44,58 52,71 14,71" f={O[1]} />
      <P d="6,28 28,50 14,71" f={O[2]} />
      <P d="28,50 50,14 43,32 44,58" f={O[0]} />
      <P d="14,75 53,75 47,90 17,90" f={O[2]} />
    </g>
    <g transform="translate(5 3) scale(.93) rotate(6 86 88)">
      <P d="94,28 72,50 50,14 43,32 55,44 44,58 52,71 86,71" f={B[1]} />
      <P d="94,28 72,50 86,71" f={B[2]} />
      <P d="72,50 50,14 43,32 55,44" f={B[0]} />
      <P d="86,75 53,75 47,90 83,90" f={B[2]} />
    </g>
  </>
)

/* 5. Ops herself, with the L and the 7 for eyes */
const Ops = () => (
  <>
    <P d="10,12 80,5 95,14 91,76 16,80 5,68" f="#3a3542" />
    <P d="80,5 95,14 91,76 78,70" f="#25212c" />
    <P d="10,12 80,5 76,13 16,19" f="#575064" />
    <P d="15,20 76,14 74,66 18,69" f="#14121a" />
    <P d="15,20 76,14 20,58" f="#201d28" />
    <path d="M25 29H33V43H42V51H25Z" fill={O[1]} />
    <path d="M66 49H58V35H49V27H66Z" fill={B[0]} />
    <path d="M35 58Q47 65 58 55" fill="none" stroke={Y[1]} strokeWidth="4.500" strokeLinecap="round" />
    <P d="50,88 24,79 26,99" f={O[1]} /><P d="50,88 24,79 25,89" f={O[0]} />
    <P d="50,88 76,79 74,99" f={B[1]} /><P d="50,88 76,79 75,89" f={B[0]} />
    <P d="44,83 56,83 57,94 43,94" f={Y[1]} />
  </>
)

/* 6. two rivals nose to nose; the space between them is the cup */
const face = (c: string[]) => (
  <>
    <P d="0,0 22,0 32,18 30,28 45,46 38,51 42,58 38,63 42,71 35,80 25,82 20,100 0,100" f={c[1]} />
    <P d="0,0 22,0 32,18 30,28 14,40" f={c[0]} />
    <P d="0,100 20,100 25,82 35,80 14,62" f={c[2]} />
    <P d="17,32 30,36 28,40 18,37" f={INK} />
  </>
)
const Cup = () => (
  <>
    <clipPath id="lg-cup"><rect width="100" height="100" rx="24" /></clipPath>
    <g clipPath="url(#lg-cup)">
      <rect width="100" height="100" fill={Y[1]} />
      <P d="50,0 100,0 100,100 50,100" f={Y[2]} />
      {face(O)}
      <g transform="translate(100 0) scale(-1 1)">{face(B)}</g>
    </g>
  </>
)

const MARKS: { name: string; say: string; tile: string; art: ReactNode; full?: boolean }[] = [
  { name: 'Two folds', say: 'Today’s L and 7, folded from strips of paper. The safe step: people will still know it.', tile: '#ffd45c', art: <Folds /> },
  { name: 'Face-off', say: 'The L and the 7 come alive and square up. Belongs with your paper characters.', tile: '#ffd45c', art: <FaceOff /> },
  { name: 'Turn the card', say: 'A playing card. Turn it round and the L becomes the 7.', tile: '#ffe9b0', art: <Turn /> },
  { name: 'Torn crown', say: 'One crown, two people pulling at it.', tile: '#ffe9b0', art: <Crown /> },
  { name: 'Ops', say: 'Ops as the face of the app, with the L and the 7 for eyes.', tile: '#ffd45c', art: <Ops /> },
  { name: 'Nose to nose', say: 'Two rivals staring each other down. The gap between them is the cup.', tile: Y[1], art: <Cup />, full: true },
]

const Svg = ({ art, size, box = '0 0 100 100' }: { art: ReactNode; size: number; box?: string }) => <svg width={size} height={size} viewBox={box} aria-hidden="true">{art}</svg>
const Icon = ({ m, size }: { m: (typeof MARKS)[number]; size: number }) => (
  <span style={{ display: 'grid', placeItems: 'center', width: size, height: size, borderRadius: size * 0.24, background: m.tile, flex: 'none', overflow: 'hidden' }}>
    <Svg art={m.art} size={m.full ? size : size * 0.72} />
  </span>
)
const Word = ({ size, light }: { size: number; light?: boolean }) => <b style={{ fontSize: size, letterSpacing: '-.035em', whiteSpace: 'nowrap', color: light ? CREAM : INK }}>Lash <span style={{ color: light ? '#ff9b66' : '#d9440d' }}>vs</span> Seven</b>

export default function LogoLab() {
  return (
    <main style={{ minHeight: '100dvh', padding: 'clamp(16px, 4vw, 48px)', background: '#f3e8cf', color: INK, fontFamily: '"Bricolage Grotesque", system-ui, sans-serif' }}>
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 330px), 1fr))', gap: 20 }}>
        {MARKS.map((m, i) => (
          <section key={m.name} data-logo={i + 1} style={{ borderRadius: 30, background: CREAM, overflow: 'hidden' }}>
            <div style={{ display: 'grid', placeItems: 'center', padding: '34px 0 26px' }}><Svg art={m.art} size={190} /></div>
            <div style={{ padding: '0 24px 22px' }}>
              <h2 style={{ margin: 0, font: 'inherit', fontWeight: 800, textTransform: 'none', fontSize: 27, letterSpacing: '-.03em' }}>{i + 1}. {m.name}</h2>
              <p style={{ margin: '4px 0 20px', fontSize: 16, lineHeight: 1.35, minHeight: '2.7em' }}>{m.say}</p>
              <div style={{ display: 'flex', alignItems: 'end', gap: 16 }}>
                <Icon m={m} size={76} /><Icon m={m} size={44} /><Svg art={m.art} size={30} /><Svg art={m.art} size={16} />
              </div>
            </div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 12, padding: '16px 24px', background: '#fff3d6' }}><Svg art={m.art} size={40} /><Word size={24} /></div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 12, padding: '16px 24px', background: '#1a6650' }}><Svg art={m.art} size={40} /><Word size={24} light /></div>
          </section>
        ))}
      </div>
    </main>
  )
}
