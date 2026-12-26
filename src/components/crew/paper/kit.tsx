import { useContext, useEffect, useLayoutEffect, useRef, type ReactNode, type RefObject } from 'react'
import { Extras, faceFor, heart, Pulling, star, type Expression, type Look } from './faces'
import { P, Weave } from './folds'
import type { Wear } from '../../faces/wardrobe'
import { dress, goldLeaf, headBox, slotOf, type Dress, type Torso } from './wear'
import '../../../styles/crew.css'

export { P, Weave }

/*
 * The crew, folded out of paper: no outlines, one colour family each, light from the left. Every
 * character is drawn on a 300×360 sheet with the floor at y 336, in three parts: the shape hanging
 * behind them, the body, and the head (which is also used on its own, small, on score cards).
 */

/** the six ways a body can stand; the game's other moods borrow one and bring their own face (faces.tsx) */
export type Mood = 'idle' | 'smug' | 'shock' | 'win' | 'sulk' | 'ouch'
/** lightest to darkest; the last is the ink their eyes are drawn in */
export type Shades = [string, string, string, string, string, string, string]
export interface PaperCharacter {
  /** also picks their moves in crew.css */
  id: string
  name: string
  /** the card or stage behind them */
  bg: string
  shades: Shades
  /** half the width of the shadow on the floor */
  shadow: number
  /** the square of the sheet their head fills */
  headBox: string
  /** where a hat sits: the middle of its brim, and how wide it is */
  hat?: [x: number, y: number, w: number]
  /** what clothes are cut to */
  torso?: Torso
  /** what they wave with, if it isn't their own paper */
  hand?: [string, string]
  back: ReactNode
  /** `on.clothes` goes over the chest and under the arms */
  body: (mood: Mood, on?: Dress) => ReactNode
  /** the hat goes on top by itself; `on.hat` is there for heads that take their own off for it */
  head: (mood: Mood, on?: Dress) => ReactNode
}


/** an arm or leg through these points, folded down its length into a lit side and a shaded one */
export function Limb({ at, w, lit, shade }: { at: [number, number][]; w: number; lit: string; shade: string }) {
  return (
    <>
      {at.slice(1).map(([x2, y2], i) => {
        const [x1, y1] = at[i]
        const len = Math.hypot(x2 - x1, y2 - y1)
        // reaches a little past each joint so the folds meet
        const ux = (x2 - x1) / len, uy = (y2 - y1) / len, o = w * 0.3
        const a = [x1 - ux * o, y1 - uy * o], b = [x2 + ux * o, y2 + uy * o]
        // the lit side is always the one facing left (or up, for a level limb)
        const flip = uy < 0 || (uy === 0 && ux > 0) ? 1 : -1
        const nx = (uy * w * flip) / 2, ny = (-ux * w * flip) / 2
        const pts = (s: number) => `${a[0] + nx * s},${a[1] + ny * s} ${b[0] + nx * s},${b[1] + ny * s} ${b[0]},${b[1]} ${a[0]},${a[1]}`
        return <g key={i}><polygon points={pts(1)} fill={lit} /><polygon points={pts(-1)} fill={shade} /></g>
      })}
    </>
  )
}

/** a six-sided hand */
export const Hand = ({ x, y, r = 11, lit, shade }: { x: number; y: number; r?: number; lit: string; shade: string }) => (
  <g transform={`translate(${x} ${y}) scale(${r})`}>
    <path d="M-1-.45L0-1 1-.45V.45L0 1-1 .45Z" fill={lit} /><path d="M0-1L1-.45V.45L0 1Z" fill={shade} />
  </g>
)

/** two short legs in blocky shoes */
export const Legs = ({ x = 150, gap = 22, w = 30, top = 290, c, shoe }: { x?: number; gap?: number; w?: number; top?: number; c: [string, string]; shoe: [string, string] }) => (
  <>
    {[-1, 1].map((s, i) => {
      const cx = x + s * gap
      return (
        <g key={s}>
          <path d={`M${cx - w / 2} ${top}h${w}v36h${-w}z`} fill={c[i]} />
          <path d={`M${cx - w / 2 - (s < 0 ? 7 : 1)} 336v-14l6-6h${w - 4}l6 6v14z`} fill={shoe[i]} />
        </g>
      )
    })}
  </>
)

/* ── faces: eyes, brows and a mouth, in simple shapes ── */

const OWN: Record<Mood, Expression> = {
  idle: { brow: [0, 13], eyes: 'pill', mouth: 'flat' },
  smug: { brow: [2, 3, 9], eyes: 'half', mouth: 'smirk' },
  shock: { brow: [-11, -10], eyes: 'wide', mouth: 'o' },
  win: { brow: [-7, 4], eyes: 'happy', mouth: 'open' },
  sulk: { brow: [0, -20], eyes: 'sad', mouth: 'frown' },
  ouch: { brow: [4, 20], eyes: 'squint', mouth: 'zig' },
}

