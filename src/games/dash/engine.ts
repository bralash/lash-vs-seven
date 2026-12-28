import type { Level } from '../../match/bot'

/*
 * Flag Dash, a race to a flag. Your runner runs by itself; a tap jumps, and a second tap in the air
 * jumps again. Saws and falls send you back to the last post you passed. Stars along the way count
 * only when you both reach the flag at the very same moment.
 *
 * Both players run the same scene from the same moment, each on their own phone. A run is nothing but
 * the scene and the times of its taps, so either phone can replay either run: online, each tap is sent
 * as its time, and the other phone works the run out from them. Fixed 1/240s steps, so a replay is the
 * run exactly.
 */

export type Seat = 0 | 1

/* ── scenes ── */

export interface Plat {
  x1: number
  x2: number
  /** the top (y grows downwards) */
  y: number
  /** hangs from something and goes up this far and back down */
  bob?: number
}
export interface Saw {
  x: number
  y: number
  r: number
  /** goes up and down this far */
  bob?: number
}
/** a big ring turning on the path, spikes across its rim: go through it between them */
export interface Ring {
  x: number
  y: number
  r: number
  spikes: number
  /** turns this fast (radians a second; less than 0 the other way) */
  spin: number
}
/** sits on a platform facing you and fires balls back down it at a steady beat; the cannon itself is deadly too */
export interface Cannon {
  x: number
  /** the top of the platform it stands on */
  y: number
  /** a ball every this many seconds, the first at `phase` */
  every: number
  phase: number
  /** the balls go this far, then they're gone */
  range: number
}
export interface Scene {
  name: string
  /** paper, lines, the accent (portals, posts, flag), the saws, and the faint grain */
  theme: { bg: string; ink: string; accent: string; saw: string; grain: string }
  plats: Plat[]
  saws: Saw[]
  rings?: Ring[]
  cannons?: Cannon[]
  portals: { a: { x: number; y: number }; b: { x: number; y: number } }[]
  /** drums on the ground: run onto one and it throws you up, with a jump still to use in the air */
  pads?: { x: number; y: number }[]
  /** how hard things fall here, 1 as everywhere else */
  gravity?: number
  /** the posts: where a restart puts you (the first is the start) */
  checks: number[]
  stars: { x: number; y: number }[]
  flag: number
}

const PAPER = { bg: '#f3ead8', ink: '#121016', accent: '#ffd23f', saw: '#e8291c', grain: 'rgba(18,16,22,.08)' }

