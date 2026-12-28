import { useLayoutEffect, useMemo, useRef, type CSSProperties, type ReactNode } from 'react'
import { P } from '../components/crew/paper/folds'
import { PAPER } from '../components/crew/paper'
import { Limb, PaperFigure, PaperHead } from '../components/crew/paper/kit'
import type { OpsMood, OpsStyle } from '../components/OpsFace'
import { GoalArt } from '../components/faces/goat'
import { TruckArt } from '../components/faces/opstimus'
import { TrotroArt } from '../components/faces/trotrops'
import { WebArt } from '../components/faces/spidops'
import type { useSound } from '../lib/sound'
import { ItemArt, type Item } from './Throws'
import type { Geo } from './Ultimates'
import { PIPS } from './ultArt'

/*
 * Everyone's second ultimate (the first ones, and how they're earned and fired, are in Ultimates.tsx). The two take
 * turns. Kratops' Frozen Axe ices the board over, then shatters it; Thanops pulls the moon down on it; Spidops drops
 * in on a thread and turns the whole game upside down; Opstimus' truck stands up into a giant; Hulkops claps the
 * pieces away; Ghops goes to night vision and finds your rival; Anansops juggles with all eight; Trotrops arrives
 * overloaded and sheds his load; Batops swings across behind his cape; Yaa Asantewops weaves a kente over the board;
 * Addo D addresses the nation; GOAT bends a free kick over a wall of your rivals; Die hits the jackpot; Cyclops
 * blinks, and so does the screen; Bot's drones pick the game up and drop it; and Ops pretends it has crashed.
 * Looks only, like the first ones. They're drawn over the board, so they work on the 3D ones too.
 */

export type Ult2 = 'freeze' | 'meteor' | 'flip' | 'transform' | 'clap' | 'nightvision' | 'juggle' | 'overload' | 'grapple' | 'kente' | 'address' | 'freekick' | 'jackpot' | 'blink' | 'drones' | 'crash'

export const SECOND_OF: Record<OpsStyle, Ult2> = {
  warrior: 'freeze', titan: 'meteor', spider: 'flip', prime: 'transform', brute: 'clap', ghost: 'nightvision', anansi: 'juggle', trotro: 'overload',
  bat: 'grapple', queen: 'kente', addo: 'address', goat: 'freekick', die: 'jackpot', cyclops: 'blink', bot: 'drones', screen: 'crash',
}

/** how long it runs, when it lands, what the faces it lands on wear, the face it's fired with; `say` is when the words come up */
export const SECONDS: Record<Ult2, { name: string; said: string; ms: number; hit: number; say: number; mark: Item | null; mood: OpsMood }> = {
  freeze: { name: 'Frozen Axe', said: 'Stay cold.', ms: 3100, hit: 1650, say: 1750, mark: 'axe', mood: 'angry' },
  meteor: { name: 'Moonfall', said: 'I used the moon.', ms: 3100, hit: 1150, say: 1400, mark: 'stone', mood: 'gotcha' },
  flip: { name: 'Upside Down', said: 'Better from up here.', ms: 3600, hit: 900, say: 1500, mark: 'web', mood: 'smug' },
  transform: { name: 'Transform', said: 'One shall stand.', ms: 3300, hit: 1350, say: 1650, mark: null, mood: 'gotcha' },
  clap: { name: 'Thunderclap', said: 'HULK CLAP!', ms: 2800, hit: 800, say: 1050, mark: 'rubble', mood: 'angry' },
  nightvision: { name: 'Night Vision', said: 'Target acquired.', ms: 3400, hit: 1700, say: 1850, mark: 'flash', mood: 'smug' },
  juggle: { name: 'Eight Hands', said: 'Look, eight hands!', ms: 3500, hit: 700, say: 1000, mark: 'gum', mood: 'win' },
  overload: { name: 'Overload', said: 'One more can fit!', ms: 3800, hit: 800, say: 1500, mark: 'coins', mood: 'hello' },
  grapple: { name: 'Grapple', said: 'Mind the cape.', ms: 3000, hit: 1300, say: 1500, mark: 'batarang', mood: 'smug' },
  kente: { name: 'Kente', said: 'Woven for a queen.', ms: 3500, hit: 1050, say: 1500, mark: 'stool', mood: 'win' },
  address: { name: 'Address the Nation', said: 'Fellow Ghanaians…', ms: 3700, hit: 900, say: 1100, mark: 'book', mood: 'gotcha' },
  freekick: { name: 'Free Kick', said: 'Round the wall!', ms: 3600, hit: 1900, say: 2100, mark: 'ball', mood: 'win' },
  jackpot: { name: 'Jackpot', said: 'Six! Six! Six!', ms: 3700, hit: 1750, say: 1950, mark: null, mood: 'win' },
  blink: { name: 'Blink', said: 'You blinked.', ms: 2800, hit: 780, say: 1750, mark: null, mood: 'gotcha' },
  drones: { name: 'Drone Swarm', said: 'Delivery failed.', ms: 3500, hit: 2150, say: 2300, mark: null, mood: 'gotcha' },
  crash: { name: 'Blue Screen', said: 'Got you.', ms: 3700, hit: 2150, say: 2350, mark: null, mood: 'win' },
}
export const isSecond = (u: string): u is Ult2 => Object.hasOwn(SECONDS, u)

