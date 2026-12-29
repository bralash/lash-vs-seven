import type { CSSProperties, ReactNode } from 'react'
import { P } from '../../components/crew/paper/folds'

/* Shared pieces for the acted stickers: things that move, paper hands and a few everyday shapes. */

export type Pair = [lit: string, shade: string]

type Move = 'drop' | 'rise' | 'pop' | 'come' | 'wag' | 'nudge' | 'beat' | 'spin' | 'puff' | 'away' | 'grow'
interface MoveProps {
  /**
   * drop/rise/pop/come/grow arrive and stay as drawn; wag/nudge/beat/spin move on the spot and end as
   * drawn; puff is only seen in passing; away leaves (a still picture shows it as drawn)
   */
  k: Move
  /** starts after, takes (seconds), how many times */
  d?: number
  t?: number
  n?: number | 'infinite'
  /** how far, and how much of a turn */
  x?: number
  y?: number
  r?: number
  /** turns and grows from here, in its own box */
  o?: string
  /** the easing */
  e?: string
  children: ReactNode
}
export const A = ({ k, d = 0, t = 0.4, n = 1, x = 0, y = 0, r = 0, o, e, children }: MoveProps) => (
  <g className={`sa sa-${k}`} style={{ '--d': `${d}s`, '--t': `${t}s`, '--n': n, '--x': `${x}px`, '--y': `${y}px`, '--r': `${r}deg`, '--o': o ?? '50% 50%', '--e': e ?? 'var(--spring-in)' } as CSSProperties}>
    {children}
  </g>
)
export const At = ({ x = 0, y = 0, s = 1, r = 0, sx = 1, children }: { x?: number; y?: number; s?: number; r?: number; /** -1 turns it to face the other way */ sx?: 1 | -1; children: ReactNode }) => (
  <g transform={`translate(${x} ${y}) rotate(${r}) scale(${s * sx} ${s})`}>{children}</g>
)
/** heavy things fall faster and faster */
export const FALL = 'cubic-bezier(.6, 0, 1, .7)'

/** short lines flying out from a point */
export const Burst = ({ d = 0, r = 26, c = '#ffc531', n = 8 }: { d?: number; r?: number; c?: string; n?: number }) => (
  <A k="puff" d={d} t={0.4}>
    <g stroke={c} strokeWidth="4.500" strokeLinecap="round">{Array.from({ length: n }, (_, i) => <path key={i} d={`M0 ${-r}V${-r - 9}`} transform={`rotate(${(i * 360) / n})`} />)}</g>
  </A>
)
/** dust kicked up to both sides */
export const Dust = ({ d = 0, w = 30 }: { d?: number; w?: number }) => (
  <>
    {[-1, 1].map((s) => (
      <At key={s} x={s * w} sx={s as 1 | -1}>
        <A k="puff" d={d} t={0.55} x={14} y={-8}><P d="M0 4L4-6L13-9L20-2L18 6L8 9Z" c="#fff0d6" /></A>
      </At>
    ))}
  </>
)
export const Twinkle = ({ x, y, r = 10, d = 0 }: { x: number; y: number; r?: number; d?: number }) => (
  <At x={x} y={y} s={r / 10}><A k="pop" d={d} t={0.3}><P d="M0-10L2.600-2.600L10 0L2.600 2.600L0 10L-2.600 2.600L-10 0L-2.600-2.600Z" c="#ffc531" /><P d="M0-10L2.600-2.600L10 0L2.600 2.600L0 10Z" c="#e09f1e" /></A></At>
)
export const Steam = ({ x = 0, y = 0, d = 0 }: { x?: number; y?: number; d?: number }) => (
  <At x={x} y={y}>
    {[-10, 0, 10].map((sx, i) => <A key={sx} k="nudge" d={d + i * 0.15} t={0.8} n="infinite" y={-5}><path d={`M${sx} 0q-5-6 0-11t0-11`} fill="none" stroke="#fffaf0" strokeWidth="4" strokeLinecap="round" opacity=".9" /></A>)}
  </At>
)

type Digit = 0 | 1
/**
 * A hand in the sender's own paper, palm to us, thumb on the left, drawn round its palm. `up`: which of
 * the four fingers are up, first to little; `thumb`: tucked in, or out to the side.
 */