const SHORT: Scene[] = [
  {
    name: 'Paper',
    theme: PAPER,
    plats: [
      { x1: 0, x2: 520, y: 300 },
      { x1: 600, x2: 900, y: 300 },
      { x1: 960, x2: 1150, y: 240 },
      { x1: 1230, x2: 1500, y: 300 },
      { x1: 1580, x2: 1800, y: 240 },
      { x1: 2020, x2: 2300, y: 160 },
      { x1: 2380, x2: 2560, y: 260 },
      { x1: 2640, x2: 3100, y: 260 },
    ],
    saws: [
      { x: 1365, y: 284, r: 18 },
      { x: 2180, y: 144, r: 16 },
      { x: 2735, y: 244, r: 16 },
      { x: 2815, y: 244, r: 16, bob: 40 },
    ],
    portals: [{ a: { x: 1772, y: 220 }, b: { x: 2060, y: 130 } }],
    checks: [0, 960, 2020, 2640],
    rings: [{ x: 760, y: 290, r: 46, spikes: 4, spin: 1.6 }],
    cannons: [{ x: 2540, y: 260, every: 1.5, phase: 0.4, range: 420 }],
    stars: [
      { x: 760, y: 214 },
      { x: 1365, y: 200 },
      { x: 2470, y: 180 },
      { x: 2775, y: 170 },
    ],
    flag: 3000,
  },
  {
    name: 'Night',
    theme: { bg: '#1c1a24', ink: '#f3ead8', accent: '#ffd23f', saw: '#ff5a1f', grain: 'rgba(243,234,216,.07)' },
    plats: [
      { x1: 0, x2: 400, y: 300 },
      { x1: 560, x2: 760, y: 300 },
      { x1: 900, x2: 1000, y: 250 },
      { x1: 1140, x2: 1400, y: 250 },
      { x1: 1540, x2: 1640, y: 210 },
      { x1: 1780, x2: 1860, y: 160 },
      { x1: 2000, x2: 2300, y: 220 },
      { x1: 2460, x2: 2700, y: 300 },
      { x1: 2860, x2: 3000, y: 240 },
      { x1: 3100, x2: 3560, y: 240 },
    ],
    saws: [
      { x: 1270, y: 234, r: 16, bob: 70 },
      { x: 2100, y: 204, r: 16 },
      { x: 2180, y: 204, r: 16 },
      { x: 2580, y: 284, r: 18, bob: 50 },
      { x: 3250, y: 224, r: 18 },
    ],
    portals: [],
    checks: [0, 900, 2000, 3100],
    rings: [{ x: 660, y: 290, r: 44, spikes: 4, spin: -1.7 }],
    cannons: [{ x: 380, y: 300, every: 1.4, phase: 0.6, range: 300 }],
    stars: [
      { x: 480, y: 220 },
      { x: 1590, y: 140 },
      { x: 2140, y: 130 },
      { x: 2930, y: 170 },
    ],
    flag: 3460,
  },
  {
    name: 'Savanna',
    theme: { bg: '#f6d9b8', ink: '#3a1f12', accent: '#ffd23f', saw: '#c2361d', grain: 'rgba(58,31,18,.09)' },
    plats: [
      { x1: 0, x2: 450, y: 300 },
      { x1: 530, x2: 700, y: 250 },
      { x1: 780, x2: 950, y: 200 },
      { x1: 1030, x2: 1200, y: 150 },
      { x1: 1300, x2: 1700, y: 300 },
      { x1: 1800, x2: 2000, y: 240 },
      { x1: 2100, x2: 2250, y: 240 },
      { x1: 2350, x2: 2700, y: 300 },
      { x1: 2800, x2: 2950, y: 250 },
      { x1: 3050, x2: 3500, y: 250 },
    ],
    saws: [
      { x: 1450, y: 282, r: 18 },
      { x: 1600, y: 282, r: 18 },
      { x: 2205, y: 224, r: 16, bob: 60 },
      { x: 2520, y: 282, r: 18 },
      { x: 3200, y: 234, r: 16 },
    ],
    portals: [{ a: { x: 1672, y: 280 }, b: { x: 1850, y: 200 } }],
    checks: [0, 1300, 2100, 3050],
    rings: [{ x: 300, y: 290, r: 44, spikes: 3, spin: 1.8 }],
    cannons: [{ x: 3480, y: 250, every: 1.6, phase: 0.2, range: 320 }],
    stars: [
      { x: 1115, y: 80 },
      { x: 1525, y: 200 },
      { x: 2520, y: 210 },
      { x: 3000, y: 180 },
    ],
    flag: 3400,
  },
  {
    name: 'Lagoon',
    theme: { bg: '#cfe6f2', ink: '#10324a', accent: '#ffd23f', saw: '#e8291c', grain: 'rgba(16,50,74,.08)' },
    plats: [
      { x1: 0, x2: 400, y: 280 },
      { x1: 520, x2: 620, y: 280 },
      { x1: 740, x2: 840, y: 250 },
      { x1: 960, x2: 1060, y: 280 },
      { x1: 1180, x2: 1280, y: 230 },
      { x1: 1400, x2: 1700, y: 280 },
      { x1: 1820, x2: 1920, y: 240 },
      { x1: 2040, x2: 2140, y: 200 },
      { x1: 2260, x2: 2600, y: 260 },
      { x1: 2720, x2: 2820, y: 260 },
      { x1: 2940, x2: 3400, y: 260 },
    ],
    saws: [
      { x: 1550, y: 262, r: 18, bob: 60 },
      { x: 3100, y: 244, r: 16, bob: 50 },
    ],
    portals: [],
    checks: [0, 960, 2260, 2940],
    rings: [{ x: 2440, y: 250, r: 52, spikes: 4, spin: 1.5 }],
    cannons: [{ x: 3390, y: 260, every: 1.5, phase: 0.5, range: 300 }],
    stars: [
      { x: 680, y: 200 },
      { x: 1340, y: 160 },
      { x: 2200, y: 130 },
      { x: 2880, y: 190 },
    ],
    flag: 3300,
  },
  {
    name: 'Kente',
    theme: { bg: '#f4e2a1', ink: '#1b1410', accent: '#1f9d55', saw: '#c8102e', grain: 'rgba(27,20,16,.09)' },
    plats: [
      { x1: 0, x2: 380, y: 300 },
      { x1: 520, x2: 640, y: 240 },
      { x1: 780, x2: 860, y: 180 },
      { x1: 1000, x2: 1300, y: 260 },
      { x1: 1440, x2: 1520, y: 200 },
      { x1: 1660, x2: 1740, y: 150 },
      { x1: 1880, x2: 2200, y: 240 },
      { x1: 2380, x2: 2600, y: 150 },
      { x1: 2740, x2: 2900, y: 250 },
      { x1: 3040, x2: 3120, y: 190 },
      { x1: 3260, x2: 3740, y: 260 },
    ],
    saws: [
      { x: 1100, y: 244, r: 16 },
      { x: 1190, y: 244, r: 16, bob: 50 },
      { x: 2500, y: 134, r: 16 },
      { x: 3380, y: 244, r: 16 },
      { x: 3500, y: 244, r: 16, bob: 45 },
    ],
    portals: [{ a: { x: 2150, y: 220 }, b: { x: 2420, y: 120 } }],
    checks: [0, 1000, 1880, 2740, 3260],
    rings: [{ x: 2010, y: 230, r: 48, spikes: 4, spin: 2 }],
    cannons: [{ x: 3730, y: 260, every: 1.3, phase: 0.3, range: 400 }],
    stars: [
      { x: 820, y: 110 },
      { x: 1700, y: 80 },
      { x: 2500, y: 70 },
      { x: 3080, y: 120 },
    ],
    flag: 3660,
  },
]

