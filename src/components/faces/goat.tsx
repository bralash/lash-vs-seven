import type { Lines } from '../../match/opsLines'
import { P } from '../crew/paper/folds'
import type { OpsMood } from '../OpsFace'
import { BLUSH, DROP, HEARTS, Head, InsideHead, INK, RAIN, SPARKLE, STEAM, VEIN, ZZ, brows, eyes, mouth, type Faces } from './parts'

/*
 * GOAT (he): a small, quiet number 10 with a magic left foot, a neat brown beard and a sky-blue and
 * white striped shirt (no badge, no sponsor: keep it that way). He keeps the ball up on his head
 * while he thinks, lifts his World Cup and points at the sky when he wins, and when he loses he pulls his
 * shirt up over his face. He throws golden balls: he has won so many he can spare a few.
 */

const SKIN = '#ecb98f'
const HAIR = '#5f3a1e'
const BEARD = '#8f5630'
const LIP = '#ffe9d6'
const IRIS = '#6b4423'
const SKY = '#7cc3ee'

type Own = { /** his World Cup, held up */ cup?: boolean; /** fingers pointing at the sky */ sky?: boolean; /** keeping the ball up on his head */ ball?: boolean; /** shirt pulled up over his mouth */ shirt?: boolean }

/** His shirt held up by the shoulders, name and number to you, for his taunt (match/Taunts.tsx). */
export function ShirtArt() {
  const stripes = [22, 38, 54, 70]
  return (
    <svg viewBox="0 0 100 88" aria-hidden="true">
      <P d="M30 4L44 10H56L70 4L98 20L88 40L78 35V86H22V35L12 40L2 20Z" c="#fdfeff" />
      {stripes.map((x) => <P key={x} d={`M${x} ${x === 22 ? 35 : 8}h8V86h-8z`} c={SKY} />)}
      <P d="M30 4L2 20L12 40L22 35V12Z" c="#a5d8f5" /><P d="M70 4L98 20L88 40L78 35V12Z" c="#549fd0" />
      <P d="M60 8L70 4L78 9V86H60Z" c="#12293d1f" /><P d="M36 4H64L56 13H44Z" c="#1d2f4d" />
      <g fontFamily="'Bricolage Grotesque', system-ui, sans-serif" fontWeight="800" textAnchor="middle" fill="#1d2f4d" stroke="#fdfeff" strokeWidth="5" strokeLinejoin="round" paintOrder="stroke">
        <text x="50" y="32" fontSize="17">GOAT</text>
        <text x="50" y="75" fontSize="46" letterSpacing="-2">10</text>
      </g>
    </svg>
  )
}

/** His World Cup: our own gold trophy, a folded globe on a twist of gold with two green bands. It stands on 0,0 and is 104 tall. */
export const Cup = () => (
  <>
    <P d="M-18 0L-15-22H15L18 0Z" c="#d99a20" /><P d="M-18 0L-15-22H-4L-5 0Z" c="#f3b83a" />
    <P d="M-17.300-5L-16.700-10H16.700L17.300-5ZM-15.900-15L-15.300-20H15.300L15.900-15Z" c="#2f8f5b" />
    <P d="M-12-22L-6-46L-22-76L0-66L22-76L6-46L12-22Z" c="#f3b83a" /><P d="M-12-22L-6-46L-22-76L0-66L-2-46L2-22Z" c="#ffe08a" /><P d="M12-22L6-46L22-76L10-71L2-46L6-22Z" c="#c4861a" />
    <P d="M-9-104H9L21-92V-75L9-63H-9L-21-75V-92Z" c="#f3b83a" /><P d="M-9-104H9L-2-88L-21-75V-92Z" c="#ffe08a" /><P d="M21-92V-75L9-63H-9L12-76Z" c="#c4861a" />
    <P d="M-3-98L8-95L6-84L-4-80L-9-89ZM4-77L12-81L11-71L5-69Z" c="#fff2c4" />
  </>
)

/** The goal his Golazo ends up in (a 200×120 box): two posts, a bar, and a net that bulges at the top corner. */
export function GoalArt({ width }: { width: number }) {
  const net = [
    ...Array.from({ length: 11 }, (_, i) => `M${18 + i * 16.4} 12L${26 + i * 14.8} 110`),
    ...Array.from({ length: 6 }, (_, i) => `M${14 + i * 1.6} ${28 + i * 16}H${186 - i * 1.6}`),
  ].join('')
  return (
    <svg viewBox="0 0 200 120" width={width} height={width * 0.6} aria-hidden="true">
      <path d="M12 10H188L176 112H24Z" fill="#12293d" opacity=".34" />
      <g className="ult__net">
        <path d={net} stroke="#fff" strokeWidth="1.6" fill="none" opacity=".85" />
      </g>
      <P d="M4 4H196V13H4Z" c="#fffdf6" /><P d="M4 9H196V13H4Z" c="#d9e3ea" />
      <P d="M4 4H13V118H4Z" c="#fffdf6" /><P d="M9 13H13V118H9Z" c="#d9e3ea" />
      <P d="M187 4H196V118H187Z" c="#e9f0f4" /><P d="M192 13H196V118H192Z" c="#c3d0d9" />
    </svg>
  )
}

