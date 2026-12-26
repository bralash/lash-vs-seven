import * as THREE from 'three'
import type { ShipId } from '../engine'
import { box, faces, join, post, tinted, type Point } from './fold'

/*
 * The five ships, folded from card: cream decks on dark hulls so they read on blue water, each with a colour of
 * its own. Bow towards +x, waterline at 0. Each comes in two halves, because a ship that's sunk breaks in the middle.
 */

const HULL = '#31405f'
const DECK = '#f3e6c8'
const TOP = '#fff6e2'
const DARK = '#232a3d'
const GLASS = '#3f5f86'

export interface Folded {
  aft: THREE.BufferGeometry
  fore: THREE.BufferGeometry
  /** its outline on the water, for the foam round it */
  outline: THREE.Vector2[]
}

/** across the ship at `x`: half its width at the deck, and the deck's height */
type Rib = [x: number, half: number, deck: number]

/** the hull between two places along it, shut at both ends */
function hull(ribs: Rib[], from: number, to: number, stripe: string, deck = DECK, low = -0.16, side = HULL) {
  const at = (x: number): Rib => {
    const k = Math.max(1, ribs.findIndex((r) => r[0] >= x))
    const [a, b] = [ribs[k - 1], ribs[k]]
    const t = (x - a[0]) / (b[0] - a[0])
    return [x, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t]
  }
  const cut = [at(from), ...ribs.filter((r) => r[0] > from + 0.001 && r[0] < to - 0.001), at(to)]
  // keel, the painted band, the side, the deck: down one flank and up the other
  const ring = ([x, w, y]: Rib): Point[] => {
    const band = low + (y - low) * 0.42
    return [[x, low, -w * 0.62], [x, band, -w * 0.84], [x, y, -w], [x, y, w], [x, band, w * 0.84], [x, low, w * 0.62]]
  }
  const paint = [stripe, side, deck, side, stripe]
  const out: THREE.BufferGeometry[] = []
  for (let k = 1; k < cut.length; k++) {
    const a = ring(cut[k - 1])
    const b = ring(cut[k])
    paint.forEach((c, i) => out.push(faces([a[i], b[i], b[i + 1], a[i], b[i + 1], a[i + 1]], c)))
  }
  for (const end of [ring(cut[0]), ring(cut.at(-1)!)]) out.push(faces([1, 2, 3, 4].flatMap((i) => [end[0], end[i], end[i + 1]]), DARK))
  return out
}

/** a turret with its guns, pointing along the ship */
const gun = (x: number, y: number, s: number, way: 1 | -1, color: string) => [
  post(0.2 * s, 0.15 * s, 0.15 * s, 6, x, y, 0, color),
  box(0.38 * s, 0.05 * s, 0.05 * s, x + way * 0.27 * s, y + 0.06 * s, -0.06 * s, DARK),
  box(0.38 * s, 0.05 * s, 0.05 * s, x + way * 0.27 * s, y + 0.06 * s, 0.06 * s, DARK),
]
const funnel = (x: number, y: number, s: number, color: string) => [post(0.13 * s, 0.11 * s, 0.3 * s, 6, x, y, 0, color), post(0.115 * s, 0.115 * s, 0.08 * s, 6, x, y + 0.3 * s, 0, DARK)]
/** a little paper dart, parked on deck */
const dart = (x: number, y: number, z: number, s: number, color: string): THREE.BufferGeometry[] => {
  const p = (a: number, b: number, c: number): Point => [x + a * s, y + b * s, z + c * s]
  return [
    faces([p(0.5, 0.1, 0), p(-0.4, 0.12, -0.42), p(-0.25, 0.14, -0.03), p(0.5, 0.1, 0), p(-0.25, 0.14, 0.03), p(-0.4, 0.12, 0.42)], color),
    faces([p(0.4, 0.1, 0), p(-0.45, 0.36, 0), p(-0.3, 0.1, 0)], DARK),
  ]
}

interface Plan {
  len: number
  ribs: Rib[]
  color: string
  parts: () => THREE.BufferGeometry[]
}