/** what each scene has on top, put in before its last stretch (x from where that begins); `len` is how much longer it gets */
const EXTRA: (Pick<Scene, 'plats' | 'saws' | 'checks' | 'stars'> & Partial<Pick<Scene, 'rings' | 'pads' | 'portals'>> & { len: number })[] = [
  {
    len: 1400,
    plats: [{ x1: 0, x2: 260, y: 250 }, { x1: 390, x2: 640, y: 130 }, { x1: 730, x2: 960, y: 250 }, { x1: 1050, x2: 1300, y: 210 }],
    pads: [{ x: 215, y: 250 }],
    saws: [{ x: 850, y: 234, r: 16 }, { x: 1180, y: 194, r: 16, bob: 60 }],
    checks: [0, 730],
    stars: [{ x: 330, y: 50 }, { x: 1005, y: 130 }],
  },
  {
    len: 1420,
    plats: [{ x1: 0, x2: 220, y: 220 }, { x1: 320, x2: 420, y: 180 }, { x1: 520, x2: 620, y: 150 }, { x1: 740, x2: 980, y: 110 }, { x1: 1070, x2: 1320, y: 250 }],
    pads: [{ x: 585, y: 150 }],
    saws: [{ x: 880, y: 94, r: 16 }],
    rings: [{ x: 1200, y: 240, r: 46, spikes: 3, spin: 1.7 }],
    checks: [0, 740],
    stars: [{ x: 680, y: -10 }, { x: 1025, y: 60 }],
  },
  {
    len: 1460,
    plats: [{ x1: 0, x2: 240, y: 250 }, { x1: 340, x2: 580, y: 300 }, { x1: 720, x2: 920, y: 190 }, { x1: 1140, x2: 1360, y: 180 }],
    pads: [{ x: 545, y: 300 }],
    saws: [{ x: 440, y: 284, r: 16 }, { x: 1270, y: 164, r: 16 }],
    portals: [{ a: { x: 895, y: 170 }, b: { x: 1165, y: 130 } }],
    checks: [0, 720],
    stars: [{ x: 650, y: 100 }, { x: 820, y: 90 }],
  },
  {
    len: 1450,
    plats: [{ x1: 0, x2: 140, y: 260 }, { x1: 270, x2: 420, y: 160 }, { x1: 520, x2: 620, y: 220 }, { x1: 720, x2: 860, y: 260 }, { x1: 1000, x2: 1130, y: 170 }, { x1: 1230, x2: 1350, y: 250 }],
    pads: [{ x: 95, y: 260 }, { x: 825, y: 260 }],
    saws: [],
    checks: [0, 720],
    stars: [{ x: 190, y: 60 }, { x: 930, y: 60 }],
  },
  {
    len: 1540,
    plats: [{ x1: 0, x2: 230, y: 250 }, { x1: 380, x2: 520, y: 140 }, { x1: 620, x2: 710, y: 200 }, { x1: 810, x2: 1110, y: 260 }, { x1: 1250, x2: 1440, y: 170 }],
    pads: [{ x: 195, y: 250 }, { x: 1070, y: 260 }],
    saws: [{ x: 1350, y: 154, r: 16 }],
    rings: [{ x: 930, y: 250, r: 46, spikes: 4, spin: -1.8 }],
    checks: [0, 810],
    stars: [{ x: 290, y: 50 }, { x: 1170, y: 50 }],
  },
]