const FACES: Faces<Own> = {
  idle: { brow: 'flat', eyes: 'glare', mouth: 'smile' },
  think: { brow: 'raised', eyes: 'side', mouth: 'flat', own: { ball: true } },
  win: { brow: 'raised', eyes: 'happy', mouth: 'grin', own: { sky: true, cup: true } },
  lose: { brow: 'sad', eyes: 'shut', mouth: 'frown', own: { shirt: true } },
  draw: { brow: 'flat', eyes: 'line', mouth: 'flat' },

  hello: { brow: 'raised', eyes: 'happy', mouth: 'smile', own: { sky: true } },
  wait: { brow: 'one', eyes: 'side', mouth: 'flat', own: { ball: true } },
  sleep: { brow: 'flat', eyes: 'shut', mouth: 'o', wash: '#000', extra: ZZ },
  smug: { brow: 'one', eyes: 'wink', mouth: 'smirk' },
  sorry: { brow: 'sad', eyes: 'happy', mouth: 'grin', extra: DROP },
  nervous: { brow: 'sad', eyes: 'small', mouth: 'zig', extra: DROP },
  panic: { brow: 'raised', eyes: 'wide', mouth: 'o', extra: DROP },
  ouch: { brow: 'sad', eyes: 'x', mouth: 'o' },
  gotcha: { brow: 'angry', eyes: 'wink', mouth: 'grin', extra: SPARKLE },
  wow: { brow: 'raised', eyes: 'wide', mouth: 'o' },
  pity: { brow: 'sad', eyes: 'line', mouth: 'frown' },
  lucky: { brow: 'raised', eyes: 'star', mouth: 'grin', own: { sky: true } },
  unlucky: { brow: 'sad', eyes: 'small', mouth: 'frown', extra: RAIN, own: { shirt: true } },
  gg: { brow: 'flat', eyes: 'happy', mouth: 'smile' },
  salty: { brow: 'furious', eyes: 'glare', mouth: 'grit', wash: 'var(--strike)', extra: STEAM },
  love: {
    brow: 'raised',
    eyes: 'heart',
    mouth: 'smile',
    extra: (
      <>
        {BLUSH}
        {HEARTS}
      </>
    ),
  },
  giggle: { brow: 'raised', eyes: 'squint', mouth: 'grin', extra: BLUSH },
  angry: {
    brow: 'furious',
    eyes: 'glare',
    mouth: 'roar',
    wash: 'var(--strike)',
    extra: (
      <>
        {VEIN}
        {STEAM}
      </>
    ),
  },
}

/** a hand with one finger up, at x */
const finger = (x: number) => (
  <g transform={`translate(${x} 0)`}>
    <path d="M4-14h6V6H4z" fill={SKIN} />
    <rect x="0" y="4" width="14" height="13" rx="3" fill={SKIN} />
    <rect x="1" y="17" width="12" height="7" fill="#fdfeff" />
  </g>
)

export function Goat({ mood }: { mood: OpsMood }) {
  const f = FACES[mood]
  const own = f.own ?? {}
  return (
    <>
      <Head fill={SKIN}>
        <clipPath id="opsf-goat-clip">
          <InsideHead />
        </clipPath>
        <g clipPath="url(#opsf-goat-clip)">
          {/* the beard: sideburns, moustache and jaw, trimmed close */}
          <path d="M9 40h6l4 14q12 6 18 4 10-5 20 0 6 2 18-4l4-14h6v36q-10 12-38 13Q19 88 9 76z" fill={BEARD} />
          {/* short at the sides, brushed over on top */}
          <path d="M9 10h76v30h-6l-3-13q-12 2-25-5-14 8-31 6l-5 12H9z" fill={HAIR} />
          <path d="M26 16q14 3 26-3M56 14q8 5 16 5" stroke="#8a5a30" strokeWidth="3" strokeLinecap="round" fill="none" />
          {/* the shirt: sky and white stripes */}
          <path d="M9 94V83q18 5 38 5t38-5v11z" fill="#fdfeff" />
          <path d="M15 84h8v10h-8zM31 86h8v8h-8zM55 86h8v8h-8zM71 84h8v10h-8z" fill={SKY} />
          {f.wash && <rect x="9" y="10" width="76" height="84" fill={f.wash} opacity={f.wash === '#000' ? 0.3 : 0.22} />}
        </g>
        {brows(f.brow, 4)}
        <g className="opsf-eyes">{eyes(f.eyes, IRIS)}</g>
        {own.shirt ? (
          // the shirt over his mouth and nose, hem and all
          <g className="opsf-plate" clipPath="url(#opsf-goat-clip)">
            <path d="M9 56q38-10 76 0v38H9z" fill="#fdfeff" />
            <path d="M15 54.500l8-1.500v41h-8zM31 51.700l8-.5v43h-8zM55 51.200l8 .5v42h-8zM71 53l8 1.500V94h-8z" fill={SKY} />
            <path d="M9 56q38-10 76 0" stroke={INK} strokeWidth="3.5" fill="none" />
          </g>
        ) : (
          mouth(f.mouth, LIP)
        )}
      </Head>
      {own.ball && (
        <g className="opsf-keepup">
          <circle cx="47" cy="-5" r="11" fill="#fff" stroke={INK} strokeWidth="3" />
          <path d="M47-10l5 3.600-2 5.800h-6l-2-5.800z" fill={INK} />
          <path d="M47-10v-5M52-6.400l5-2M50-.6l3 5M44-.6l-3 5M42-6.400l-5-2" stroke={INK} strokeWidth="1.800" />
        </g>
      )}
      {own.sky && (
        <g className="opsf-vee" stroke={INK} strokeWidth="2.500" strokeLinejoin="round">
          {finger(-9)}
          {!own.cup && finger(89)}
        </g>
      )}
      {own.cup && (
        <g className="opsf-vee">
          <g transform="translate(99 24) scale(.4)">
            <g stroke={INK} strokeWidth="12" strokeLinejoin="round"><Cup /></g>
            <Cup />
          </g>
        </g>
      )}
      {f.extra}
    </>
  )
}

