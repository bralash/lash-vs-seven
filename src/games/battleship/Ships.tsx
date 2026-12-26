import type { ShipId } from './engine'
import carrier from './sprites/carrier.webp'
import carrierSunk from './sprites/carrier-sunk.webp'
import battleship from './sprites/battleship.webp'
import battleshipSunk from './sprites/battleship-sunk.webp'
import cruiser from './sprites/cruiser.webp'
import cruiserSunk from './sprites/cruiser-sunk.webp'
import submarine from './sprites/submarine.webp'
import submarineSunk from './sprites/submarine-sunk.webp'
import destroyer from './sprites/destroyer.webp'
import destroyerSunk from './sprites/destroyer-sunk.webp'

/*
 * Pictures of the folded ships (board3d/ships.ts) from above, bow to the right: for the flat board and the row of
 * ships still afloat. Each intact/sunk pair is the same size. `hull` is the part of the picture that's fitted
 * to the ship's squares.
 */
const ART: Record<ShipId, { src: string; sunk: string; w: number; h: number; hull: { x: number; y: number; w: number; h: number } }> = {
  carrier: { src: carrier, sunk: carrierSunk, w: 672, h: 128, hull: { x: 0, y: 0, w: 672, h: 128 } },
  battleship: { src: battleship, sunk: battleshipSunk, w: 532, h: 106, hull: { x: 0, y: 0, w: 532, h: 106 } },
  cruiser: { src: cruiser, sunk: cruiserSunk, w: 392, h: 89, hull: { x: 0, y: 0, w: 392, h: 89 } },
  submarine: { src: submarine, sunk: submarineSunk, w: 392, h: 106, hull: { x: 0, y: 0, w: 392, h: 106 } },
  destroyer: { src: destroyer, sunk: destroyerSunk, w: 252, h: 75, hull: { x: 0, y: 0, w: 252, h: 75 } },
}

/** How wide a ship's body is drawn across the board, in squares: chunky art is squeezed, slim art widened. */
const MIN_BEAM = 0.5
const MAX_BEAM = 0.86

export const shipImage = (id: ShipId, sunk = false) => (sunk ? ART[id].sunk : ART[id].src)

/**
 * A ship on the grid, in its own [0, len] × [0, 1] strip: its first square is (col, row) and `down`
 * turns it to run down the board, bow at the bottom. Placed with a CSS transform so moves and turns slide.
 */
export function ShipSprite({ id, len, col, row, down, sunk, cls }: { id: ShipId; len: number; col: number; row: number; down: boolean; sunk?: boolean; cls: string }) {
  const a = ART[id]
  const s = (len - 0.1) / a.hull.w
  const sy = Math.min(Math.max(s, MIN_BEAM / a.hull.h), MAX_BEAM / a.hull.h)
  const x = len / 2 - (a.hull.x + a.hull.w / 2) * s
  const y = 0.5 - (a.hull.y + a.hull.h / 2) * sy
  const place = down ? `translate(${col + 1}px, ${row}px) rotate(90deg)` : `translate(${col}px, ${row}px) rotate(0deg)`
  return (
    <g className={cls} style={{ transform: place }}>
      <rect x={0.05} y={0.05} width={len - 0.1} height={0.9} className="bs-ship__pick" />
      <image href={sunk ? a.sunk : a.src} x={x} y={y} width={a.w * s} height={a.h * sy} preserveAspectRatio="none" />
    </g>
  )
}