/** the scenes that came later, written out whole */
const MORE: Scene[] = [
  {
    // long dunes, high drums, a doorway
    name: 'Desert',
    theme: { bg: '#f3dcae', ink: '#4a2a12', accent: '#1f8f9c', saw: '#d0301c', grain: 'rgba(74,42,18,.09)' },
    plats: [
      { x1: 0, x2: 480, y: 300 },
      { x1: 600, x2: 820, y: 260 },
      { x1: 920, x2: 1110, y: 200 },
      { x1: 1240, x2: 1560, y: 290 },
      { x1: 1720, x2: 1900, y: 130 },
      { x1: 2000, x2: 2240, y: 250 },
      { x1: 2380, x2: 2640, y: 160 },
      { x1: 2760, x2: 2940, y: 230 },
      { x1: 3060, x2: 3360, y: 290 },
      { x1: 3520, x2: 3680, y: 150 },
      { x1: 3800, x2: 4040, y: 250 },
      { x1: 4160, x2: 4700, y: 280 },
    ],
    saws: [
      { x: 710, y: 244, r: 16 },
      { x: 1400, y: 274, r: 16, bob: 50 },
      { x: 2130, y: 234, r: 16 },
      { x: 2530, y: 144, r: 16 },
      { x: 3215, y: 274, r: 16 },
      { x: 4360, y: 264, r: 16, bob: 45 },
    ],
    rings: [{ x: 320, y: 290, r: 46, spikes: 3, spin: 1.6 }, { x: 3920, y: 240, r: 46, spikes: 4, spin: -1.6 }],
    cannons: [{ x: 1098, y: 200, every: 1.5, phase: 0.3, range: 170 }, { x: 4690, y: 280, every: 1.4, phase: 0.5, range: 300 }],
    pads: [{ x: 1525, y: 290 }, { x: 3325, y: 290 }],
    portals: [{ a: { x: 2212, y: 230 }, b: { x: 2420, y: 125 } }],
    checks: [0, 920, 2000, 3060, 4160],
    stars: [{ x: 540, y: 200 }, { x: 1175, y: 130 }, { x: 1640, y: 60 }, { x: 2530, y: 70 }, { x: 3440, y: 70 }, { x: 4100, y: 180 }],
    flag: 4600,
  },
  {
    // roof to roof down a road full of traffic: short, close, quick
    name: 'Trotro',
    theme: { bg: '#d9e6ea', ink: '#22303a', accent: '#ffd23f', saw: '#e8291c', grain: 'rgba(34,48,58,.08)' },
    plats: [
      { x1: 0, x2: 420, y: 280 },
      { x1: 500, x2: 680, y: 250 },
      { x1: 760, x2: 940, y: 250 },
      { x1: 1020, x2: 1260, y: 190 },
      { x1: 1360, x2: 1520, y: 260 },
      { x1: 1600, x2: 1760, y: 240 },
      { x1: 1840, x2: 2000, y: 260 },
      { x1: 2120, x2: 2400, y: 200 },
      { x1: 2500, x2: 2640, y: 260 },
      { x1: 2720, x2: 2860, y: 230 },
      { x1: 2940, x2: 3080, y: 200 },
      { x1: 3200, x2: 3480, y: 270 },
      { x1: 3580, x2: 3740, y: 240 },
      { x1: 3820, x2: 3980, y: 250 },
      { x1: 4080, x2: 4300, y: 180 },
      { x1: 4400, x2: 5000, y: 270 },
    ],
    saws: [
      { x: 855, y: 234, r: 16 },
      { x: 1150, y: 174, r: 16, bob: 60 },
      { x: 1685, y: 224, r: 15 },
      { x: 2795, y: 214, r: 15, bob: 50 },
      { x: 3665, y: 224, r: 15 },
      { x: 4200, y: 164, r: 16 },
      { x: 4560, y: 254, r: 16 },
      { x: 4645, y: 254, r: 16, bob: 40 },
    ],
    rings: [{ x: 2265, y: 190, r: 46, spikes: 4, spin: 1.7 }],
    cannons: [{ x: 3468, y: 270, every: 1.6, phase: 0.5, range: 190 }, { x: 4990, y: 270, every: 1.5, phase: 0.2, range: 300 }],
    pads: [{ x: 1965, y: 260 }],
    portals: [],
    checks: [0, 1020, 2120, 3200, 4400],
    stars: [{ x: 590, y: 170 }, { x: 1310, y: 130 }, { x: 2060, y: 50 }, { x: 2900, y: 130 }, { x: 3780, y: 160 }, { x: 4350, y: 120 }],
    flag: 4860,
  },
  {
    // up into the treetops and down again
    name: 'Forest',
    theme: { bg: '#d5e8cf', ink: '#17301f', accent: '#ffd23f', saw: '#e8291c', grain: 'rgba(23,48,31,.09)' },
    plats: [
      { x1: 0, x2: 360, y: 260 },
      { x1: 460, x2: 560, y: 220 },
      { x1: 660, x2: 760, y: 170 },
      { x1: 860, x2: 1140, y: 110 },
      { x1: 1215, x2: 1490, y: 280 },
      { x1: 1620, x2: 1790, y: 130 },
      { x1: 1880, x2: 1980, y: 170 },
      { x1: 2080, x2: 2180, y: 230 },
      { x1: 2280, x2: 2600, y: 290 },
      { x1: 2700, x2: 2820, y: 250 },
      { x1: 2960, x2: 3180, y: 100 },
      { x1: 3290, x2: 3400, y: 190 },
      { x1: 3500, x2: 3770, y: 280 },
      { x1: 3870, x2: 3970, y: 230 },
      { x1: 4070, x2: 4170, y: 180 },
      { x1: 4270, x2: 4840, y: 240 },
    ],
    saws: [
      { x: 1010, y: 94, r: 16 },
      { x: 1335, y: 264, r: 15 },
      { x: 3080, y: 84, r: 16, bob: 50 },
      { x: 4450, y: 224, r: 16 },
      { x: 4540, y: 224, r: 16, bob: 40 },
    ],
    rings: [{ x: 2450, y: 280, r: 50, spikes: 4, spin: 1.5 }, { x: 3650, y: 270, r: 46, spikes: 3, spin: -1.8 }],
    cannons: [],
    pads: [{ x: 1462, y: 280 }, { x: 2790, y: 250 }],
    portals: [],
    checks: [0, 860, 2280, 3500, 4270],
    stars: [{ x: 610, y: 110 }, { x: 1200, y: 60 }, { x: 1570, y: 30 }, { x: 2915, y: 45 }, { x: 3820, y: 170 }, { x: 4220, y: 110 }],
    flag: 4720,
  },
  {
    // boxes hung from cranes, going up and down: wait for none of them
    name: 'Harbour',
    theme: { bg: '#c7dcea', ink: '#172b3d', accent: '#ffd23f', saw: '#e8291c', grain: 'rgba(23,43,61,.08)' },
    plats: [
      { x1: 0, x2: 440, y: 300 },
      { x1: 560, x2: 720, y: 300, bob: 90 },
      { x1: 830, x2: 1070, y: 230 },
      { x1: 1180, x2: 1330, y: 290, bob: 110 },
      { x1: 1440, x2: 1610, y: 210 },
      { x1: 1720, x2: 2050, y: 290 },
      { x1: 2160, x2: 2310, y: 290, bob: 90 },
      { x1: 2420, x2: 2570, y: 240, bob: 90 },
      { x1: 2680, x2: 2940, y: 180 },
      { x1: 3060, x2: 3380, y: 290 },
      { x1: 3490, x2: 3640, y: 290, bob: 110 },
      { x1: 3750, x2: 3910, y: 190 },
      { x1: 4020, x2: 4160, y: 270, bob: 90 },
      { x1: 4270, x2: 4850, y: 280 },
    ],
    saws: [
      { x: 960, y: 214, r: 16 },
      { x: 1530, y: 194, r: 15 },
      { x: 1890, y: 274, r: 16, bob: 60 },
      { x: 2820, y: 164, r: 16 },
      { x: 3220, y: 274, r: 16 },
      { x: 4460, y: 264, r: 16 },
    ],
    rings: [{ x: 290, y: 290, r: 44, spikes: 3, spin: 1.6 }],
    cannons: [{ x: 4840, y: 280, every: 1.4, phase: 0.3, range: 300 }],
    portals: [],
    checks: [0, 830, 1720, 2680, 3060, 4270],
    stars: [{ x: 640, y: 150 }, { x: 1255, y: 130 }, { x: 2235, y: 150 }, { x: 2495, y: 80 }, { x: 3565, y: 130 }, { x: 4090, y: 130 }],
    flag: 4720,
  },
  {
    // everything falls slowly: long jumps, wide gaps
    name: 'Moon',
    gravity: 0.6,
    theme: { bg: '#23213a', ink: '#e9e6f7', accent: '#ffd23f', saw: '#ff5a3c', grain: 'rgba(233,230,247,.07)' },
    plats: [
      { x1: 0, x2: 420, y: 300 },
      { x1: 640, x2: 860, y: 270 },
      { x1: 1080, x2: 1260, y: 200 },
      { x1: 1480, x2: 1620, y: 130 },
      { x1: 1860, x2: 2160, y: 280 },
      { x1: 2380, x2: 2500, y: 220 },
      { x1: 2760, x2: 2900, y: 170 },
      { x1: 3120, x2: 3360, y: 110 },
      { x1: 3600, x2: 3880, y: 290 },
      { x1: 4100, x2: 4220, y: 230 },
      { x1: 4440, x2: 5060, y: 270 },
    ],
    saws: [
      { x: 1180, y: 184, r: 16 },
      { x: 2020, y: 264, r: 18, bob: 70 },
      { x: 3250, y: 94, r: 18 },
      { x: 3760, y: 274, r: 16 },
      { x: 4660, y: 254, r: 18, bob: 60 },
    ],
    rings: [{ x: 760, y: 260, r: 50, spikes: 3, spin: 1.3 }, { x: 2630, y: 130, r: 62, spikes: 3, spin: 1.1 }],
    cannons: [{ x: 5050, y: 270, every: 1.6, phase: 0.4, range: 300 }],
    portals: [],
    checks: [0, 1080, 1860, 3120, 3600, 4440],
    stars: [{ x: 530, y: 160 }, { x: 1370, y: 60 }, { x: 1740, y: 60 }, { x: 2630, y: 130 }, { x: 3480, y: 60 }, { x: 4330, y: 110 }],
    flag: 4920,
  },
]