/** What GOAT says: quiet, polite, a little Spanish, and quite sure how this ends. */
export const GOAT_LINES: Lines = {
  taunt: ['Qué mirás, bobo?', 'Remember the number', 'Here. Frame it'],
  taunted: ['Andá pa’ allá', 'You want my shirt? After the game'],
  ulted: ['Nice goal. I have more', 'Play on, play on'],
  hello_easy: ['Hola. A friendly?', 'Just a kickabout'],
  hello_medium: ['Vamos', 'Give me the ball'],
  hello_hard: ['This is a final', 'I only know how to win these'],
  took: ['Nutmeg', 'Gol!', 'Too easy with the left'],
  lost: ['Ref!', 'That was a foul', 'Okay. My ball now'],
  lucky: ['In off the post!', 'The ball loves me'],
  unlucky: ['Off the bar!', 'VAR. I want VAR'],
  crushing: ['Should I use my right foot?', 'Olé. Olé'],
  ahead: ['Tranquilo', 'Keep the ball, keep the lead'],
  losing: ['There are still minutes left', 'I have come back from worse'],
  behind: ['It’s only half time', 'One pass. That’s all I need'],
  blunder: ['Own goal?', 'I saw that gap'],
  brilliant: ['Golazo', 'You should play for us'],
  hurry: ['Ref, time wasting', 'Added time…'],
  sleep: ['Walking. I do that', 'Zzz… extra time…'],
  fire_ahead: ['Hot? I play in summer', 'Tranquilo, amigo'],
  fire_behind: ['Good spell. It will pass', 'Enjoy the first half'],
  fire_level: ['Game on', 'Vamos, then'],
  lol_behind: ['Laugh now. Ninety minutes is long', 'We’ll see at full time'],
  lol: ['Jajaja', 'Good one'],
  wow_ahead: ['I practised that', 'Just the left foot'],
  wow: ['Qué golazo', 'Even I clapped'],
  grr_ahead: ['Shake hands?', 'It’s only a game. I say that when I win'],
  grr: ['Easy. You’ll get a card', 'Breathe, amigo'],
  gg: ['Good game. Swap shirts?', 'Bien jugado'],
  hurry_mine: ['I’m looking for the pass', 'Walking. Then boom'],
  hurry_yours: ['Your kick-off', 'Play it, amigo'],
  win_final_hard: ['Another one for the shelf', 'GOAT. It’s on the shirt'],
  win_final: ['Gracias. Good game', 'Full time. Well played'],
  lose_final_hard: ['Second leg. Now', 'I’m not retiring on that'],
  lose_final: ['You were better today', 'Bien jugado. Really'],
  draw_final: ['Penalties?', 'A point each'],
  hit_1: ['Foul!', 'Ay!', 'Ref, you saw that?'],
  hit_2: ['That’s a yellow', 'My beard!'],
  hit_3: ['RED CARD', 'Okay. Give me the ball'],
  throw_back: ['Catch. I have eight', 'Top corner', 'Free kick!'],
  poke_1: ['Hola', 'Yes?'],
  poke_2: ['An autograph?', 'One photo, okay'],
  poke_3: ['I’m warming up', 'Eh, amigo'],
  poke_4: ['Qué mirás?', 'That’s a foul'],
  poke_5: ['Yellow card', 'Last warning'],
  poke_6: ['RED CARD!', 'Off! Off the pitch!'],
  sulk: ['…', 'No interviews', 'I’m in the tunnel'],
  pet: ['Gracias', 'Mm. Like a cup, but softer', 'That’s nice'],
  results_win: ['Rematch? I have time', 'Swap shirts?'],
  results_lose: ['Your day today', 'Next match, amigo'],
  results_draw: ['Penalties?', 'Fair result'],
}