export function Paw({ c: [lit, shade], up = [1, 1, 1, 1], thumb = 'out', close }: { c: Pair; up?: [Digit, Digit, Digit, Digit]; thumb?: 'in' | 'out'; /** fingers held together */ close?: boolean }) {
  const spread = close ? [0, 0, 0, 0] : [-12, -4, 5, 16]
  return (
    <>
      <P d="M-10 14H10V30H-10Z" c={shade} />
      {thumb === 'out' && <g transform="translate(-13 4) rotate(-58)"><P d="M-5 2V-16L0-20L5-16V2Z" c={lit} /></g>}
      {up.map((u, i) => {
        const x = -11.5 + i * 7.6
        return u ? (
          <g key={i} transform={`translate(${x} -10) rotate(${spread[i]})`}>
            <P d={`M-3.700 4V${-[16, 19, 17, 12][i]}L0 ${-[20, 23, 21, 16][i]}L3.700 ${-[16, 19, 17, 12][i]}V4Z`} c={lit} />
            <P d={`M0 4V${-[20, 23, 21, 16][i]}L3.700 ${-[16, 19, 17, 12][i]}V4Z`} c={shade} />
          </g>
        ) : null
      })}
      <P d="M-15-8L-11-13H12L16-8V9L9 19H-8L-15 10Z" c={lit} /><P d="M3-13H12L16-8V9L9 19H1Z" c={shade} />
      {up.map((u, i) => !u && <P key={i} d={`M${-15 + i * 7.6}-11l3.500-3.500 3.500 3.500V-1l-3.500 3-3.500-3Z`} c={i > 1 ? lit : shade} />)}
      {thumb === 'in' && <P d="M-15 3L3 1L7 5L3 9L-13 11Z" c={shade} />}
    </>
  )
}

/** a fist from the side with the thumb straight up */
export const ThumbUp = ({ c: [lit, shade] }: { c: Pair }) => (
  <>
    <P d="M-32-3H-16V23H-32Z" c={CUFF} /><P d="M-32 10H-16V23H-32Z" c="#ddd4c6" />
    <P d="M-16 0L-7-13L-5-31L2-37L9-32L8-9L4 6Z" c={lit} /><P d="M2-37L9-32L8-9L4 6L0-8Z" c={shade} />
    <P d="M-17-4L-6-9H17L23-3V4H-4L-17 22Z" c={lit} /><P d="M-17 22L-6 4H23L21 26L15 31H-9Z" c={shade} />
    {[-2, 7, 16, 25].map((y, i) => <P key={y} d={`M-3 ${y - 6}H${[22, 25, 24, 20][i]}L${[25, 28, 27, 23][i]} ${y - 2}L${[22, 25, 24, 20][i]} ${y + 2}H-3Z`} c={i % 2 ? shade : lit} />)}
  </>
)
/** two hands pressed together, seen from the front */
export const Praying = ({ c: [lit, shade] }: { c: Pair }) => (
  <>
    <P d="M-3-38L-9-30L-12-8L-20 8L-14 30H0V-36Z" c={lit} /><P d="M3-38L9-30L12-8L20 8L14 30H0V-36Z" c={shade} />
    <P d="M-1-4L-10 6L-7 11L-1 6Z" c={shade} /><P d="M1-4L10 6L7 11L1 6Z" c={lit} />
    <P d="M-17 22H0V34H-14Z" c={CUFF} /><P d="M17 22H0V34H14Z" c="#ddd4c6" />
  </>
)
const CUFF = '#fffaf0'

export const Ball = ({ s = 1 }: { s?: number }) => (
  <g transform={`scale(${s})`}><P d="M-7-15H7L15-6V7L7 15H-7L-15 7V-6Z" c="#fffaf0" /><P d="M3-15H7L15-6V7L7 15H0Z" c="#d9d2c6" /><P d="M0-7L7-2L4 6H-4L-7-2Z" c="#1c1512" /><P d="M-7-15H-1L-3-12H-8ZM15-4V4L12 2V-2ZM-15-4V4L-12 2V-2ZM-6 15H-1L-3 12H-8Z" c="#1c1512" /></g>
)
/** half a face of red paper */
export const Heart = ({ c = '#f0567f', d = '#cf3a64' }: { c?: string; d?: string }) => (
  <><P d="M0 24L-25-3L-23-15L-12-21L0-10L12-21L23-15L25-3Z" c={c} /><P d="M0 24V-10L12-21L23-15L25-3Z" c={d} /></>
)