export const SCENES: Scene[] = SHORT.map((s, i): Scene => {
  const e = EXTRA[i]
  const from = s.plats[s.plats.length - 1].x1
  /** the last stretch moves along, the new part goes where it was */
  const put = <T extends { x: number }>(old: T[] = [], more: T[] = []) => [...old.filter((o) => o.x < from), ...more.map((o) => ({ ...o, x: o.x + from })), ...old.filter((o) => o.x >= from).map((o) => ({ ...o, x: o.x + e.len }))]
  return {
    ...s,
    plats: [...s.plats.slice(0, -1), ...e.plats.map((p) => ({ ...p, x1: p.x1 + from, x2: p.x2 + from })), { ...s.plats[s.plats.length - 1], x1: from + e.len, x2: s.plats[s.plats.length - 1].x2 + e.len }],
    saws: put(s.saws, e.saws),
    rings: put(s.rings, e.rings),
    cannons: put(s.cannons),
    pads: put([], e.pads),
    portals: [...s.portals, ...(e.portals ?? []).map((q) => ({ a: { x: q.a.x + from, y: q.a.y }, b: { x: q.b.x + from, y: q.b.y } }))],
    checks: [...s.checks.filter((c) => c < from), ...e.checks.map((c) => c + from), from + e.len],
    stars: put(s.stars, e.stars),
    flag: s.flag + e.len,
  }
}).concat(MORE)

/* ── the runner ── */

/** the runner's radius, its speed, its jump (and the second one in the air), gravity */
export const PR = 10
export const RUN = 260
const JUMP = 520
const JUMP2 = 0.85
const G = 1500
/** after a saw or a fall, this long before you're back at the post (ms) */
export const RESPAWN_MS = 650
const PORTAL_R = 20
/** a drum: half its width, and how hard it throws you */
export const PAD = 15
const BOUNCE = 760
const STAR_R = 14
/** fixed steps */
const STEP = 1 / 240
/** the race is called this long after the start (ms), whoever's furthest */
export const MAX_MS = 60000
/** the lowest platform, plus a bit: below this you've fallen */
const deadY = (s: Scene) => Math.max(...s.plats.map((p) => p.y)) + 50

