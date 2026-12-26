import { useId } from 'react'

/* The logo: a playing card, half Lash and half Seven. The 7 is the L turned half a circle, so whichever
   way up you hold it, it says the same thing. Drawn in a 100×100 box; also used by the shared result
   picture (Path2D). public/favicon.svg is the same card standing straight with thicker letters, for tiny
   sizes, and the app icons and share.jpg are photographed from /dev/sharepic (see there). */

export const CARD = 'M27 4H73A10 10 0 0 1 83 14V86A10 10 0 0 1 73 96H27A10 10 0 0 1 17 86V14A10 10 0 0 1 27 4Z'
/** the two halves, each folded once: path, colour */
export const CARD_FOLDS = [
  ['M17 4L83 96H17Z', '#ff7a3d'],
  ['M17 4L50 50L17 96Z', '#ff9b66'],
  ['M83 96L17 4H83Z', '#3f5fd8'],
  ['M83 96L50 50L83 4Z', '#5b7cf5'],
] as const
/** the L, and the side of it that's folded into shade */
export const CARD_L = 'M24 41H40.500V71.500H60V88H24Z'
export const CARD_L_FOLD = 'M24 88L40.500 71.500H60V88Z'
export const CARD_TILT = 9
export const CARD_PAPER = ['#fffaec', '#f6ead0'] as const

const L = () => (
  <>
    <path d={CARD_L} fill={CARD_PAPER[0]} />
    <path d={CARD_L_FOLD} fill={CARD_PAPER[1]} />
  </>
)

export function LogoMark({ className = 'logo__mark' }: { className?: string }) {
  const id = useId()
  return (
    <svg className={className} viewBox="0 0 100 100" aria-hidden="true">
      <clipPath id={id}><path d={CARD} /></clipPath>
      <g transform={`rotate(${CARD_TILT} 50 50)`}>
        <g clipPath={`url(#${id})`}>{CARD_FOLDS.map(([d, fill]) => <path key={d} d={d} fill={fill} />)}</g>
        <L />
        <g transform="rotate(180 50 50)"><L /></g>
      </g>
    </svg>
  )
}
