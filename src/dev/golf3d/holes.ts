import type { Hole } from '../../games/golf/physics'

/*
 * One hole for each place in the 3D trial, built round something that place would have. None of them
 * should fall to a full pull straight at the cup: something's always in the way, and there's nothing
 * square behind the cup to bank off.
 */

const box = (x0: number, y0: number, x1: number, y1: number): Hole['green'] => [
  [x0, y0],
  [x1, y0],
  [x1, y1],
  [x0, y1],
]
const { PI } = Math

export const HOLES_3D: Record<string, Hole> = {
  garden: {
    id: 'g3-garden', name: 'Windmill', par: 3, tier: 2,
    green: box(0.1, 0.1, 0.9, 1.5),
    tee: [0.5, 1.38], cup: [0.5, 0.25],
    water: [[0.1, 0.84, 0.24, 0.17], [0.66, 0.84, 0.24, 0.17]],
    walls: [[0.39, 0.38, 0.61, 0.38]],
    sand: [[0.2, 0.22, 0.07], [0.8, 0.22, 0.07]],
    spinners: [{ at: [0.5, 0.66], len: 0.38, arms: 2, period: 5, skin: 'windmill' }],
  },
  beach: {
    id: 'g3-beach', name: 'Crab Bridge', par: 3, tier: 2,
    green: box(0.1, 0.1, 0.9, 1.5),
    tee: [0.3, 1.38], cup: [0.68, 0.26],
    water: [[0.1, 0.74, 0.25, 0.2], [0.65, 0.74, 0.25, 0.2]],
    walls: [[0.58, 0.4, 0.8, 0.4]],
    sand: [[0.24, 0.26, 0.09]],
    movers: [{ a: [0.24, 0.58], b: [0.76, 0.58], len: 0.05, half: 0.045, period: 3, skin: 'crab' }],
  },
  harmattan: {
    id: 'g3-harmattan', name: 'Dust Devil', par: 3, tier: 2,
    green: box(0.1, 0.1, 0.9, 1.5),
    tee: [0.28, 1.38], cup: [0.27, 0.27],
    walls: [[0.1, 1.08, 0.5, 1.08], [0.9, 0.56, 0.5, 0.56]],
    sand: [[0.78, 0.24, 0.09]],
    pushes: [{ area: [0.1, 0.6, 0.8, 0.44], by: [0.85, 0], gust: 3.2 }],
    movers: [{ a: [0.3, 0.8], b: [0.7, 0.8], len: 0, half: 0.055, period: 3.6, skin: 'devil' }],
  },
  night: {
    id: 'g3-night', name: 'Flippers', par: 3, tier: 2,
    green: box(0.1, 0.1, 0.9, 1.5),
    tee: [0.5, 1.38], cup: [0.5, 0.25],
    bumpers: [[0.5, 1.06, 0.06], [0.22, 0.9, 0.05], [0.78, 0.9, 0.05], [0.5, 0.42, 0.055]],
    spinners: [
      { at: [0.33, 0.66], len: 0.24, arms: 1, period: 2.2, skin: 'flipper' },
      { at: [0.67, 0.66], len: 0.24, arms: 1, period: -2.2, skin: 'flipper' },
    ],
  },
  station: {
    id: 'g3-station', name: 'Rush Hour', par: 3, tier: 3,
    green: box(0.1, 0.1, 0.9, 1.5),
    tee: [0.5, 1.4], cup: [0.5, 0.25],
    walls: [[0.4, 0.38, 0.6, 0.38]],
    movers: [
      { a: [0, 1.04], b: [1, 1.04], len: 0.1, half: 0.045, period: 3.6, oneWay: true, skin: 'trotro' },
      { a: [0, 1.04], b: [1, 1.04], len: 0.1, half: 0.045, period: 3.6, offset: 1.8, oneWay: true, skin: 'trotro' },
      { a: [1, 0.68], b: [0, 0.68], len: 0.1, half: 0.045, period: 3, oneWay: true, skin: 'trotro' },
      { a: [1, 0.68], b: [0, 0.68], len: 0.1, half: 0.045, period: 3, offset: 1.5, oneWay: true, skin: 'trotro' },
    ],
  },
  forest: {
    id: 'g3-forest', name: 'Hollow Log', par: 3, tier: 3,
    green: box(0.1, 0.1, 0.9, 1.5),
    tee: [0.7, 1.38], cup: [0.72, 0.27],
    water: [[0.1, 0.72, 0.47, 0.2], [0.81, 0.72, 0.09, 0.2]],
    // the last four are the hollow log's sides, where it lies on the grass
    walls: [[0.62, 0.4, 0.82, 0.4], [0.214, 0.965, 0.214, 0.92], [0.266, 0.965, 0.266, 0.92], [0.214, 0.72, 0.214, 0.655], [0.266, 0.72, 0.266, 0.655]],
    pipes: [{ from: [0.24, 1.02], to: [0.24, 0.6], out: -PI / 2, r: 0.05 }],
    spinners: [{ at: [0.69, 1.12], len: 0.3, arms: 1, period: 3.4, half: 0.03, skin: 'log' }],
    sand: [[0.22, 0.2, 0.08]],
  },
  stadium: {
    id: 'g3-stadium', name: 'Free Kick', par: 3, tier: 3,
    green: box(0.1, 0.1, 0.9, 1.5),
    tee: [0.5, 1.38], cup: [0.5, 0.22],
    walls: [[0.33, 0.14, 0.33, 0.3], [0.67, 0.14, 0.67, 0.3]],
    movers: [
      { a: [0.36, 0.98], b: [0.64, 0.98], len: 0.22, half: 0.03, period: 3.4, skin: 'wall' },
      { a: [0.66, 0.66], b: [0.34, 0.66], len: 0.16, half: 0.03, period: 2.6, skin: 'wall' },
      { a: [0.41, 0.36], b: [0.59, 0.36], len: 0.1, half: 0.03, period: 1.7, skin: 'keeper' },
    ],
  },
  snow: {
    id: 'g3-snow', name: 'Thin Ice', par: 3, tier: 3,
    green: box(0.1, 0.1, 0.9, 1.5),
    tee: [0.72, 1.38], cup: [0.3, 0.28],
    ice: [[0.1, 0.12, 0.8, 0.5]],
    pushes: [{ area: [0.1, 0.72, 0.8, 0.2], by: [0, 1.7] }],
    walls: [[0.9, 1.1, 0.48, 1.1]],
    bumpers: [[0.4, 0.38, 0.05], [0.66, 0.24, 0.05]],
    movers: [{ a: [0.22, 0.56], b: [0.78, 0.56], len: 0, half: 0.065, period: 3.4, skin: 'snowball' }],
  },
}