/** where a platform's top is at time t */
export const platAt = (p: Plat, t: number) => p.y - (p.bob ? (Math.sin(t * 1.7 + p.x1) * 0.5 + 0.5) * p.bob : 0)
export const sawAt = (s: Saw, t: number) => ({ x: s.x, y: s.y - (s.bob ? (Math.sin(t * 3) * 0.5 + 0.5) * s.bob : 0), r: s.r })

/** a ring's spikes: each reaches this far either side of the rim */
export const SPIKE = 12
/** a ring's spikes at time t, as the angle of each */
export const spikesAt = (g: Ring, t: number) => Array.from({ length: g.spikes }, (_, k) => t * g.spin + (k * Math.PI * 2) / g.spikes)
/** a cannon's size (half the width of its body) and its balls' */
export const CANNON = 11
export const BALL_R = 5
const BALL_SPEED = 230
/** where a cannon's balls are at time t */
export function ballsAt(c: Cannon, t: number) {
  const out: { x: number; y: number }[] = []
  for (let k = Math.max(0, Math.floor((t - c.phase - c.range / BALL_SPEED) / c.every)); ; k++) {
    const age = t - (c.phase + k * c.every)
    if (age < 0) break
    if (age * BALL_SPEED <= c.range) out.push({ x: c.x - CANNON - age * BALL_SPEED, y: c.y - PR })
  }
  return out
}

/** a point's distance from a line segment */
function segDist(px: number, py: number, ax: number, ay: number, bx: number, by: number) {
  const dx = bx - ax
  const dy = by - ay
  const u = Math.max(0, Math.min(1, ((px - ax) * dx + (py - ay) * dy) / (dx * dx + dy * dy)))
  return Math.hypot(px - ax - u * dx, py - ay - u * dy)
}

/** does a runner at (x, y) touch anything deadly at time t */
function hurt(s: Scene, x: number, y: number, t: number) {
  for (const sw of s.saws) {
    if (Math.abs(x - sw.x) > 60) continue
    const q = sawAt(sw, t)
    if (Math.hypot(x - q.x, y - q.y) < q.r + PR - 3) return true
  }
  for (const g of s.rings ?? []) {
    if (Math.abs(x - g.x) > 100) continue
    if (Math.abs(Math.hypot(x - g.x, y - g.y) - g.r) > SPIKE + PR) continue
    for (const a of spikesAt(g, t)) {
      const c = Math.cos(a)
      const n = Math.sin(a)
      if (segDist(x, y, g.x + c * (g.r - SPIKE), g.y + n * (g.r - SPIKE), g.x + c * (g.r + SPIKE), g.y + n * (g.r + SPIKE)) < PR + 1) return true
    }
  }
  for (const c of s.cannons ?? []) {
    if (x > c.x + 40 || x < c.x - c.range - 60) continue
    if (Math.abs(x - c.x) < CANNON + PR - 3 && y > c.y - CANNON * 2 - PR + 3) return true
    for (const b of ballsAt(c, t)) if (Math.hypot(x - b.x, y - b.y) < BALL_R + PR - 2) return true
  }
  return false
}

export interface Run {
  x: number
  y: number
  vy: number
  ground: boolean
  jumps: number
  /** the last post passed */
  check: number
  /** ms until back at the post, while down */
  down: number
  /** where it went down (for the puff) */
  downAt: { x: number; y: number } | null
  /** reached the flag, ms into the run */
  finish: number | null
  restarts: number
  /** stars taken (bits) */
  stars: number
  /** thrown up by a drum so many times */
  bounces: number
  /** a few recent spots in the air, oldest first (the dotted trail) */
  trail: { x: number; y: number }[]
}

export const fresh = (s: Scene): Run => ({ x: s.checks[0] + 40, y: s.plats[0].y - PR, vy: 0, ground: true, jumps: 0, check: 0, down: 0, downAt: null, finish: null, restarts: 0, stars: 0, bounces: 0, trail: [] })
export const starCount = (r: Run) => {
  let n = 0
  for (let b = r.stars; b; b >>= 1) n += b & 1
  return n
}

/** a jump, if there's one left (the second in the air is a little lower) */
export function jump(r: Run) {
  if (r.down || r.finish !== null) return false
  if (r.ground) (r.vy = -JUMP), (r.ground = false), (r.jumps = 1)
  else if (r.jumps < 2) (r.vy = -JUMP * JUMP2), (r.jumps = 2)
  else return false
  return true
}