interface FaceProps {
  x: number
  y: number
  gap: number
  /** the eyes; `pupil` is the dot in a shocked one, for faces with pale eyes */
  dark: string
  pupil?: string
  brow: string
  mouth: string
  mouthY: number
  mood: Mood
  /** friendly faces don't frown while they wait */
  calm?: boolean
  s?: number
}

export function PaperFace({ x, y, gap, dark, pupil = dark, brow, mouth, mouthY, mood, calm, s: size = 1 }: FaceProps) {
  const pulling = useContext(Pulling)
  const { brow: [up, dig, cock = 0], eyes, mouth: lips, cheeks }: Expression = pulling ?? (calm && mood === 'idle' ? { brow: [-5, 0], eyes: 'pill', mouth: 'curve' } : OWN[mood])
  const line = { fill: 'none', stroke: dark, strokeWidth: 6, strokeLinecap: 'round', strokeLinejoin: 'round' } as const
  const thin = { ...line, stroke: mouth, strokeWidth: 5 }
  const eye = (s: number): ReactNode => {
    switch (eyes) {
      case 'happy': return <path d="M-9 4Q0 -11 9 4" {...line} />
      case 'squint': return <path d="M8-8L-6 0L8 8" {...line} />
      case 'half': return <path d="M-8-2H8Q8 9 0 9T-8-2Z" fill={dark} />
      case 'sad': return <path d="M-7-6L8 1Q8 10 0 10T-7-6Z" fill={dark} />
      case 'wide': return <><circle r="11" fill="#fffaf2" /><circle r="4.5" fill={pupil} /></>
      case 'shut': return <path d="M-9-1Q0 9 9-1" {...line} />
      case 'line': return <path d="M-8 1H8" {...line} />
      case 'small': return <circle r="4.5" fill={dark} />
      case 'heart': return <path className="crew-beat" d={heart(12)} fill="#f0567f" />
      case 'star': return <path className="crew-beat" d={star(13)} fill="#ffc531" stroke={dark} strokeWidth="2.5" strokeLinejoin="round" />
      case 'wink': if (s > 0) return <path d="M-9 4Q0 -9 9 4" {...line} />
    }
    // open: as they are, or rolled up and away to think
    return <rect className="crew-pill" x={eyes === 'up' ? 0.5 : -4.5} y={eyes === 'up' ? -14 : -10} width="9" height={eyes === 'up' ? 16 : 20} rx="4.5" fill={dark} />
  }
  const said: Record<typeof lips, ReactNode> = {
    flat: <path d="M-11 0H11" {...thin} />,
    curve: <path d="M-11-2Q0 9 11-2" {...thin} />,
    smirk: <path d="M-10 4Q6 7 14-5" {...thin} />,
    aside: <path d="M2 2L14-1" {...thin} />,
    frown: <path d="M-13 6Q0-8 13 6" {...thin} />,
    open: <path d="M-17-5H17Q15 15 0 15T-17-5Z" fill={mouth} />,
    o: <ellipse rx="7" ry="10" cy="2" fill={mouth} />,
    gasp: <path d="M-10-6H10L15 14H-15Z" fill={mouth} stroke={mouth} strokeWidth="4" strokeLinejoin="round" />,
    zig: <path d="M-15 3l7.5-7 7.5 7 7.5-7 7.5 7" {...thin} />,
    teeth: <><path d="M-17-7H17L13 9H-13Z" fill="#fffaf2" stroke={pupil} strokeWidth="3" strokeLinejoin="round" /><path d="M-15 1H15M-6-6V8M6-6V8" stroke={pupil} strokeWidth="2" /></>,
    shout: <><path d="M-17-8H17L13 14H-13Z" fill="#6b1420" stroke="#6b1420" strokeWidth="4" strokeLinejoin="round" /><path d="M-16-8H16L15-1H-15Z" fill="#fffaf2" /></>,
  }
  return (
    <g transform={`translate(${x} ${y}) scale(${size})`}>
      {cheeks && <path d={`M${-gap - 13} 13h17l-8 10zM${gap + 13} 13h-17l8 10z`} fill={cheeks === 'hot' ? '#d8392b' : '#ff7a9c'} opacity=".8" />}
      <g className={`crew-gaze${eyes === 'side' ? ' crew-glance' : ''}`}>
        {[-1, 1].map((s) => <g key={s} transform={`translate(${s * gap} 0) scale(${eyes === 'up' || eyes === 'side' ? 1 : s} 1)`}>{eye(s)}</g>)}
      </g>
      {[-1, 1].map((s) => (
        <g key={s} transform={`translate(${s * gap} 0) scale(${s} 1)`}>
          <path className="crew-brow" d="M-13-4L15-8V2L-13 5Z" fill={brow} style={{ transform: `translateY(${-19 + up - (s > 0 ? cock : 0)}px) rotate(${-dig + 8}deg)` }} />
        </g>
      ))}
      <g transform={`translate(0 ${mouthY})`}>{said[lips]}</g>
    </g>
  )
}