/* ── what's heard and felt, and what happens to the game underneath ── */

type Play = ReturnType<typeof useSound>['play']
interface Stage {
  play: Play
  later: (ms: number, f: () => void) => void
  /** the game itself, to shake; null when this phone asks for less movement */
  app: HTMLElement | null
  at: { x: number; y: number }
  pieces: Element[]
  live: boolean
}

const SHAKE = [{ translate: '0 0' }, { translate: '-7px 8px' }, { translate: '6px -6px' }, { translate: '-4px 4px' }, { translate: '2px -2px' }, { translate: '0 0' }]

/** Lines up a second's sounds and shakes. Whatever it does to the page, the function it gives back undoes. */
export function cueSecond(ult: Ult2, { play, later, app, at, pieces, live }: Stage): () => void {
  const hit = SECONDS[ult].hit
  const undo: (() => void)[] = []
  const thud = (ms = hit, how = 460) =>
    later(ms, () => {
      play('boom')
      navigator.vibrate?.([90, 40, 120])
      app?.animate(SHAKE, { duration: how, easing: 'ease-out' })
    })
  const jump = (ms = hit) => {
    later(ms, () => pieces.forEach((k) => (k as HTMLElement).style.setProperty('--ult-d', `${Math.round(Math.random() * 120)}ms`)))
    later(ms, () => pieces.forEach((k) => k.classList.add('ult-jump')))
    later(ms + 900, () => pieces.forEach((k) => k.classList.remove('ult-jump')))
    undo.push(() => pieces.forEach((k) => k.classList.remove('ult-jump')))
  }
  const many = (n: number, from: number, gap: number, cue: Parameters<Play>[0]) => {
    for (let i = 0; i < n; i++) later(from + i * gap, () => play(cue))
  }

  switch (ult) {
    case 'freeze':
      play('whoosh')
      later(350, () => play('clink'))
      many(5, 450, 130, 'clink')
      thud()
      many(4, hit + 60, 70, 'clink')
      jump()
      break
    case 'meteor':
      many(4, 0, 260, 'whoosh')
      thud(hit, 700)
      later(hit + 120, () => play('boom'))
      jump()
      break
    case 'flip': {
      play('thwip')
      later(hit, () => play('whoosh'))
      later(hit + 1550, () => play('whoosh'))
      if (!app) break
      // The page turns over, waits, and turns back. The board underneath holds its place (board3d/stage.ts), and taps
      // are caught meanwhile (.u2--turned): what's under a finger isn't what it looks like.
      if (live || scrollY) {
        // no turning a game over while the clock runs: it swings on the thread instead
        later(hit, () => app.animate([{ translate: '0 0' }, { translate: '16px 0' }, { translate: '-13px 0' }, { translate: '8px 0' }, { translate: '-4px 0' }, { translate: '0 0' }], { duration: 1500, easing: 'ease-in-out' }))
        break
      }
      const root = document.documentElement
      let turning: Animation | undefined
      const done = () => root.classList.remove('ult-turned')
      later(hit, () => {
        root.classList.add('ult-turned')
        app.style.transformOrigin = `50% ${innerHeight / 2}px`
        turning = app.animate([{ rotate: '0deg', easing: 'cubic-bezier(.6,0,.3,1.25)' }, { rotate: '180deg', offset: 0.27 }, { rotate: '180deg', offset: 0.73, easing: 'cubic-bezier(.6,0,.3,1)' }, { rotate: '360deg' }], { duration: 2100 })
        turning.onfinish = done
      })
      undo.push(() => {
        turning?.cancel()
        done()
        app.style.transformOrigin = ''
      })
      break
    }
    case 'transform':
      play('horn')
      many(5, 760, 100, 'clack')
      thud()
      jump()
      break
    case 'clap': {
      play('whoosh')
      thud(hit, 620)
      later(hit + 40, () => play('slam'))
      // every piece is blown away from the middle, and slides back
      later(hit, () => {
        for (const k of pieces) {
          const r = k.getBoundingClientRect()
          const [dx, dy] = [r.left + r.width / 2 - at.x, r.top + r.height / 2 - at.y]
          const far = Math.hypot(dx, dy) || 1
          k.animate([{ translate: '0 0', rotate: '0deg' }, { translate: `${(dx / far) * 34}px ${(dy / far) * 34}px`, rotate: `${dx > 0 ? 14 : -14}deg`, offset: 0.22, easing: 'ease-in-out' }, { translate: '0 0', rotate: '0deg' }], { duration: 1000, easing: 'ease-out' })
        }
      })
      break
    }
    case 'nightvision':
      play('light')
      // the whole game seen through the goggles
      app?.classList.add('ult-goggles')
      undo.push(() => app?.classList.remove('ult-goggles'))
      later(SECONDS.nightvision.ms - 250, () => app?.classList.remove('ult-goggles'))
      many(6, 350, 200, 'tick')
      later(hit, () => (play('find'), navigator.vibrate?.([30, 40, 30])))
      break
    case 'juggle':
      play('whoosh')
      many(10, hit, 230, 'seed')
      break
    case 'overload':
      play('horn')
      thud(hit, 300)
      ;[1450, 1650, 1900, 2100, 2350].forEach((ms) => later(ms, () => play('woodTake')))
      later(2900, () => play('horn'))
      break
    case 'grapple':
      play('thwip')
      later(450, () => play('whoosh'))
      later(hit, () => (play('whoosh'), navigator.vibrate?.(50)))
      break
    case 'kente':
      play('drums')
      many(6, 200, 130, 'woodMove')
      later(hit, () => play('findBig'))
      break
    case 'address':
      play('trumpet')
      many(6, 1250, 260, 'snap')
      break
    case 'freekick':
      play('whistle')
      later(1080, () => play('kick'))
      later(hit, () => {
        play('net')
        play('roar')
        navigator.vibrate?.([60, 40, 120])
      })
      break
    case 'jackpot':
      play('clack')
      many(12, 380, 100, 'tick')
      ;[1000, 1350].forEach((ms) => later(ms, () => play('ping')))
      later(hit, () => (play('findBig'), navigator.vibrate?.([50, 40, 50, 40, 120])))
      many(10, hit + 150, 90, 'clack')
      break
    case 'blink':
      play('light')
      later(hit - 150, () => play('slap'))
      later(1450, () => play('slap'))
      break
    case 'drones': {
      many(9, 0, 200, 'buzz')
      later(800, () => play('clink'))
      // up it goes, swaying, and down it comes
      const lift = { duration: hit - 900, easing: 'ease-in-out' }
      later(900, () => app?.animate([{ translate: '0 0' }, { translate: '-5px -26px', offset: 0.35 }, { translate: '6px -34px', offset: 0.65 }, { translate: '-2px -38px', offset: 0.88, easing: 'ease-in' }, { translate: '0 0' }], lift))
      thud()
      jump()
      break
    }
    case 'crash':
      play('error')
      later(1500, () => play('error'))
      later(hit, () => (play('buzz'), play('taunt')))
      break
  }
  return () => undo.forEach((f) => f())
}

