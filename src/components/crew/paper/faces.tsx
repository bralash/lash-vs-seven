import { createContext, type ReactNode } from 'react'
import type { OpsMood } from '../../OpsFace'
import type { Mood } from './kit'

/*
 * Every face the game asks for, in paper. A character's body only knows six ways to stand (Mood); each
 * of the game's moods picks one of those, then its own brows, eyes and mouth, and something in the air
 * round the head (a tear, steam, hearts). They're drawn once here and land on whoever is pulling them.
 */

export type Look = Mood | OpsMood
export type Eyes = 'pill' | 'happy' | 'half' | 'sad' | 'wide' | 'squint' | 'up' | 'side' | 'shut' | 'line' | 'small' | 'wink' | 'heart' | 'star'
export type Mouth = 'flat' | 'curve' | 'smirk' | 'frown' | 'open' | 'o' | 'gasp' | 'zig' | 'teeth' | 'shout' | 'aside'
type Extra = 'dots' | 'wave' | 'zz' | 'drop' | 'drops' | 'sparkle' | 'rain' | 'steam' | 'hearts' | 'vein'

export interface Expression {
  /** raise, dig in (minus: worried) and cock one */
  brow: [up: number, dig: number, cock?: number]
  eyes: Eyes
  mouth: Mouth
  cheeks?: 'pink' | 'hot'
}
interface Face extends Expression { body: Mood; extra?: Extra[] }

const FACES: Partial<Record<Look, Face>> = {
  think: { body: 'idle', brow: [-3, 4, 9], eyes: 'up', mouth: 'aside', extra: ['dots'] },
  lose: { body: 'sulk', brow: [0, -20], eyes: 'sad', mouth: 'frown', extra: ['drop'] },
  draw: { body: 'idle', brow: [-2, 2, 6], eyes: 'line', mouth: 'flat' },
  hello: { body: 'win', brow: [-9, 0], eyes: 'pill', mouth: 'open', extra: ['wave'] },
  wait: { body: 'idle', brow: [0, 4, 5], eyes: 'side', mouth: 'flat' },
  sleep: { body: 'sulk', brow: [3, 0], eyes: 'shut', mouth: 'o', extra: ['zz'] },
  sorry: { body: 'idle', brow: [-5, -18], eyes: 'happy', mouth: 'teeth', extra: ['drop'] },
  nervous: { body: 'idle', brow: [-4, -20], eyes: 'small', mouth: 'zig', extra: ['drop'] },
  panic: { body: 'shock', brow: [-12, -16], eyes: 'wide', mouth: 'gasp', extra: ['drops'] },
  gotcha: { body: 'win', brow: [-2, 8, 6], eyes: 'wink', mouth: 'open', extra: ['sparkle'] },
  wow: { body: 'shock', brow: [-13, -4], eyes: 'wide', mouth: 'o', extra: ['sparkle'] },
  pity: { body: 'sulk', brow: [-3, -18], eyes: 'half', mouth: 'frown' },
  lucky: { body: 'win', brow: [-10, -2], eyes: 'star', mouth: 'open' },
  unlucky: { body: 'sulk', brow: [2, 10], eyes: 'half', mouth: 'frown', extra: ['rain'] },
  gg: { body: 'idle', brow: [-6, 0], eyes: 'happy', mouth: 'curve', cheeks: 'pink' },
  salty: { body: 'idle', brow: [5, 22], eyes: 'half', mouth: 'zig', cheeks: 'hot', extra: ['steam'] },
  love: { body: 'win', brow: [-12, -4], eyes: 'heart', mouth: 'curve', cheeks: 'pink', extra: ['hearts'] },
  giggle: { body: 'win', brow: [-8, 0], eyes: 'squint', mouth: 'open', cheeks: 'pink' },
  angry: { body: 'idle', brow: [6, 26], eyes: 'pill', mouth: 'shout', cheeks: 'hot', extra: ['vein', 'steam'] },
}

/** how to stand for a mood, and its own face if it isn't one of the six the bodies come with */
export const faceFor = (look: Look): { body: Mood; own?: Face } => {
  const own = FACES[look]
  return own ? { body: own.body, own } : { body: look as Mood }
}
/** the face being pulled, for whichever character's head is being drawn */
export const Pulling = createContext<(Expression & { look: Look }) | null>(null)

/* ── the shapes ── */

export const heart = (r: number) => `M0 ${r}L${-r * 1.05} ${-r * 0.1}L${-r * 0.95} ${-r * 0.62}L${-r * 0.5} ${-r * 0.85}L0 ${-r * 0.4}L${r * 0.5} ${-r * 0.85}L${r * 0.95} ${-r * 0.62}L${r * 1.05} ${-r * 0.1}Z`
export const star = (r: number, points = 5, deep = 0.45) =>
  `M${Array.from({ length: points * 2 }, (_, i) => `${((i % 2 ? r * deep : r) * Math.sin((i * Math.PI) / points)).toFixed(1)} ${(-(i % 2 ? r * deep : r) * Math.cos((i * Math.PI) / points)).toFixed(1)}`).join('L')}Z`