/** One step of `dt` seconds, at time t (seconds into the run). */
export function step(s: Scene, r: Run, dt: number, t: number): 'down' | 'flag' | null {
  if (r.finish !== null) return null
  if (r.down > 0) {
    r.down -= dt * 1000
    if (r.down <= 0) {
      const c = s.checks[r.check]
      const p = s.plats.find((q) => q.x1 <= c + 40 && q.x2 >= c + 40)!
      Object.assign(r, { x: c + 40, y: p.y - PR, vy: 0, ground: true, jumps: 0, down: 0, downAt: null, trail: [] })
    }
    return null
  }
  const prevY = r.y
  const stood = r.ground
  r.x += RUN * dt
  r.vy += G * (s.gravity ?? 1) * dt
  r.y += r.vy * dt
  r.ground = false
  for (const p of s.plats) {
    if (r.x < p.x1 - PR * 0.5 || r.x > p.x2 + PR * 0.5 || r.vy < 0) continue
    const top = platAt(p, t)
    const was = platAt(p, t - dt)
    // landing on it, or standing on it as it goes down
    if ((prevY + PR <= was + 0.5 && r.y + PR >= top) || (stood && Math.abs(prevY + PR - was) < 1)) {
      r.y = top - PR
      r.vy = 0
      r.ground = true
      r.jumps = 0
    }
  }
  if (r.ground)
    for (const q of s.pads ?? [])
      if (Math.abs(r.x - q.x) < PAD && Math.abs(r.y + PR - q.y) < 2) {
        r.vy = -BOUNCE
        r.ground = false
        r.jumps = 1
        r.bounces++
      }
  for (const q of s.portals)
    if (Math.hypot(r.x - q.a.x, r.y - q.a.y) < PORTAL_R + PR - 4) {
      r.x = q.b.x
      r.y = q.b.y
      r.vy = Math.min(r.vy, 0)
      r.trail = []
    }
  for (let k = s.checks.length - 1; k > r.check; k--) if (r.x >= s.checks[k] + 40) r.check = k
  s.stars.forEach((st, i) => {
    if (!(r.stars & (1 << i)) && Math.hypot(r.x - st.x, r.y - st.y) < STAR_R + PR) r.stars |= 1 << i
  })
  if (hurt(s, r.x, r.y, t) || r.y > deadY(s)) {
    r.down = RESPAWN_MS
    r.downAt = { x: r.x, y: Math.min(r.y, deadY(s) - 30) }
    r.restarts++
    return 'down'
  }
  if (!r.ground) {
    r.trail.push({ x: r.x, y: r.y })
    if (r.trail.length > 14) r.trail.shift()
  } else r.trail = []
  if (r.x >= s.flag) {
    r.finish = Math.round(t * 1000)
    return 'flag'
  }
  return null
}

/**
 * A run up to `until` ms: the scene and the tap times are all it takes. A tap counts at the first step
 * at or after it. `events` gets each restart, star and the flag as they happen (for sounds).
 */
export function simulate(scene: number, taps: number[], until: number): Run {
  const s = SCENES[scene]
  const r = fresh(s)
  const end = Math.min(until, MAX_MS)
  let k = 0
  for (let i = 1; i * STEP * 1000 <= end; i++) {
    const t = i * STEP
    while (k < taps.length && taps[k] <= t * 1000) jump(r), k++
    if (step(s, r, STEP, t) === 'flag') break
  }
  return r
}

/** how far along a run is, 0…1 (for the bar) */
export const progress = (scene: number, r: Run) => (r.finish !== null ? 1 : Math.max(0, Math.min(1, (r.down ? (r.downAt?.x ?? r.x) : r.x) / SCENES[scene].flag)))

/**
 * Who's won the race, once it's sure (null while it isn't): the first to the flag; both there at the
 * same moment, the one with more stars; still level, a dead heat (-1). Each run is as far as this
 * phone can trust it (`t0`, `t1`: ms of it known).
 */
export function decide(a: Run, b: Run, t0: number, t1: number): Seat | -1 | null {
  if (a.finish !== null && b.finish !== null) {
    if (a.finish !== b.finish) return a.finish < b.finish ? 0 : 1
    const sa = starCount(a)
    const sb = starCount(b)
    return sa === sb ? -1 : sa > sb ? 0 : 1
  }
  // one's there, and the other's known past that moment without being there
  if (a.finish !== null && t1 > a.finish) return 0
  if (b.finish !== null && t0 > b.finish) return 1
  // out of time: whoever's furthest
  if (t0 >= MAX_MS && t1 >= MAX_MS) {
    const pa = a.x
    const pb = b.x
    return pa === pb ? -1 : pa > pb ? 0 : 1
  }
  return null
}

/* ── the match ── */

export interface DashLive {
  /** the race in play, from 1 */
  g: number
  /** which scene the first race was (the rest follow in order) */
  first: number
  /** server time the race starts (0 = not yet set) */
  start: number
  wins: [number, number]
  /** taps per race and seat: runs/g3/s1/k12 = ms into the run (written by each phone as it taps) */
  runs?: Record<string, Partial<Record<'s0' | 's1', Record<string, number>>>>
  /** the race just run */
  /** (times: ms to the flag, -1 for none: the database drops nulls) */
  last?: { g: number; scene: number; times: [number, number]; stars: [number, number]; winner: Seat | -1 } | null
  /** across the match, per seat: a race with no restarts, a race with every star (for feats) */
  clean?: [boolean, boolean]
  allStars?: [boolean, boolean]
  result?: { winner: Seat } | null
}

export const sceneOf = (l: DashLive, g = l.g) => (l.first + g - 1) % SCENES.length

/** between a race's end and the next start */
export const BREAK_MS = 3400
/** before the very first race */
export const FIRST_MS = 3000

export function freshLive(): DashLive {
  return { g: 1, first: Math.floor(Math.random() * SCENES.length), start: 0, wins: [0, 0], runs: {}, last: null, clean: [false, false], allStars: [false, false], result: null }
}

/** a seat's taps for a race, from the state */
export function tapsOf(l: DashLive, g: number, seat: Seat): number[] {
  const m = l.runs?.[`g${g}`]?.[seat ? 's1' : 's0']
  return m ? Object.values(m).sort((x, y) => x - y) : []
}