/* ── the paper pieces ── */

type Vars = CSSProperties & Record<`--${string}`, string | number>
const v = (o: Record<string, string | number>) => o as Vars
/** the same "random" number every time for a given one, so a show doesn't change its mind as it's redrawn */
const rnd = (i: number) => (Math.sin(i * 127.1 + 11.7) * 43758.5453) % 1 * 0.5 + 0.5

/** A big paper moon, badly dented (200×200). */
const Moon = ({ size }: { size: number }) => (
  <svg viewBox="0 0 200 200" width={size} height={size}>
    <P d="M100 4L140 12L176 40L195 78L194 122L174 162L138 188L98 196L58 188L24 160L6 122L6 80L24 40L60 13Z" c="#c3bcd2" />
    <P d="M100 4L60 13L24 40L6 80L6 122L44 110L70 66L112 38Z" c="#e6e1ee" /><P d="M194 122L174 162L138 188L98 196L58 188L108 168L152 138Z" c="#9189a6" />
    {[[70, 82, 20], [126, 62, 14], [122, 122, 25], [62, 140, 13], [158, 98, 10]].map(([x, y, r]) => (
      <g key={x} transform={`translate(${x} ${y}) scale(${r})`}>
        <P d="M-1-.4L-.4-1H.5L1-.3V.5L.4 1H-.5L-1 .4Z" c="#857c9c" /><P d="M-.8.3L0-.4L1 0V.5L.4 1H-.5Z" c="#a79fbb" />
      </g>
    ))}
  </svg>
)

/** Hulk's open hand from behind, thumb towards you, ready to meet the other (130×170). */
const Palm = ({ size }: { size: number }) => (
  <svg viewBox="0 0 130 170" width={size} height={(size * 170) / 130}>
    <P d="M26 124H100V170H26Z" c="#5b3f8c" /><P d="M66 124H100V170H66Z" c="#43306b" /><P d="M20 114H106V132H20Z" c="#7a5bb0" />
    <P d="M8 62L112 62L108 96L98 118H28L12 96Z" c="#5fb04c" /><P d="M8 62H58L46 118H28L12 96Z" c="#7cc95f" /><P d="M112 62L108 96L98 118H72L88 88Z" c="#3f8740" />
    {[6, 33, 60, 87].map((x, i) => {
      const y = [22, 6, 8, 26][i]
      return <g key={x}><P d={`M${x} ${y + 8}l6-8h12l7 8v${66 - y}l-6 6h-13l-6-6z`} c="#7cc95f" /><P d={`M${x + 15} ${y}h3l7 8v${66 - y}l-6 6h-4z`} c="#4c9a45" /><P d={`M${x + 5} ${y + 5}h11v11h-11z`} c="#c9efb0" /><P d={`M${x + 3} ${y + 36}h19v3h-19z`} c="#3f8740" /></g>
    })}
    <P d="M38 118L26 92L36 74L52 78L66 104L60 118Z" c="#8fd873" /><P d="M52 78L66 104L60 118H50L52 98Z" c="#4c9a45" />
  </svg>
)

