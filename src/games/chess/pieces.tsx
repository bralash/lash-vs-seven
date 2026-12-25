import { type Kind } from './engine'

/**
 * Our own chunky pieces, on a 48×48 grid: a filled body with an ink outline, then ink details.
 * Plain path strings, so the flat board, the taken rows and the share card can all draw the very same pieces on its canvas.
 */
export const PIECE_ART: Record<Kind, { body: string; detail: string }> = {
  p: {
    body: 'M24 8 a7.5 7.5 0 0 1 4.6 13.4 L31 25 H28.5 C29 30 31.5 33 35 36 V42 H13 V36 C16.500 33 19 30 19.500 25 H17 L19.400 21.400 A7.500 7.500 0 0 1 24 8 Z',
    detail: 'M13.500 36.500 H34.500',
  },
  n: {
    body: 'M13 42 V37 C13 31 20 28 21 22 L15 26 L9.500 22.500 L12 15 L19 9.500 L20 4.500 L25 8 C34 9 38.500 18 37 28 L35.500 37 V42 Z',
    detail: 'M13.500 37 H35.500 M28.500 13 C32 17 33 22 32 28',
  },
  b: {
    body: 'M24 4 a3 3 0 0 1 2.200 5 C32 13 34.500 18 33 23 L29.500 27.500 L31.500 36 H35 V42 H13 V36 H16.500 L18.500 27.500 L15 23 C13.500 18 16 13 21.800 9 A3 3 0 0 1 24 4 Z',
    detail: 'M24.500 20 L29 13.500 M18.500 27.500 H29.500 M16.500 36 H31.500',
  },
  r: {
    body: 'M11 7 H17 V11 H21 V7 H27 V11 H31 V7 H37 V17 L32.500 20 L33.500 35 H37 V42 H11 V35 H14.500 L15.500 20 L11 17 Z',
    detail: 'M15.500 20 H32.500 M14.500 35 H33.500',
  },
  q: {
    body: 'M24 4 a3 3 0 0 1 1.600 5.500 L29.500 18 L35 11.800 a3 3 0 1 1 3.800 .800 L35 29 L36 36 V42 H12 V36 L13 29 L9.200 12.600 a3 3 0 1 1 3.800 -.800 L18.500 18 L22.400 9.500 A3 3 0 0 1 24 4 Z',
    detail: 'M13 29 H35 M12.500 36 H35.500',
  },
  k: {
    body: 'M21.500 3 H26.500 V6 H30 V11 H26.500 V15 C35 11.500 41 17 39 23.500 C38 27 35.500 29 34.500 31 L36 36 V42 H12 V36 L13.500 31 C12.500 29 10 27 9 23.500 C7 17 13 11.500 21.500 15 V11 H18 V6 H21.500 Z',
    detail: 'M13.500 30.500 H34.500 M12.500 36 H35.500 M24 18 V26',
  },
}
/** the knight's eye: a dot rather than a line */
export const KNIGHT_EYE = [19.5, 15.5, 1.7] as const

export function PieceArt({ kind, white, className = '' }: { kind: Kind; white: boolean; className?: string }) {
  const art = PIECE_ART[kind]
  return (
    <svg className={`ch-art ch-art--${white ? 'w' : 'b'} ${className}`} viewBox="0 0 48 48" aria-hidden="true">
      <path className="ch-art__body" d={art.body} />
      <path className="ch-art__detail" d={art.detail} />
      {kind === 'n' && <circle className="ch-art__eye" cx={KNIGHT_EYE[0]} cy={KNIGHT_EYE[1]} r={KNIGHT_EYE[2]} />}
    </svg>
  )
}