const PLANS: Record<ShipId, Plan> = {
  carrier: {
    len: 5,
    color: '#ff6a2b',
    ribs: [[-2.38, 0.24, 0.3], [-2.2, 0.32, 0.3], [1.5, 0.32, 0.3], [2.1, 0.16, 0.32], [2.38, 0.02, 0.34]],
    parts: () => {
      const y = 0.4
      const dash = Array.from({ length: 9 }, (_, k) => box(0.26, 0.012, 0.045, -1.9 + k * 0.46, y, -0.07, TOP))
      return [
        ...dash,
        box(0.05, 0.012, 0.6, -2.0, y, -0.04, '#ffc531'), box(0.05, 0.012, 0.6, 1.72, y, -0.04, '#ffc531'),
        box(0.86, 0.2, 0.17, 0.2, y, 0.31, TOP), box(0.5, 0.17, 0.15, 0.26, y + 0.2, 0.31, DECK), box(0.52, 0.06, 0.16, 0.26, y + 0.26, 0.31, GLASS),
        box(0.18, 0.16, 0.14, -0.04, y + 0.37, 0.31, '#ff6a2b'), post(0.025, 0.02, 0.42, 4, 0.38, y + 0.37, 0.31, DARK), box(0.22, 0.03, 0.03, 0.38, y + 0.62, 0.31, DARK),
        ...dart(-1.5, y, 0.2, 0.4, '#ffc531'), ...dart(-0.98, y, 0.2, 0.4, '#ff6a2b'), ...dart(1.1, y, 0.22, 0.4, '#ffc531'), ...dart(0.75, y, -0.27, 0.4, TOP),
      ]
    },
  },
  battleship: {
    len: 4,
    color: '#e23d2e',
    ribs: [[-1.88, 0.16, 0.2], [-1.6, 0.31, 0.2], [0.5, 0.35, 0.2], [1.35, 0.22, 0.24], [1.88, 0.02, 0.32]],
    parts: () => [
      box(1.5, 0.12, 0.42, -0.25, 0.2, 0, TOP),
      ...gun(1.08, 0.22, 1, 1, '#e23d2e'), ...gun(0.62, 0.32, 1, 1, '#e23d2e'), ...gun(-1.28, 0.2, 1, -1, '#e23d2e'),
      box(0.36, 0.3, 0.32, 0.14, 0.32, 0, DECK), box(0.38, 0.07, 0.34, 0.15, 0.5, 0, GLASS), box(0.22, 0.18, 0.2, 0.12, 0.62, 0, TOP), post(0.03, 0.02, 0.4, 4, 0.1, 0.8, 0, DARK), box(0.03, 0.03, 0.34, 0.1, 1, 0, DARK),
      ...funnel(-0.28, 0.32, 1.05, '#e23d2e'), ...funnel(-0.66, 0.32, 0.9, '#e23d2e'),
      ...[-1, 1].flatMap((s) => [-0.05, -0.45].map((x) => box(0.16, 0.08, 0.1, x, 0.24, s * 0.27, DARK))),
    ],
  },
  cruiser: {
    len: 3,
    color: '#2f9e68',
    ribs: [[-1.38, 0.2, 0.18], [-1.2, 0.28, 0.18], [0.4, 0.29, 0.19], [0.95, 0.18, 0.23], [1.38, 0.02, 0.31]],
    parts: () => [
      // a pad for a helicopter at the back
      tinted(new THREE.CylinderGeometry(0.22, 0.22, 0.015, 8).translate(-1, 0.19, 0), '#2f9e68'), box(0.05, 0.012, 0.22, -1.06, 0.2, 0, TOP), box(0.05, 0.012, 0.22, -0.94, 0.2, 0, TOP), box(0.12, 0.012, 0.05, -1, 0.2, 0, TOP),
      box(0.98, 0.14, 0.38, -0.12, 0.18, 0, TOP), ...gun(0.72, 0.2, 0.85, 1, '#2f9e68'),
      box(0.36, 0.22, 0.32, 0.16, 0.32, 0, DECK), box(0.38, 0.07, 0.34, 0.17, 0.43, 0, GLASS), post(0.12, 0.03, 0.36, 4, 0.08, 0.54, 0, '#2f9e68'),
      ...funnel(-0.3, 0.32, 0.85, '#2f9e68'),
    ],
  },
  submarine: {
    len: 3,
    color: '#ffc531',
    ribs: [[-1.38, 0.03, 0.05], [-1.0, 0.17, 0.13], [-0.4, 0.26, 0.19], [0.75, 0.26, 0.19], [1.15, 0.18, 0.13], [1.38, 0.05, 0.05]],
    parts: () => [
      // the back of the hull, folded to a ridge
      faces([[-1.0, 0.13, -0.17], [-0.4, 0.19, -0.26], [-0.4, 0.27, 0], [-1.0, 0.13, -0.17], [-0.4, 0.27, 0], [-1.0, 0.18, 0], [-1.0, 0.13, 0.17], [-0.4, 0.19, 0.26], [-0.4, 0.27, 0], [-1.0, 0.13, 0.17], [-0.4, 0.27, 0], [-1.0, 0.18, 0]], '#ffc531'),
      faces([[0, 0.19, -0.26], [0.75, 0.19, -0.26], [0.75, 0.27, 0], [0, 0.19, -0.26], [0.75, 0.27, 0], [0, 0.27, 0], [0, 0.19, 0.26], [0.75, 0.19, 0.26], [0.75, 0.27, 0], [0, 0.19, 0.26], [0.75, 0.27, 0], [0, 0.27, 0]], '#ffc531'),
      faces([[0.75, 0.19, -0.26], [1.15, 0.13, -0.18], [0.75, 0.27, 0], [1.15, 0.13, -0.18], [1.38, 0.05, 0], [0.75, 0.27, 0], [0.75, 0.19, 0.26], [1.15, 0.13, 0.18], [0.75, 0.27, 0], [1.15, 0.13, 0.18], [1.38, 0.05, 0], [0.75, 0.27, 0]], '#ffd75e'),
      box(0.52, 0.3, 0.2, 0.28, 0.2, 0, '#ffd75e'), box(0.54, 0.06, 0.21, 0.28, 0.36, 0, DARK), post(0.022, 0.022, 0.34, 4, 0.2, 0.5, 0, DARK), box(0.12, 0.05, 0.05, 0.24, 0.8, 0, DARK),
      faces([[-1.4, 0.05, -0.36], [-1.4, 0.05, 0.36], [-1.05, 0.08, 0]], '#e0a515'), faces([[-1.42, 0.05, 0], [-1.05, 0.12, 0], [-1.42, 0.4, 0]], DARK),
      box(0.1, 0.02, 0.62, 0.62, 0.17, 0, '#e0a515'),
    ],
  },
  destroyer: {
    len: 2,
    color: '#f06fa8',
    ribs: [[-0.88, 0.16, 0.15], [-0.7, 0.23, 0.15], [0.2, 0.24, 0.16], [0.6, 0.14, 0.2], [0.88, 0.02, 0.27]],
    parts: () => [
      box(0.66, 0.1, 0.3, -0.16, 0.15, 0, TOP), ...gun(0.42, 0.17, 0.72, 1, '#f06fa8'),
      box(0.26, 0.2, 0.26, 0.04, 0.25, 0, DECK), box(0.28, 0.06, 0.28, 0.05, 0.35, 0, GLASS), post(0.02, 0.015, 0.3, 4, 0.02, 0.45, 0, DARK),
      ...funnel(-0.26, 0.25, 0.72, '#f06fa8'), box(0.16, 0.08, 0.16, -0.66, 0.15, 0, DARK),
    ],
  },
}