/** Bot's delivery drone (120×60). */
const Drone = ({ size }: { size: number }) => (
  <svg viewBox="0 0 120 60" width={size} height={size / 2}>
    {[22, 98].map((x) => <g key={x}><ellipse className="u2-rotor" cx={x} cy="11" rx="21" ry="4" fill="#dff3fb" opacity=".85" /><P d={`M${x - 3} 11h6v15h-6z`} c="#22638d" /></g>)}
    <P d="M16 24H104L98 33H22Z" c="#2f83b5" /><P d="M36 20H84L92 36L80 50H40L28 36Z" c="#47a5d6" /><P d="M36 20H84L74 32H28Z" c="#7ec8ea" /><P d="M92 36L80 50H60L74 32Z" c="#2f83b5" />
    <circle cx="60" cy="39" r="7" fill="#123b56" /><circle cx="60" cy="39" r="3" fill="#ff5a4d" />
  </svg>
)

/** A goat who paid full fare (90×74). */
const Goat = ({ size }: { size: number }) => (
  <svg viewBox="0 0 90 74" width={size} height={(size * 74) / 90}>
    <P d="M18 46h8v26h-8zM30 46h7v26h-7zM50 46h7v26h-7zM60 46h8v26h-8z" c="#a48d70" />
    <P d="M10 28L20 22H62L70 30V50H14Z" c="#fdf6e6" /><P d="M14 50L30 38H70V50Z" c="#d8c8a8" /><P d="M10 28L3 20L6 36Z" c="#d8c8a8" />
    <P d="M56 26L64 8H80L88 20L84 28L72 30L68 36Z" c="#fdf6e6" /><P d="M88 20L84 28L72 30L76 20Z" c="#d8c8a8" />
    <P d="M66 9L58 0L64-1L72 8Z" c="#6b5540" /><P d="M74 30L79 29L77 39Z" c="#a48d70" /><circle cx="77" cy="15" r="2.4" fill="#2b2119" />
  </svg>
)

const LOADS: ((s: number) => ReactNode)[] = [
  // a Ghana-must-go bag, a gas cylinder, a yam, a rolled mattress
  (s) => <svg viewBox="0 0 60 50" width={s} height={(s * 50) / 60}><P d="M2 10H58V50H2Z" c="#fdf6ec" /><P d="M2 18H58V25H2ZM2 35H58V42H2ZM12 10H19V50H12ZM41 10H48V50H41Z" c="#d6403a" /><P d="M26 10H33V50H26Z" c="#3a63b8" /><P d="M18 10L23 1H37L42 10H37L34 5H26L23 10Z" c="#3a63b8" /></svg>,
  (s) => <svg viewBox="0 0 44 60" width={s * 0.7} height={(s * 0.7 * 60) / 44}><P d="M14 0H30V12H14Z" c="#8a8f98" /><P d="M4 18L12 10H32L40 18V56H4Z" c="#e08a2c" /><P d="M26 10H32L40 18V56H28Z" c="#b9661b" /><P d="M8 56H36V60H8Z" c="#5d4630" /></svg>,
  (s) => <svg viewBox="0 0 70 30" width={s} height={(s * 30) / 70}><P d="M2 14L14 4L50 1L68 12L62 26L22 29Z" c="#8a5a36" /><P d="M2 14L22 29L62 26L68 12L40 18Z" c="#65401f" /></svg>,
  (s) => <svg viewBox="0 0 80 34" width={s * 1.2} height={(s * 1.2 * 34) / 80}><P d="M0 4H80V34H0Z" c="#8fc0e8" /><P d="M0 20H80V34H0Z" c="#5e93c4" /><P d="M18 4H24V34H18ZM56 4H62V34H56Z" c="#f2c94c" /></svg>,
]

/** Batops' cape, spread as he swings (260×190). */
const Cape = ({ width }: { width: number }) => (
  <svg viewBox="0 0 260 190" width={width} height={(width * 190) / 260}>
    <P d="M130 0L176 14L260 96L250 190L214 152L184 186L156 146L130 184L104 146L76 186L46 152L10 190L0 96L84 14Z" c="#262a3b" />
    <P d="M130 0L84 14L0 96L10 190L46 152L70 60Z" c="#3d4359" /><P d="M130 0L130 184L104 146L96 50Z" c="#333850" /><P d="M130 0L176 14L260 96L250 190L214 152L190 60Z" c="#1a1d2a" />
  </svg>
)

/** Ghana's flag on a pole (110×150). */
const Flag = ({ size }: { size: number }) => (
  <svg viewBox="0 0 110 150" width={size} height={(size * 150) / 110}>
    <P d="M4 0H11V150H4Z" c="#c99a3b" />
    <P d="M11 6H106V26H11Z" c="#ce2b37" /><P d="M11 26H106V46H11Z" c="#f9c83a" /><P d="M11 46H106V66H11Z" c="#1f7a4a" />
    <P d="M58 27L61 33.500L68 34L62.500 38.500L64.500 45L58 41.500L51.500 45L53.500 38.500L48 34L55 33.500Z" c="#1c1512" />
    <path d="M36 6H50V66H36ZM82 6H94V66H82Z" fill="#1c1512" opacity=".12" />
  </svg>
)

/** The podium he speaks from, microphones up (180×130). */
const Podium = ({ width }: { width: number }) => (
  <svg viewBox="0 0 180 130" width={width} height={(width * 130) / 180}>
    {[62, 90, 118].map((x, i) => <g key={x}><path d={`M90 40Q${x} 34 ${x} 14`} stroke="#3a3330" strokeWidth="4" fill="none" /><circle cx={x} cy="11" r="7" fill={['#d6403a', '#3a3330', '#3a63b8'][i]} /></g>)}
    <P d="M6 34H174L166 50H14Z" c="#b9763f" /><P d="M20 50H160L150 130H30Z" c="#8a5230" /><P d="M20 50H62L58 130H30Z" c="#a5663b" /><P d="M126 50H160L150 130H124Z" c="#6b3d22" />
    <circle cx="90" cy="88" r="24" fill="#f2c94c" /><P d="M90 70L95 83L109 84L98 93L102 106L90 98L78 106L82 93L71 84L85 83Z" c="#1c1512" />
  </svg>
)