/** a race settled: the score, the next race (or the match) */
export function settle(l: DashLive, g: number, winner: Seat | -1, runs: [Run, Run], need: number, now: number): DashLive | undefined {
  if (l.result || l.g !== g) return undefined
  const wins: [number, number] = [...l.wins]
  if (winner !== -1) wins[winner]++
  const scene = sceneOf(l, g)
  const all = SCENES[scene].stars.length
  const clean = (l.clean ?? [false, false]).map((v, i) => v || (runs[i].finish !== null && runs[i].restarts === 0)) as [boolean, boolean]
  const allStars = (l.allStars ?? [false, false]).map((v, i) => v || (runs[i].finish !== null && starCount(runs[i]) === all)) as [boolean, boolean]
  const done = winner !== -1 && wins[winner] >= need
  return {
    g: g + 1,
    first: l.first,
    start: done ? 0 : now + BREAK_MS,
    wins,
    runs: {},
    last: { g, scene, times: [runs[0].finish ?? -1, runs[1].finish ?? -1], stars: [starCount(runs[0]), starCount(runs[1])], winner },
    clean,
    allStars,
    result: done ? { winner: winner as Seat } : null,
  }
}

/* ── Ops ── */

/**
 * A route from where a runner is: the spots to jump at, found by trying the options every 0.025s (run
 * on first, then jump) and backing up from any that end in a saw or a fall. Null if there's none.
 * `ahead`: far enough once it's standing safely this much further on.
 */
export function route(scene: number, r0: Run, t0: number, ahead = Infinity): number[] | null {
  const s = SCENES[scene]
  const TICK = 6
  const jumps: number[] = []
  let budget = 60000
  /** moments already known to end badly, whichever way they came about */
  const dead = new Set<number>()
  const far = r0.x + ahead
  const go = (r: Run, t: number): boolean => {
    if (--budget < 0) return false
    const here = (((Math.round((t - t0) * 40) * 8192 + Math.round(r.x)) * 2048 + Math.round(r.y * 2) + 600) * 512 + Math.round(r.vy / 6) + 200) * 3 + r.jumps
    if (dead.has(here)) return false
    for (const leap of [false, true]) {
      const c: Run = { ...r, trail: [] }
      if (leap && !jump(c)) continue
      let tt = t
      let res: ReturnType<typeof step> = null
      for (let k = 0; k < TICK && !res; k++) res = step(s, c, STEP, (tt += STEP))
      if (res === 'down') continue
      if (leap) jumps.push(r.x)
      if (res === 'flag' || (c.ground && c.x > far) || go(c, tt)) return true
      if (leap) jumps.pop()
    }
    dead.add(here)
    return false
  }
  return go({ ...r0, trail: [] }, t0) ? jumps : null
}

/** per jump: the chance she mistimes it (a real mistake, up to MISTIME either way) */
const MISS: Record<Level, number> = { easy: 0.2, medium: 0.09, hard: 0.035 }
const MISTIME = 30
/** how far she looks ahead: a few platforms (planning the whole race over and over would hold up a phone) */
const AHEAD = 700
/** how early (at most) she goes for a jump, inside the window that works */
const EARLY = 26

/**
 * Ops' taps for a whole race, worked out when it starts. She plans a route (each jump at the last spot
 * that works), then goes a little early for each one if that still works, as a person would; now and
 * then she mistimes one outright. After every jump, and every restart, she looks again.
 */
export function opsTaps(scene: number, level: Level, rand: () => number = Math.random): number[] {
  const plan = opsPlan(scene, level, rand)
  for (;;) {
    const n = plan.next()
    if (n.done) return n.value
  }
}

/** the same a piece at a time: it stops after each bit of thinking, so the page can go on moving */
export function* opsPlan(scene: number, level: Level, rand: () => number = Math.random): Generator<void, number[]> {
  const s = SCENES[scene]
  const r = fresh(s)
  const taps: number[] = []
  let plan: number[] | null = null
  /** the next jump: where she means to go, whether she'll check it, and the last spot that works */
  let next: { at: number; latest: number; slip: boolean } | null = null
  for (let i = 1; i * STEP * 1000 <= MAX_MS; i++) {
    const t = i * STEP
    if (!r.down) {
      if (!plan) {
        plan = route(scene, r, t, AHEAD) ?? []
        yield
      }
      if (!next && plan.length) {
        const slip = rand() < MISS[level]
        next = { at: slip ? plan[0] + (rand() * 2 - 1) * MISTIME : plan[0] - rand() * EARLY, latest: plan[0], slip }
      }
      if (next && r.x >= next.at) {
        let go = next.slip || r.x >= next.latest
        if (!go) {
          const c: Run = { ...r, trail: [] }
          go = jump(c) && route(scene, c, t, AHEAD) !== null
          if (!go) next.at = next.latest
          yield
        }
        // a tap at this step: written as the ms it falls in, so a replay takes it at this same step
        if (go && jump(r)) {
          taps.push(Math.floor(t * 1000))
          next = null
          plan = null
        }
      }
    }
    const res = step(s, r, STEP, t)
    if (res === 'flag') break
    if (res === 'down') (plan = null), (next = null)
  }
  return taps
}