export const shipLength = (id: ShipId) => PLANS[id].len

export function foldShip(id: ShipId): Folded {
  const { ribs, color, parts } = PLANS[id]
  const [a, z] = [ribs[0][0], ribs.at(-1)![0]]
  const deck = id === 'submarine' ? '#ffc531' : DECK
  const half: [THREE.BufferGeometry[], THREE.BufferGeometry[]] = [hull(ribs, a, 0, color, deck, -0.16, id === 'submarine' ? '#e0a515' : HULL), hull(ribs, 0, z, color, deck, -0.16, id === 'submarine' ? '#e0a515' : HULL)]
  if (id === 'carrier') {
    // the flight deck hangs out over the sides
    const slab: Rib[] = [[-2.4, 0.36, 0.4], [-1.2, 0.43, 0.4], [1.0, 0.43, 0.4], [1.7, 0.32, 0.4], [2.36, 0.2, 0.4]]
    half[0].push(...hull(slab, -2.4, 0, DARK, '#4a5672', 0.3, DARK))
    half[1].push(...hull(slab, 0, 2.36, DARK, '#4a5672', 0.3, DARK))
  }
  for (const p of parts()) {
    p.computeBoundingBox()
    half[p.boundingBox!.min.x + p.boundingBox!.max.x < 0 ? 0 : 1].push(p)
  }
  const side = ribs.map(([x, w]) => new THREE.Vector2(x, w))
  return { aft: join(half[0]), fore: join(half[1]), outline: [...side, ...side.map((p) => new THREE.Vector2(p.x, -p.y)).reverse()] }
}