const Pips = ({ n }: { n: number }) => (
  <svg viewBox="0 0 60 60"><rect x="4" y="4" width="52" height="52" rx="7" fill="#fffaf0" /><path d="M56 11V49a7 7 0 0 1-7 7H11Z" fill="#eadfc6" />{PIPS[n].map(([x, y], i) => <circle key={i} cx={17 + x * 13} cy={17 + y * 13} r="4.800" fill={n === 1 ? '#c8402f' : '#3b2e18'} />)}</svg>
)

/* ── the shows ── */

/** Frozen Axe: the board's square cut into shards, each knowing how far out it is */
function shards(size: number) {
  const n = 5
  const at = (i: number, j: number) => {
    const edge = i % n === 0 || j % n === 0
    const nudge = (k: number) => (rnd(i * 17 + j * 31 + k) - 0.5) * (size / n) * (edge ? 0.35 : 0.6)
    return [(i / n - 0.5) * size + nudge(1), (j / n - 0.5) * size + nudge(2)]
  }
  const out: { d: string; x: number; y: number; c: string }[] = []
  for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) {
    const [a, b, c, d] = [at(i, j), at(i + 1, j), at(i + 1, j + 1), at(i, j + 1)]
    for (const [k, t] of ((i + j) % 2 ? [[a, b, c], [a, c, d]] : [[a, b, d], [b, c, d]]).entries()) {
      const x = (t[0][0] + t[1][0] + t[2][0]) / 3
      const y = (t[0][1] + t[1][1] + t[2][1]) / 3
      out.push({ d: `M${t.map((p) => p.map((q) => q.toFixed(1)).join(' ')).join('L')}Z`, x, y, c: ['#dff5ff', '#b5e4f8', '#8ccdec', '#c9edfb'][(i * 3 + j + k * 2) % 4] })
    }
  }
  return out
}

/** One of Anansops' long legs, reaching in from the side with a hand on the end. */
function Leg({ i, s }: { i: number; s: number }) {
  const left = i % 2 === 0
  const row = Math.floor(i / 2)
  const y = 60 + row * 44
  const x = (n: number) => (left ? n : 300 - n)
  const hand: [number, number] = [x(74 + (row % 2) * 14), y - 26 + row * 8]
  return (
    <g className="u2-leg" style={v({ '--i': i, transformOrigin: `${x(-20)}px ${y + 40}px` })}>
      <Limb at={[[x(-40), y + 60], [x(22), y - 34 + row * 10], hand]} w={13 / Math.max(0.8, s)} lit="#8a5c38" shade="#5e3b20" />
      <circle cx={hand[0]} cy={hand[1]} r="10" fill="#e8b53f" />
    </g>
  )
}

