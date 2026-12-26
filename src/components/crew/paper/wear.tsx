import { useId, type ReactNode } from 'react'
import { itemOf, type ItemId, type Wear } from '../../faces/wardrobe'
import { P, Weave } from './folds'
import type { PaperCharacter } from './kit'

/*
 * The wardrobe in paper. Each item is drawn once and folded to fit: hats sit on the spot a character
 * names (`hat`), clothes are cut to their body's own outline (`torso`), so a jersey on Hulkops is as
 * wide as Hulkops. Gold paint recolours the paper itself (goldLeaf) and leaves the clothes alone.
 */

export interface Torso {
  /** the outline the clothes are cut to */
  d: string
  /** the middle of the neckline, and half its width */
  at: [x: number, y: number]
  w: number
  /** the bottom edge */
  hem: number
  /** where a badge goes, if a chin or a beard is in the usual place */
  badge?: [number, number]
}

const C = { cream: '#fffaf0', creamShade: '#e6dcc8', gold: '#f3b83a', goldDeep: '#d99a20', goldLit: '#ffd76a', red: '#c2392f', green: '#2c7d4d', night: '#2c2935', nightLit: '#4b4658', nightDeep: '#17151d', blue: '#2d5bff', blueLit: '#5c80ff', blueDeep: '#1c3fc4' }
export const slotOf = (wear: Wear, slot: 'hat' | 'neck' | 'paint') => wear.find((w) => itemOf(w)?.slot === slot)

/* ── hats: 100 wide, sitting on 0,0 ── */
const HATS: Partial<Record<ItemId, ReactNode>> = {
  party: (
    <>
      <P d="M-34 5L4-72L38 5Z" c="#ff5c8a" /><P d="M4-72L38 5H12Z" c="#d63d6b" /><P d="M-34 5L4-72L-14 5Z" c="#ff8fb0" />
      <P d="M-24-15L-16-31L20-39L27-20Z" c={C.goldLit} /><P d="M9-37L20-39L27-20L11-17Z" c={C.goldDeep} />
      <path d="M4-90l5 10 11-1-7 9 7 9-11-1-5 10-5-10-11 1 7-9-7-9 11 1z" fill={C.goldLit} /><path d="M4-90l5 10 11-1-7 9 7 9-11-1-5 10z" fill={C.goldDeep} />
    </>
  ),
  snapback: (
    <>
      <P d="M-52 6V-14L-34-40L0-50L34-40L52-14V6Z" c={C.blue} /><P d="M-52 6V-14L-34-40L0-50L-20-20V6Z" c={C.blueLit} /><P d="M52 6V-14L34-40L0-50L26-18V6Z" c={C.blueDeep} />
      <P d="M36-6H86L94 6L84 12H36Z" c={C.blueLit} /><P d="M36 5H94L84 12H36Z" c={C.blueDeep} /><P d="M-6-54H6V-47H-6Z" c={C.cream} /><P d="M-18-24H14V-6H-18Z" c={C.cream} /><P d="M-2-24H14V-6H-2Z" c={C.creamShade} />
    </>
  ),
  kufi: (
    <>
      <P d="M-50 6L-44-36L0-44L44-36L50 6Z" c={C.cream} /><P d="M50 6L44-36L0-44L20-38L22 6Z" c={C.creamShade} />
      <path d="M-47-12L-38-22-29-12-20-22-11-12-2-22 7-12 16-22 25-12 34-22 43-12 47-17" fill="none" stroke={C.gold} strokeWidth="5" /><P d="M-50 6L-49-3H49L50 6Z" c={C.gold} /><P d="M22 6V-3H49L50 6Z" c={C.goldDeep} />
    </>
  ),
  crown: (
    <>
      <P d="M-50 6L-56-46L-28-22L0-62L28-22L56-46L50 6Z" c={C.goldLit} /><P d="M0-62L28-22L56-46L50 6H0Z" c={C.gold} /><P d="M28-22L56-46L50 6H36Z" c={C.goldDeep} />
      <P d="M-50 6L-52-9H52L50 6Z" c={C.goldDeep} />
      <path d="M-28-9l7 7.5-7 7.5-7-7.5z" fill={C.red} /><path d="M0-9l7 7.5-7 7.5-7-7.5z" fill={C.blue} /><path d="M28-9l7 7.5-7 7.5-7-7.5z" fill={C.green} /><path d="M0-71l7 9-7 9-7-9z" fill={C.red} />
    </>
  ),
  towercrown: (
    <>
      {/* three folded hills on a gold band, and a star over the tallest */}
      <P d="M-50 0L-34-42L-8-10V0Z" c="#d98ab6" /><P d="M-34-42L-8-10V0H-26Z" c="#b05f8f" /><P d="M50 0L34-42L8-10V0Z" c="#f6b27c" /><P d="M34-42L50 0H26Z" c="#d9823f" />
      <P d="M-28 0L0-56L28 0Z" c="#7cca83" /><P d="M0-56L28 0H6Z" c="#4c9a5c" />
      <P d="M0-80L4.500-69L16-68L7-61L10-50L0-56L-10-50L-7-61L-16-68L-4.500-69Z" c={C.goldLit} /><P d="M0-80L4.500-69L16-68L7-61L10-50L0-56Z" c={C.goldDeep} />
      <P d="M-54 8V-6H54V8Z" c={C.goldLit} /><P d="M8 8V-6H54V8Z" c={C.goldDeep} />
    </>
  ),
}
const Hat = ({ id, at: [x, y, w] }: { id: ItemId; at: [number, number, number] }) => <g transform={`translate(${x} ${y}) scale(${w / 100})`}>{HATS[id]}</g>