const HEART = '#f0567f', HEART_SHADE = '#cf3a64', WATER = '#8fd3f2', WATER_SHADE = '#5fb2dc', PALE = '#fffaf2'

const Heart = ({ x, y, r }: { x: number; y: number; r: number }) => (
  <g transform={`translate(${x} ${y})`}><g className="crew-float"><path d={heart(r)} fill={HEART} /><path d={`M0 ${r}L${r * 1.05} ${-r * 0.1}L${r * 0.95} ${-r * 0.62}L${r * 0.5} ${-r * 0.85}L0 ${-r * 0.4}Z`} fill={HEART_SHADE} /></g></g>
)
const Drop = ({ x, y, r = 1 }: { x: number; y: number; r?: number }) => (
  <g transform={`translate(${x} ${y}) scale(${r})`}><g className="crew-drip"><path d="M0-15L10 3L6 12H-6L-10 3Z" fill={WATER} /><path d="M0-15L10 3L6 12H0Z" fill={WATER_SHADE} /></g></g>
)

/** what's in the air round a head whose square is this; `hand` is what they wave with */
function draw(e: Extra, [x, y, w, h]: number[], hand: [string, string]): ReactNode {
  const r = x + w, k = w / 148
  const at = (px: number, py: number, s = 1) => `translate(${px} ${py}) scale(${k * s})`
  switch (e) {
    case 'drop': return <Drop x={r - 17 * k} y={y + h * 0.3} r={k * 1.1} />
    case 'drops': return <><Drop x={r - 14 * k} y={y + h * 0.3} r={k * 1.1} /><Drop x={x + 14 * k} y={y + h * 0.36} r={k * 0.9} /></>
    case 'dots': return <g transform={at(r - 26 * k, y + 16 * k)}><path d="M-26-15H22L28-8V8L22 14H-12L-20 24V14H-26L-31 8V-8Z" fill={PALE} /><g fill="#4b4658">{[-16, -1, 14].map((cx, i) => <circle key={cx} className="crew-dot" style={{ animationDelay: `${i * 0.2}s` }} cx={cx} r="4.6" />)}</g></g>
    case 'wave': return <g className="crew-wavehand" transform={at(r - 12 * k, y + h * 0.62)}><path d="M-13-6L-9-22L-2-20L0-26L7-24L8-17L13-14L12 8L0 16L-12 8Z" fill={hand[0]} /><path d="M0-26L7-24L8-17L13-14L12 8L0 16Z" fill={hand[1]} /></g>
    case 'zz': return <g transform={at(r - 34 * k, y + 28 * k)} fill="#4b4658"><path className="crew-float" d="M-8-6H8V-1L-1 8H8V13H-9V8L0-1H-8Z" /><path className="crew-float crew-float--late" d="M10-28H31V-21L19-9H31V-2H9V-9L21-21H10Z" /></g>
    case 'sparkle': return <g transform={at(r - 20 * k, y + 20 * k)}><g className="crew-twinkle"><path d={star(20, 4, 0.3)} fill="#ffc531" /><path d="M0-20L4.2-4.2L20 0L4.2 4.2L0 20Z" fill="#e09f1e" /></g></g>
    case 'rain': return <g transform={at(x + w / 2, y + 16 * k)}><g fill={WATER_SHADE}>{[-26, -4, 18].map((cx, i) => <path key={cx} className="crew-rain" style={{ animationDelay: `${i * 0.2}s` }} d={`M${cx} 20h6l-3 17h-6z`} />)}</g><path d="M-48 16L-54 4L-42-8L-26-10L-14-24L10-24L22-12L40-10L52 4L46 16Z" fill="#8a8798" /><path d="M10-24L22-12L40-10L52 4L46 16H4L16 0Z" fill="#6c6979" /></g>
    case 'steam': return <>{[x + 14 * k, r - 14 * k].map((cx, i) => <g key={cx} transform={at(cx, y + 26 * k)}><g className={`crew-float${i ? ' crew-float--late' : ''}`}><path d="M-15 4L-11-10L3-15L14-7L15 6L4 14L-9 13Z" fill="#c9c2d3" /><path d="M3-15L14-7L15 6L4 14L1 0Z" fill="#a39bb1" /></g></g>)}</>
    case 'hearts': return <><Heart x={r - 14 * k} y={y + 24 * k} r={15 * k} /><Heart x={x + 16 * k} y={y + 42 * k} r={10 * k} /></>
    case 'vein': return <g className="crew-twinkle" transform={at(r - 44 * k, y + h * 0.27)} fill="none" stroke="#c2392f" strokeWidth="5" strokeLinejoin="round"><path d="M-4-14V-4H-14M4-14V-4H14M-4 14V4H-14M4 14V4H14" /></g>
  }
}
export const Extras = ({ list, box, hand, flip }: { list?: Extra[]; box: string; hand: [string, string]; /** they're hanging upside down */ flip?: boolean }) => {
  if (!list) return null
  const b = box.split(' ').map(Number)
  return <g className="crew-worn" transform={flip ? `rotate(180 ${b[0] + b[2] / 2} ${b[1] + b[3] / 2})` : undefined}>{list.map((e) => <g key={e}>{draw(e, b, hand)}</g>)}</g>
}
