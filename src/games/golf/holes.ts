import type { Hole } from './physics'

/*
 * Our own bank of holes, on a course 1 wide and 1.6 long (the tee near the bottom). Every place
 * (places.ts) has two: a simpler one (tier 1), and one built round something that place would have
 * (tier 2, or 3 for the hardest).
 *
 * No hole may fall to just hitting it as hard as you can. Measure a new or changed one with
 * scripts/golf-holes.mjs before it goes in.
 */

const box = (x0: number, y0: number, x1: number, y1: number): Hole['green'] => [
  [x0, y0],
  [x1, y0],
  [x1, y1],
  [x0, y1],
]

export const HOLES: Hole[] = [
  /* ── garden ── */
  {
    id: 'zigzag', place: 'garden', name: 'Zigzag', par: 3, tier: 1,
    green: box(0.1, 0.1, 0.9, 1.5),
    tee: [0.25, 1.36], cup: [0.74, 0.3],
    walls: [[0.1, 1.1, 0.64, 1.1], [0.9, 0.6, 0.36, 0.6]],
    sand: [[0.8, 0.98, 0.07]],
  },
  {
    id: 'windmill', place: 'garden', name: 'Windmill', par: 3, tier: 2,
    green: box(0.1, 0.1, 0.9, 1.5),
    tee: [0.5, 1.38], cup: [0.5, 0.25],
    water: [[0.1, 0.84, 0.24, 0.17], [0.66, 0.84, 0.24, 0.17]],
    walls: [[0.39, 0.38, 0.61, 0.38]],
    sand: [[0.2, 0.22, 0.07], [0.8, 0.22, 0.07]],
    spinners: [{ at: [0.5, 0.66], len: 0.38, arms: 2, period: 5, skin: 'windmill' }],
  },
  /* ── beach ── */
  {
    id: 'bridge', place: 'beach', name: 'The Bridge', par: 3, tier: 1,
    green: box(0.1, 0.1, 0.9, 1.5),
    tee: [0.5, 1.38], cup: [0.5, 0.28],
    water: [[0.1, 0.52, 0.27, 0.2], [0.63, 0.52, 0.27, 0.2]],
    bumpers: [[0.5, 1.0, 0.05]],
  },
  {
    id: 'crab', place: 'beach', name: 'Crab Bridge', par: 3, tier: 2,
    green: box(0.1, 0.1, 0.9, 1.5),
    tee: [0.3, 1.38], cup: [0.69, 0.21],
    water: [[0.1, 0.74, 0.25, 0.2], [0.65, 0.74, 0.25, 0.2]],
    walls: [[0.63, 0.42, 0.85, 0.42]],
    sand: [[0.24, 0.26, 0.09]],
    movers: [{ a: [0.24, 0.58], b: [0.76, 0.58], len: 0.05, half: 0.045, period: 3, skin: 'crab' }],
  },
  /* ── harmattan ── */
  {
    id: 'hook', place: 'harmattan', name: 'The Hook', par: 3, tier: 1,
    green: box(0.1, 0.1, 0.9, 1.5),
    tee: [0.74, 1.38], cup: [0.28, 1.3],
    walls: [[0.5, 1.5, 0.5, 0.48]],
    sand: [[0.22, 0.22, 0.1]],
    bumpers: [[0.5, 0.26, 0.05]],
  },
  {
    id: 'devil', place: 'harmattan', name: 'Dust Devil', par: 3, tier: 2,
    green: box(0.1, 0.1, 0.9, 1.5),
    tee: [0.24, 1.38], cup: [0.27, 0.27],
    walls: [[0.1, 1.03, 0.61, 1.03], [0.9, 0.5, 0.44, 0.5]],
    bumpers: [[0.28, 0.59, 0.05]],
    sand: [[0.78, 0.24, 0.09]],
    pushes: [{ area: [0.1, 0.6, 0.8, 0.44], by: [0.85, 0], gust: 3.2 }],
    movers: [{ a: [0.3, 0.8], b: [0.7, 0.8], len: 0, half: 0.055, period: 3.6, skin: 'devil' }],
  },
  /* ── night market ── */
  {
    id: 'pinball', place: 'night', name: 'Pinball', par: 3, tier: 1,
    green: box(0.1, 0.1, 0.9, 1.5),
    tee: [0.5, 1.38], cup: [0.5, 0.27],
    bumpers: [[0.3, 0.5, 0.06], [0.7, 0.5, 0.06], [0.5, 0.74, 0.07], [0.3, 1.0, 0.06], [0.7, 1.0, 0.06]],
  },
  {
    id: 'flippers', place: 'night', name: 'Flippers', par: 4, tier: 3,
    green: box(0.1, 0.1, 0.9, 1.5),
    tee: [0.5, 1.38], cup: [0.45, 0.22],
    bumpers: [[0.48, 0.97, 0.06], [0.22, 0.9, 0.05], [0.78, 0.9, 0.05], [0.5, 0.42, 0.055]],
    water: [[0.29, 0.39, 0.07]],
    spinners: [
      { at: [0.33, 0.66], len: 0.24, arms: 1, period: 2.2, skin: 'flipper' },
      { at: [0.67, 0.66], len: 0.24, arms: 1, period: -2.2, skin: 'flipper' },
    ],
  },
  /* ── station ── */
  {
    id: 'angles', place: 'station', name: 'Angles', par: 3, tier: 1,
    green: box(0.1, 0.1, 0.9, 1.5),
    tee: [0.7, 1.4], cup: [0.25, 0.27],
    walls: [[0.1, 1.02, 0.56, 0.86], [0.9, 0.66, 0.44, 0.5]],
    water: [[0.62, 0.98, 0.28, 0.16]],
    sand: [[0.28, 0.66, 0.08]],
  },
  {
    id: 'rush', place: 'station', name: 'Rush Hour', par: 3, tier: 2,
    green: box(0.1, 0.1, 0.9, 1.5),
    tee: [0.6, 1.4], cup: [0.5, 0.28],
    walls: [[0.43, 0.44, 0.63, 0.44]],
    movers: [
      { a: [0, 1.04], b: [1, 1.04], len: 0.1, half: 0.045, period: 3.5, oneWay: true, skin: 'trotro' },
      { a: [0, 1.04], b: [1, 1.04], len: 0.1, half: 0.045, period: 3.5, offset: 1.75, oneWay: true, skin: 'trotro' },
      { a: [1, 0.68], b: [0, 0.68], len: 0.1, half: 0.045, period: 3.6, oneWay: true, skin: 'trotro' },
      { a: [1, 0.68], b: [0, 0.68], len: 0.1, half: 0.045, period: 3.6, offset: 1.8, oneWay: true, skin: 'trotro' },
    ],
  },
  /* ── rainforest ── */
  {
    id: 'moat', place: 'forest', name: 'Moat', par: 3, tier: 1,
    green: box(0.1, 0.1, 0.9, 1.5),
    tee: [0.5, 1.4], cup: [0.5, 0.24],
    water: [[0.1, 0.72, 0.32, 0.2], [0.58, 0.72, 0.32, 0.2]],
    walls: [[0.4, 0.36, 0.6, 0.36]],
    movers: [{ a: [0.3, 0.54], b: [0.7, 0.54], len: 0.18, period: 2.4, skin: 'bar' }],
    sand: [[0.2, 0.22, 0.07], [0.8, 0.22, 0.07]],
  },
  {
    id: 'log', place: 'forest', name: 'Hollow Log', par: 3, tier: 3,
    green: box(0.1, 0.1, 0.9, 1.5),
    tee: [0.7, 1.38], cup: [0.72, 0.27],
    water: [[0.1, 0.72, 0.47, 0.2], [0.81, 0.72, 0.09, 0.2]],
    // the last four are the hollow log's sides, where it lies on the grass
    walls: [[0.62, 0.4, 0.82, 0.4], [0.214, 0.965, 0.214, 0.92], [0.266, 0.965, 0.266, 0.92], [0.214, 0.72, 0.214, 0.655], [0.266, 0.72, 0.266, 0.655]],
    pipes: [{ from: [0.24, 1.02], to: [0.24, 0.6], out: -Math.PI / 2, r: 0.05 }],
    spinners: [{ at: [0.69, 1.12], len: 0.3, arms: 1, period: 3.4, half: 0.03, skin: 'log' }],
    sand: [[0.22, 0.2, 0.08]],
  },
  /* ── stadium ── */
  {
    id: 'kickoff', place: 'stadium', name: 'Kick-off', par: 2, tier: 1,
    green: box(0.15, 0.1, 0.85, 1.5),
    tee: [0.5, 1.38], cup: [0.51, 0.29],
    walls: [[0.4, 0.88, 0.6, 0.88]],
    sand: [[0.27, 0.2, 0.08], [0.73, 0.2, 0.08]],
  },
  {
    id: 'freekick', place: 'stadium', name: 'Free Kick', par: 4, tier: 3,
    green: box(0.1, 0.1, 0.9, 1.5),
    tee: [0.5, 1.38], cup: [0.5, 0.25],
    walls: [[0.34, 0.16, 0.34, 0.33], [0.66, 0.16, 0.66, 0.33]],
    sand: [[0.4, 1.15, 0.06]],
    water: [[0.22, 0.46, 0.08]],
    bumpers: [[0.37, 0.77, 0.05]],
    movers: [
      { a: [0.38, 0.99], b: [0.62, 0.99], len: 0.18, half: 0.03, period: 3, skin: 'wall' },
      { a: [0.66, 0.55], b: [0.34, 0.55], len: 0.18, half: 0.03, period: 2.8, skin: 'wall' },
      { a: [0.46, 0.36], b: [0.54, 0.36], len: 0.16, half: 0.03, period: 1.2, skin: 'keeper' },
    ],
  },
  /* ── snow day ── */
  {
    id: 'diamond', place: 'snow', name: 'Diamond', par: 3, tier: 1,
    green: [[0.5, 0.08], [0.92, 0.8], [0.5, 1.52], [0.08, 0.8]],
    tee: [0.5, 1.38], cup: [0.5, 0.26],
    bumpers: [[0.5, 0.8, 0.09]],
    water: [[0.33, 0.56, 0.065], [0.67, 0.56, 0.065]],
  },
  {
    id: 'ice', place: 'snow', name: 'Thin Ice', par: 4, tier: 3,
    green: box(0.1, 0.1, 0.9, 1.5),
    tee: [0.8, 1.38], cup: [0.3, 0.28],
    ice: [[0.1, 0.12, 0.8, 0.5]],
    pushes: [{ area: [0.1, 0.72, 0.8, 0.2], by: [0, 1.7] }],
    walls: [[0.9, 1.1, 0.48, 1.1]],
    bumpers: [[0.49, 0.34, 0.05], [0.74, 0.23, 0.05], [0.2, 1.04, 0.05]],
    movers: [{ a: [0.22, 0.56], b: [0.78, 0.56], len: 0, half: 0.065, period: 3.4, skin: 'snowball' }],
  },
]
const BY_ID = new Map(HOLES.map((h) => [h.id, h]))
export const holeById = (id: string) => BY_ID.get(id) ?? HOLES[0]

const shuffle = <T,>(xs: T[]) => {
  const a = xs.slice()
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1))
    ;[a[i], a[j]] = [a[j], a[i]]
  }
  return a
}

/** Five holes in five places, getting harder (two easy, two middling, one hard), then one somewhere else for a playoff. */
export function pickHoles(): string[] {
  const been = new Set<string>()
  const pick = (tier: Hole['tier']) => {
    const h = shuffle(HOLES).find((x) => x.tier === tier && !been.has(x.place))!
    been.add(h.place)
    return h.id
  }
  // the hard one and the middling ones first: only some places have them
  const last = pick(3)
  const [m1, m2] = [pick(2), pick(2)]
  return [pick(1), pick(1), m1, m2, last, pick(1)]
}