export function Second({ ult, geo, live, by }: { ult: Ult2; geo: Geo; live: boolean; by: string }) {
  const { at, from, wear } = geo
  const kick = useRef<HTMLSpanElement>(null)
  /** the square everything's cut to: the board, but never more than the screen can show */
  const U = Math.round(Math.min(geo.span * 0.95, innerWidth - 20, innerHeight * 0.62, 460))
  const ice = useMemo(() => (ult === 'freeze' ? shards(U) : []), [ult, U])
  const face = (id: OpsStyle, mood: OpsMood, w: number, own = false) => (
    <span className="u2-fig" style={{ width: w }}><PaperFigure who={PAPER[id]} mood={mood} wear={own ? wear : undefined} plain /></span>
  )

  // the free kick: off the ground, round the end of the wall and back into the top corner, then down the net
  useLayoutEffect(() => {
    if (ult !== 'freekick' || !kick.current) return
    const [x0, y0, x1, y1] = [-U * 0.2, U * 0.5, U * 0.2, -U * 0.4]
    const flight = SECONDS.freekick.hit - 1080
    const total = flight + 380
    const steps = Array.from({ length: 17 }, (_, i) => {
      const t = i / 16
      const [cx, cy] = [-U * 0.62, -U * 0.5]
      const q = (a: number, b: number, c: number) => (1 - t) ** 2 * a + 2 * t * (1 - t) * b + t * t * c
      return { transform: `translate(${q(x0, cx, x1)}px, ${q(y0, cy, y1)}px) translate(-50%, -50%) rotate(${t * 900}deg) scale(${1.25 - t * 0.6})`, offset: (t * flight) / total }
    })
    const a = kick.current.animate([...steps, { transform: `translate(${x1 + 3}px, ${y1 + U * 0.17}px) translate(-50%, -50%) rotate(960deg) scale(.65)`, offset: 1 }], { duration: total, delay: 1080, easing: 'linear', fill: 'both' })
    return () => a.cancel()
  }, [ult, U])

  const show = (): ReactNode => {
    switch (ult) {
      case 'freeze':
        return (
          <>
            <div className="u2-cold" />
            <svg className="u2-mid u2-ice" viewBox={`${-U / 2} ${-U / 2} ${U} ${U}`} width={U} height={U}>
              {ice.map((p, i) => {
                const far = Math.hypot(p.x, p.y) / U
                return <path key={i} d={p.d} fill={p.c} style={v({ '--in': `${Math.round(330 + far * 700)}ms`, '--ox': `${p.x * 1.5}px`, '--oy': `${p.y * 1.3 + U * 0.5}px`, '--r': `${Math.round((rnd(i) - 0.5) * 500)}deg` })} />
              })}
            </svg>
            <span className="u2-mid u2-axe"><ItemArt item="axe" size={U * 0.42} /></span>
          </>
        )
      case 'meteor':
        return (
          <>
            <div className="u2-dusk" />
            <span className="u2-mid u2-ring" style={v({ '--hit': '1.15s' })} /><span className="u2-mid u2-ring" style={v({ '--hit': '1.3s' })} />
            <span className="u2-mid u2-moon">
              <svg className="u2-trail" viewBox="0 0 200 300" width={U * 0.78} height={U * 1.17}><P d="M0 190L70 0L100 110L150 20L200 190L100 290Z" c="#f08a2c" /><P d="M30 200L82 70L104 150L140 80L172 200L100 280Z" c="#ffd54a" /></svg>
              <Moon size={U * 0.78} />
            </span>
            {Array.from({ length: 16 }, (_, i) => (
              <span key={i} className="u2-mid u2-chip" style={v({ '--hit': '1.15s', '--ox': `${Math.cos(i * 0.4) * U * (0.5 + rnd(i) * 0.4)}px`, '--oy': `${Math.sin(i * 0.4) * U * (0.45 + rnd(i + 40) * 0.35)}px`, '--r': `${i * 70}deg`, width: 10 + rnd(i + 9) * 18, height: 9 + rnd(i + 5) * 16, background: ['#e6e1ee', '#a79fbb', '#857c9c'][i % 3] })} />
            ))}
          </>
        )
      case 'flip':
        return (
          <>
            {!live && <div className="u2-hold" />}
            <span className="u2-hang" style={v({ '--h': `${at.y}px` })}>
              <i />
              {face('spider', 'win', Math.min(170, U * 0.5), true)}
            </span>
            <span className="u2-mid u2-webs"><WebArt size={U * 0.5} /></span>
          </>
        )
      case 'transform':
        return (
          <>
            <span className="u2-mid u2-drive"><TruckArt width={U * 0.72} /></span>
            {Array.from({ length: 12 }, (_, i) => (
              <span key={i} className="u2-mid u2-plate" style={v({ '--i': i, '--ox': `${Math.cos(i * 0.52) * U * 0.55}px`, '--oy': `${Math.sin(i * 0.52) * U * 0.5}px`, '--r': `${i * 95}deg`, background: ['#d6403a', '#3a63b8', '#c8ced6'][i % 3] })} />
            ))}
            <span className="u2-mid u2-giant">{face('prime', 'win', U * 0.86, true)}</span>
            <span className="u2-mid u2-ring u2-ring--flat" style={v({ '--hit': '1.35s' })} />
          </>
        )
      case 'clap':
        return (
          <>
            {[0, 0.12, 0.24].map((d) => <span key={d} className="u2-mid u2-ring" style={v({ '--hit': `${0.8 + d}s` })} />)}
            {Array.from({ length: 22 }, (_, i) => (
              <span key={i} className="u2-mid u2-chip" style={v({ '--hit': '.8s', '--ox': `${Math.cos(i * 0.286) * U * (0.55 + rnd(i) * 0.5)}px`, '--oy': `${Math.sin(i * 0.286) * U * (0.5 + rnd(i + 3) * 0.5)}px`, '--r': `${i * 60}deg`, width: 9 + rnd(i) * 12, height: 9 + rnd(i + 7) * 12, background: ['#8bd06a', '#ffd54a', '#fffaf0', '#7a5bb0'][i % 4] })} />
            ))}
            <span className="u2-mid u2-palm"><Palm size={U * 0.44} /></span>
            <span className="u2-mid u2-palm u2-palm--r"><Palm size={U * 0.44} /></span>
          </>
        )
      case 'nightvision':
        return (
          <>
            <div className="u2-green" />
            <div className="u2-goggles" />
            <span className="u2-hud">NV · REC ●</span>
            {(geo.rivals.length ? geo.rivals.map((r) => ({ ...r.face, size: r.size })) : [{ ...at, size: 70 }]).map((r, i) => (
              <span key={i}>
                {from && <i className="u2-laser" style={v({ left: from.x, top: from.y, width: Math.hypot(r.x - from.x, r.y - from.y), rotate: `${Math.atan2(r.y - from.y, r.x - from.x)}rad` })} />}
                <svg className="u2-reticle" viewBox="-50 -50 100 100" width={r.size * 1.5} height={r.size * 1.5} style={v({ left: r.x, top: r.y, '--ox': `${at.x - r.x}px`, '--oy': `${at.y - r.y}px` })}>
                  <path d="M-46-22V-46H-22M22-46H46V-22M46 22V46H22M-22 46H-46V22" fill="none" stroke="#ff4d3d" strokeWidth="7" /><path d="M0-34V-14M0 34V14M-34 0H-14M34 0H14" stroke="#ff4d3d" strokeWidth="4" /><circle r="4" fill="#ff4d3d" />
                </svg>
              </span>
            ))}
          </>
        )
      case 'juggle':
        return (
          <>
            <svg className="u2-mid u2-legs" viewBox="0 0 300 300" width={U * 1.1} height={U * 1.1}>{Array.from({ length: 8 }, (_, i) => <Leg key={i} i={i} s={U / 300} />)}</svg>
            <span className="u2-mid u2-loop">
              {Array.from({ length: 8 }, (_, i) => <i key={i} style={v({ '--i': i, '--R': `${U * 0.3}px`, '--ball': `${U * 0.115}px`, '--c': ['#ff9466', '#93aaff', '#74d09c', '#cba3f2', '#ffd54a', '#fffaf0', '#f4a7bf', '#e4572e'][i] })} />)}
            </span>
            <span className="u2-mid u2-boss"><PaperHead who={PAPER.anansi} mood="win" size={U * 0.4} wear={wear} /></span>
          </>
        )
      case 'overload': {
        const w = U * 0.8
        return (
          <>
            <span className="u2-mid u2-tro" style={v({ '--w': `${w}px` })}>
              <span className="u2-pile">
                {[[0.02, 0, 3], [0.36, 0, 0], [0.58, 0, 1], [0.1, 0.13, 0], [0.34, 0.2, 2]].map(([x, y, k], i) => <i key={i} style={{ left: `${x * 100}%`, bottom: w * y }}>{LOADS[k](w * 0.22)}</i>)}
                <i style={{ left: '42%', bottom: w * 0.27 }}><Goat size={w * 0.32} /></i>
              </span>
              <TrotroArt width={w} />
            </span>
            {[0, 1, 2, 3, 0].map((k, i) => (
              <span key={i} className="u2-mid u2-fall" style={v({ '--i': i, '--ox': `${[-0.42, 0.4, -0.18, 0.2, 0.46][i] * U}px`, '--oy': `${U * 0.34}px`, '--top': `${-U * 0.36}px`, '--r': `${[-80, 120, 40, -30, 200][i]}deg` })}>{LOADS[k](w * 0.22)}</span>
            ))}
          </>
        )
      }
      case 'grapple':
        return (
          <>
            <div className="u2-dusk" />
            <span className="u2-swing" style={v({ left: at.x, '--h': `${at.y + 40}px` })}>
              <i />
              <span className="u2-cape"><Cape width={U * 1.25} /></span>
              {face('bat', 'smug', U * 0.52, true)}
            </span>
          </>
        )
      case 'kente': {
        const n = 6
        const c = U / n
        const [gold, green, red, ink] = ['#f2b632', '#2f7a4b', '#d8432a', '#1c1512']
        return (
          <svg className="u2-mid u2-kente" viewBox={`0 0 ${U} ${U}`} width={U} height={U}>
            {Array.from({ length: n }, (_, i) => (
              <g key={i} className="u2-strip" style={v({ '--i': i, '--way': i % 2 ? 1 : -1 })}>
                {Array.from({ length: n }, (_, j) => {
                  // each strip goes: a block of bars, a block of steps, and the next strip starts on the other
                  const [x, y] = [i * c, j * c]
                  return (i + j) % 2 ? (
                    <g key={j}><rect x={x} y={y} width={c} height={c} fill={gold} />{[0, 1, 2, 3].map((k) => <rect key={k} x={x + (k * c) / 4} y={y} width={c / 8} height={c} fill={[green, red, ink, red][k]} />)}</g>
                  ) : (
                    <g key={j}><rect x={x} y={y} width={c} height={c} fill={j % 4 < 2 ? red : green} /><path d={`M${x + c / 2} ${y + c * 0.1}l${c * 0.4} ${c * 0.4}l${-c * 0.4} ${c * 0.4}l${-c * 0.4} ${-c * 0.4}z`} fill={gold} /><path d={`M${x + c / 2} ${y + c * 0.3}l${c * 0.2} ${c * 0.2}l${-c * 0.2} ${c * 0.2}l${-c * 0.2} ${-c * 0.2}z`} fill={ink} /></g>
                  )
                })}
                <path d={`M${(i + 1) * c} 0V${U}`} stroke={ink} strokeWidth="2" opacity=".35" />
              </g>
            ))}
            {/* the gold threads across, one after another */}
            {Array.from({ length: n + 1 }, (_, i) => <rect key={i} className="u2-weft" style={v({ '--i': i, '--way': i % 2 ? 1 : -1 })} x="0" y={Math.min(U - 5, Math.max(0, i * c - 2.5))} width={U} height="5" fill="#ffe08a" />)}
          </svg>
        )
      }
      case 'address':
        return (
          <>
            <span className="u2-mid u2-speech">
              <span className="u2-flag"><Flag size={U * 0.34} /></span><span className="u2-flag u2-flag--r"><Flag size={U * 0.34} /></span>
              {face('addo', 'win', U * 0.72, true)}
              <span className="u2-podium"><Podium width={U * 0.62} /></span>
            </span>
            {Array.from({ length: 8 }, (_, i) => <span key={i} className="u2-mid u2-bulb" style={v({ '--i': i, '--ox': `${(rnd(i * 3) - 0.5) * U * 1.1}px`, '--oy': `${(rnd(i * 5 + 2) - 0.4) * U}px` })} />)}
          </>
        )
      case 'freekick':
        return (
          <>
            <span className="u2-mid u2-pitch" style={{ width: U, height: U * 1.1 }} />
            <span className="u2-mid u2-goal" style={v({ '--lift': `${-U * 0.32}px` })}><GoalArt width={U * 0.72} /></span>
            <span className="u2-mid u2-wall" style={v({ '--lift': `${U * 0.13}px` })}>
              {[0, 1, 2, 3].map((i) => <span key={i} style={v({ '--i': i, width: U * 0.25 })}><PaperFigure who={PAPER[geo.keeper]} mood={i % 2 ? 'ouch' : 'panic'} plain still /></span>)}
            </span>
            <span ref={kick} className="u2-kick"><ItemArt item="ball" size={U * 0.13} /></span>
          </>
        )
      case 'jackpot': {
        const w = U * 0.72
        return (
          <>
            {Array.from({ length: 20 }, (_, i) => (
              <span key={i} className="u2-mid u2-coin" style={v({ '--i': i, '--ox': `${(rnd(i) - 0.5) * U * 1.2}px`, '--up': `${-U * (0.2 + rnd(i + 20) * 0.35)}px`, '--c': ['#e4572e', '#2f7a4b', '#3a63b8', '#1c1512'][i % 4], width: U * 0.1, height: U * 0.1 })} />
            ))}
            <span className="u2-mid u2-slots" style={v({ width: w, '--cell': `${w * 0.25}px` })}>
              <b>JACKPOT</b>
              <span className="u2-reels">
                {[0, 1, 2].map((r) => (
                  <span key={r}><span className="u2-reel" style={v({ '--stop': `${[1000, 1350, 1750][r] - 350}ms` })}>{[6, 2, 5, 3, 1, 4, 2, 5, 1, 3].map((n, i) => <Pips key={i} n={n} />)}</span></span>
                ))}
              </span>
              <span className="u2-tray" />
              <span className="u2-lever" />
            </span>
          </>
        )
      }
      case 'blink': {
        const [, pale, light, main, deep, , ink] = PAPER.cyclops.shades
        // the edge the top lid comes down to, and the lashes along it
        const edge = (x: number) => 100 - ((x - 50) / 50) ** 2 * 16
        return (
          <>
            <svg className="u2-lid u2-lid--low" viewBox="0 0 100 100" preserveAspectRatio="none"><path d="M0 140H100V8Q50 -8 0 8Z" fill={deep} /><path d="M0 140H100V26Q50 12 0 26Z" fill={main} /></svg>
            <svg className="u2-lid" viewBox="0 0 100 100" preserveAspectRatio="none">
              {Array.from({ length: 13 }, (_, i) => i * 8 + 2).map((x) => <path key={x} d={`M${x - 1.6} ${edge(x) - 2}Q${x + (x - 50) * 0.02} ${edge(x) + 6} ${x + (x - 50) * 0.12} ${edge(x) + 9}Q${x + (x - 50) * 0.08} ${edge(x) + 3} ${x + 1.6} ${edge(x) - 2}Z`} fill={ink} />)}
              <path d="M0-40H100V84Q50 116 0 84Z" fill={main} /><path d="M0-40H100V76Q50 104 0 76Z" fill={light} /><path d="M0-40H100V34Q50 58 0 34Z" fill={pale} /><path d="M0 84Q50 116 100 84V86.500Q50 118.500 0 86.500Z" fill={ink} />
            </svg>
          </>
        )
      }
      case 'drones':
        return (
          <>
            {[[-0.46, -0.5], [0.46, -0.5], [-0.2, -0.62], [0.2, -0.62]].map(([x, y], i) => (
              <span key={i} className="u2-mid u2-drone" style={v({ '--i': i, '--ox': `${x * U}px`, '--oy': `${Math.max(y * U, 70 - at.y)}px`, '--far': `${(x < 0 ? -1 : 1) * innerWidth}px`, '--rope': `${U * 0.34}px` })}>
                <Drone size={U * 0.3} /><i />
              </span>
            ))}
          </>
        )
      case 'crash':
        return (
          <>
            <div className={`u2-blue${live ? ' u2-blue--window' : ''}`}>
              <b>:(</b>
              <p>Your game ran into a problem it couldn’t beat: Ops.</p>
              <p className="u2-count">{['0%', '37%', '99%', '99%'].map((n, i) => <span key={i} style={v({ '--i': i })}>{n}</span>)}<em>complete</em></p>
              <small>Stop code: SKILL_NOT_FOUND</small>
            </div>
            <span className="u2-mid u2-laugh"><PaperHead who={PAPER.screen} mood="win" size={U * 0.62} /></span>
          </>
        )
    }
  }

  return (
    <div className={`ult u2 ult--${ult}`} style={v({ '--x': `${at.x}px`, '--y': `${at.y}px`, '--ms': `${SECONDS[ult].ms}ms`, '--U': `${U}px`, '--say': `${SECONDS[ult].say}ms` })} aria-hidden="true">
      <div className="u2-show">{show()}</div>
      <div className="ult__said"><span className="ult__by">{by}</span><strong>{SECONDS[ult].said}</strong></div>
    </div>
  )
}