/* ── clothes ── */
const starAt = (x: number, y: number, r: number) =>
  `M${Array.from({ length: 10 }, (_, i) => `${(x + (i % 2 ? r * 0.42 : r) * Math.sin((i * Math.PI) / 5)).toFixed(1)} ${(y - (i % 2 ? r * 0.42 : r) * Math.cos((i * Math.PI) / 5)).toFixed(1)}`).join('L')}Z`

function Clothes({ id, torso }: { id: ItemId; torso: Torso }) {
  const clip = useId()
  const { d, at: [x, y], w, hem, badge = [x + w + 4, y + 36] } = torso
  if (id === 'kente') {
    // round the neck and one end hanging down
    const tx = x + w * 0.45
    return (
      <>
        <P d={`M${tx} ${y + 8}h26l5 66h-30z`} c={C.gold} /><P d={`M${tx + 14} ${y + 8}h12l5 66h-14z`} c={C.goldDeep} />
        <Weave x={tx + 1} y={y + 24} w={27} cols={2} rows={3} h={12} c={C.green} /><path d={`M${tx + 2} ${y + 74}v9M${tx + 10} ${y + 74}v9M${tx + 18} ${y + 74}v9M${tx + 26} ${y + 74}v9`} stroke={C.red} strokeWidth="4" />
        <P d={`M${x - w - 14} ${y - 14}L${x} ${y + 2}L${x + w + 14} ${y - 14}L${x + w + 8} ${y + 12}L${x} ${y + 32}L${x - w - 8} ${y + 12}Z`} c={C.gold} />
        <P d={`M${x} ${y + 2}L${x + w + 14} ${y - 14}L${x + w + 8} ${y + 12}L${x} ${y + 32}Z`} c={C.goldDeep} />
        {[-0.8, -0.3, 0.3, 0.8].map((k, i) => {
          const cx = x + k * w, up = Math.abs(k) * -14
          return <path key={k} d={`M${cx - 7} ${y + 5 + up}l14 ${k < 0 ? 4 : -4}v20l-14 ${k < 0 ? -4 : 4}z`} fill={i % 2 ? C.green : C.red} />
        })}
      </>
    )
  }
  return (
    <>
      <clipPath id={clip}><path d={d} /></clipPath>
      <g clipPath={`url(#${clip})`}>
        <path d="M-20 60H320V340H-20Z" fill={id === 'jersey' ? C.cream : id === 'tux' ? C.night : '#3a4fa8'} />
        {id === 'fugu' && <path d={Array.from({ length: 17 }, (_, i) => `M${x - 164 + i * 20} 60h7v280h-7z`).join('')} fill={C.cream} />}
        {id === 'jersey' && <>{[C.red, C.gold, C.green].map((c, i) => <path key={c} d={`M-20 ${hem - 24 + i * 8}H320v8.5H-20Z`} fill={c} />)}</>}
        {/* the folds: light on the left, shade on the right */}
        <path d={`M-20 60H${x - w - 6}L${x - w * 1.6} 340H-20Z`} fill="#fff" opacity={id === 'tux' ? 0.13 : 0.3} />
        <path d={`M${x + 4} 60H320V340H${x + 14}Z`} fill="#1c1030" opacity=".13" /><path d={`M${x + w + 8} 60H320V340H${x + w * 1.7}Z`} fill="#1c1030" opacity=".16" />
        {id === 'jersey' && (
          <>
            <P d={`M${x - w} ${y - 30}H${x + w}V${y - 4}L${x} ${y + 26}L${x - w} ${y - 4}Z`} c={C.red} /><P d={`M${x - w + 8} ${y - 30}H${x + w - 8}V${y - 8}L${x} ${y + 15}L${x - w + 8} ${y - 8}Z`} c={C.goldLit} />
            <path d={starAt(badge[0], badge[1], 15)} fill="#1c1512" />
          </>
        )}
        {id === 'tux' && (
          <>
            <P d={`M${x - w} ${y - 30}H${x + w}V${y - 6}L${x} ${y + 72}L${x - w} ${y - 6}Z`} c={C.cream} /><P d={`M${x} ${y - 30}H${x + w}V${y - 6}L${x} ${y + 72}Z`} c={C.creamShade} />
            <P d={`M${x - w - 2} ${y - 30}L${x - w - 14} ${y + 24}L${x - w + 1} ${y + 30}L${x - w - 5} ${y + 40}L${x} ${y + 80}V${y + 64}L${x - w + 7} ${y - 6}Z`} c={C.nightLit} />
            <P d={`M${x + w + 2} ${y - 30}L${x + w + 14} ${y + 24}L${x + w - 1} ${y + 30}L${x + w + 5} ${y + 40}L${x} ${y + 80}V${y + 64}L${x + w - 7} ${y - 6}Z`} c={C.nightDeep} />
            <P d={`M${x} ${y + 11}L${x - 23} ${y - 1}V${y + 23}ZM${x} ${y + 11}L${x + 23} ${y - 1}V${y + 23}Z`} c={C.nightDeep} /><P d={`M${x - 5} ${y + 5}h10v12h-10z`} c={C.nightLit} />
            <circle cx={x} cy={y + 34} r="3.5" fill={C.nightDeep} /><circle cx={x} cy={y + 47} r="3.5" fill={C.nightDeep} />
          </>
        )}
        {id === 'fugu' && (
          <>
            <P d={`M${x - w - 6} ${y - 30}H${x + w + 6}V${y}L${x + 12} ${y + 40}H${x - 12}L${x - w - 6} ${y}Z`} c={C.gold} /><P d={`M${x} ${y - 30}H${x + w + 6}V${y}L${x + 12} ${y + 40}H${x}Z`} c={C.goldDeep} />
            <P d={`M${x - w + 4} ${y - 30}H${x + w - 4}V${y - 5}L${x + 5} ${y + 26}H${x - 5}L${x - w + 4} ${y - 5}Z`} c={C.cream} /><path d={`M-20 ${hem - 9}H320V${hem + 1}H-20Z`} fill={C.gold} />
          </>
        )}
      </g>
    </>
  )
}