/* ── putting them on a page ── */

/** their eyes follow the pointer, wherever it is */
function useEyes(ref: RefObject<SVGSVGElement | null>, off?: boolean) {
  useEffect(() => {
    if (off) return
    let frame = 0
    const move = (e: PointerEvent) => {
      cancelAnimationFrame(frame)
      frame = requestAnimationFrame(() => {
        const b = ref.current?.getBoundingClientRect()
        if (!b) return
        const dx = e.clientX - (b.left + b.width / 2)
        const dy = e.clientY - (b.top + b.height * 0.33)
        const far = Math.max(Math.hypot(dx, dy), b.width * 0.8)
        ref.current!.style.setProperty('--lx', (dx / far).toFixed(2))
        ref.current!.style.setProperty('--ly', (dy / far).toFixed(2))
      })
    }
    addEventListener('pointermove', move)
    addEventListener('pointerdown', move)
    return () => {
      cancelAnimationFrame(frame)
      removeEventListener('pointermove', move)
      removeEventListener('pointerdown', move)
    }
  }, [ref, off])
}

const handOf = (who: PaperCharacter) => who.hand ?? ([who.shades[1], who.shades[2]] as [string, string])

/** head to toe */
export function PaperFigure({ who, mood: look = 'idle', wear, plain, still }: { who: PaperCharacter; mood?: Look; wear?: Wear; /** without the shape behind them */ plain?: boolean; /** standing still, for a page full of them */ still?: boolean }) {
  const ref = useRef<SVGSVGElement>(null)
  const on = dress(who, wear)
  const { body: mood, own } = faceFor(look)
  useEyes(ref, still)
  useLayoutEffect(() => {
    if (on.gold) goldLeaf(ref.current)
  })
  return (
    <svg ref={ref} className={`crew crew--${who.id} crew--${mood}${own ? ` crew--x crew--x-${look}` : ''}${still ? ' crew--still' : ''}`} viewBox="0 0 300 360" aria-hidden="true">
      {!plain && <g className="crew-back">{who.back}</g>}
      <ellipse cx="150" cy="338" rx={who.shadow} ry="8" fill={who.shades[6]} opacity=".22" />
      <g key={`${look}${on.gold}`} className="crew-move">
        <g className="crew-pose">
          {who.body(mood, on)}
          <g className="crew-head">
            <Pulling.Provider value={own ? { ...own, look } : null}>{who.head(mood, on)}</Pulling.Provider>
            {on.hat}
            {/* the wave is their whole arm's job here */}
            <Extras list={own?.extra?.filter((e) => e !== 'wave')} box={who.headBox} hand={handOf(who)} flip={who.id === 'spidops' && !['shock', 'sulk', 'ouch'].includes(mood)} />
          </g>
        </g>
      </g>
    </svg>
  )
}

/** only the head, for small places, with their hat and paint */
export function PaperHead({ who, mood: look = 'idle', wear, size = 44 }: { who: PaperCharacter; mood?: Look; wear?: Wear; size?: number }) {
  const ref = useRef<SVGSVGElement>(null)
  const on = dress(who, wear)
  const { body: mood, own } = faceFor(look)
  useLayoutEffect(() => {
    if (on.gold) goldLeaf(ref.current)
  })
  return (
    <svg ref={ref} className={`crew-face crew--${mood}`} viewBox={headBox(who, !!on.hat)} width={size} height={size} aria-hidden="true">
      <g key={`${look}${on.gold}`}>
        <Pulling.Provider value={own ? { ...own, look } : null}>{who.head(mood, on)}</Pulling.Provider>
        {on.hat}
        <Extras list={own?.extra} box={who.headBox} hand={handOf(who)} />
      </g>
    </svg>
  )
}

/** one thing from the wardrobe on them, close up: hats and paint on the head, clothes on the chest */
export function PaperTryOn({ who, wear, size = 84 }: { who: PaperCharacter; wear: Wear; size?: number }) {
  if (!slotOf(wear, 'neck') || !who.torso) return <PaperHead who={who} wear={wear} size={size} />
  const on = dress(who, wear)
  const { at: [x, y], hem } = who.torso
  const side = Math.max(170, (hem - y + 70) * 1.1)
  return (
    <svg className="crew-face" viewBox={`${x - side / 2} ${hem + 12 - side} ${side} ${side}`} width={size} height={size} aria-hidden="true">
      {who.body('idle', on)}{who.head('idle', on)}
    </svg>
  )
}