/* ── dressing someone ── */

/** what's passed to a character's body and head: the clothes to put in place, and whether to leave their own hat off */
export interface Dress { hat?: ReactNode; clothes?: ReactNode; gold: boolean }
export function dress(who: PaperCharacter, wear: Wear = []): Dress {
  const hat = slotOf(wear, 'hat')
  const neck = slotOf(wear, 'neck')
  return {
    hat: hat && who.hat ? <g className="crew-worn"><Hat id={hat} at={who.hat} /></g> : undefined,
    clothes: neck && who.torso ? <g className="crew-worn"><Clothes id={neck} torso={who.torso} /></g> : undefined,
    gold: !!slotOf(wear, 'paint'),
  }
}

/** the head's own square, made taller when there's a hat on it */
export function headBox(who: PaperCharacter, hat: boolean) {
  const [x, y, w, h] = who.headBox.split(' ').map(Number)
  if (!hat || !who.hat) return who.headBox
  const top = Math.min(y, who.hat[1] - who.hat[2] * 0.76)
  const side = Math.max(w, y + h - top)
  return `${x + w / 2 - side / 2} ${top} ${side} ${side}`
}

/* gold paint: every colour becomes the gold as light or dark as it was, clothes aside */
const RAMP = [[46, 26, 6], [150, 92, 12], [226, 158, 28], [255, 208, 84], [255, 246, 206]]
export function goldLeaf(svg: SVGSVGElement | null) {
  svg?.querySelectorAll<SVGElement>('[fill], [stroke]').forEach((el) => {
    if (el.closest('.crew-worn, .crew-back')) return
    for (const a of ['fill', 'stroke']) {
      const c = el.getAttribute(a)
      // what's already gold is written as rgb(), so it's never done twice
      if (!c?.startsWith('#')) continue
      const hex = c.length === 4 ? [...c.slice(1)].map((h) => h + h).join('') : c.slice(1)
      const [r, g, b] = [0, 2, 4].map((i) => parseInt(hex.slice(i, i + 2), 16))
      const at = ((r * 0.3 + g * 0.59 + b * 0.11) / 255) * (RAMP.length - 1)
      const i = Math.min(Math.floor(at), RAMP.length - 2)
      el.setAttribute(a, `rgb(${RAMP[i].map((v, k) => Math.round(v + (RAMP[i + 1][k] - v) * (at - i))).join(' ')})`)
    }
  })
}
