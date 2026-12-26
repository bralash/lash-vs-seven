import * as THREE from 'three'
import { trotro } from './obstacles'

/*
 * The places a 3D Mini Golf hole can be in. A theme is colours, light and what stands round the edge;
 * each has a hole of its own (holes.ts).
 */

export type PropKind = 'round' | 'pine' | 'bush' | 'stone' | 'palm' | 'umbrella' | 'boat' | 'towel' | 'baobab' | 'hut' | 'mound' | 'straw' | 'stall' | 'lamp' | 'drum' | 'jungle' | 'parked' | 'stand' | 'floodlight' | 'snowpine' | 'snowman' | 'igloo'

export interface Theme {
  id: string
  name: string
  /** what to watch out for, shown before your first shot */
  tip: string
  /** CSS behind the course */
  sky: string
  sun: { color: string; power: number; at: [number, number, number] }
  hemi: { sky: string; ground: string; power: number }
  fill: { color: string; power: number }
  fog?: { color: string; near: number; far: number }
  /** what's round the green: a base colour and two flecks, as blades of grass or grains */
  rough: { base: string; flecks: [string, string]; grains?: boolean }
  soil: string
  mown: [string, string]
  kerb: string
  wall: string
  bumper: string
  water: { shallow: string; deep: string }
  /** walls and bumpers give off their own light */
  glow?: number
  /** surf round the island */
  surf?: boolean
  /** bulbs strung round the edge */
  bulbs?: boolean
  motes?: { color: string; n: number; size: number; drift: number }
  /** [what, how big] for each of the 16 spots round the edge: six along the far end, five down the left, five down the right */
  props: [PropKind, number][]
}

export const THEMES: Theme[] = [
  {
    id: 'garden', name: 'Garden', tip: 'Slip through between the sails',
    sky: 'var(--paper)',
    sun: { color: '#fff0d0', power: 2.7, at: [-8, 15, -7] },
    hemi: { sky: '#fff6e0', ground: '#a9b98c', power: 1.45 },
    fill: { color: '#ffe9cf', power: 1.25 },
    rough: { base: '#2f8148', flecks: ['#27713d', '#3b9254'] },
    soil: '#8a5a3a', mown: ['#5cc673', '#4db865'], kerb: '#fbf1da', wall: '#ff8a3c', bumper: '#ffd23f',
    water: { shallow: '#58aee6', deep: '#2a78c4' },
    props: [['pine', 1.25], ['round', 1.05], ['pine', 0.95], ['bush', 1.2], ['round', 1.2], ['pine', 1.05], ['round', 1], ['stone', 1.2], ['bush', 1.3], ['pine', 0.9], ['bush', 1.1], ['bush', 1.3], ['round', 1.1], ['stone', 1.4], ['round', 0.9], ['stone', 1]],
  },
  {
    id: 'beach', name: 'Beach', tip: 'Over the bridge, past the crab',
    sky: 'linear-gradient(#bfeaf2, #4fc3d4 45%, #2fa9c0)',
    sun: { color: '#fff3d6', power: 3, at: [-7, 16, -5] },
    hemi: { sky: '#e8fbff', ground: '#e8d3a0', power: 1.4 },
    fill: { color: '#fff0d8', power: 1.1 },
    rough: { base: '#f0d79c', flecks: ['#dcbc77', '#fbeabf'], grains: true },
    soil: '#d9b878', mown: ['#7ed07a', '#6cc26b'], kerb: '#fffaf0', wall: '#2d5bff', bumper: '#ff5a5f',
    water: { shallow: '#22b6c9', deep: '#0b7fa6' },
    surf: true,
    props: [['palm', 1.25], ['umbrella', 1], ['palm', 1], ['towel', 1], ['boat', 1], ['palm', 1.1], ['umbrella', 1.05], ['stone', 1.1], ['palm', 1.05], ['towel', 1], ['stone', 0.8], ['boat', 0.9], ['palm', 1.1], ['towel', 1], ['umbrella', 0.95], ['stone', 0.9]],
  },
  {
    id: 'harmattan', name: 'Harmattan', tip: 'Wait for the gust to pass',
    sky: 'linear-gradient(#f3d3a2, #eebd80 60%, #e2a363)',
    sun: { color: '#ffc27a', power: 2.9, at: [-12, 9, -5] },
    hemi: { sky: '#ffe3bd', ground: '#c08a55', power: 1.35 },
    fill: { color: '#ffd3a3', power: 1.05 },
    fog: { color: '#eebd80', near: 14, far: 85 },
    rough: { base: '#c9783f', flecks: ['#b56732', '#dc9558'], grains: true },
    soil: '#9a4f2a', mown: ['#b9bb57', '#a9ac4a'], kerb: '#f0dcb6', wall: '#8d3f22', bumper: '#ffd23f',
    water: { shallow: '#4b93a0', deep: '#27606e' },
    motes: { color: '#fff0d2', n: 70, size: 0.07, drift: 0.9 },
    props: [['baobab', 1.2], ['hut', 1], ['straw', 1.1], ['drum', 1], ['hut', 0.9], ['baobab', 1], ['straw', 1.2], ['mound', 1.1], ['baobab', 0.95], ['straw', 1], ['stone', 1], ['hut', 0.95], ['straw', 1.1], ['mound', 1.25], ['baobab', 0.85], ['straw', 0.9]],
  },
  {
    id: 'night', name: 'Night market', tip: 'Mind the flippers, they throw',
    sky: 'radial-gradient(#ffffff55 1px, transparent 1.6px) 0 0 / 61px 73px, radial-gradient(#ffffff33 1px, transparent 1.6px) 23px 31px / 47px 59px, linear-gradient(#120d2b, #2b1a4d 60%, #40225a)',
    sun: { color: '#a9bcff', power: 1.5, at: [-7, 15, -6] },
    hemi: { sky: '#8f8bff', ground: '#3a2450', power: 1.15 },
    fill: { color: '#ffb98a', power: 0.75 },
    rough: { base: '#3a3150', flecks: ['#302844', '#463b60'], grains: true },
    soil: '#241b38', mown: ['#2fa07a', '#288e6c'], kerb: '#d9ccff', wall: '#ff2bd6', bumper: '#ff3fb4',
    water: { shallow: '#3b4fd8', deep: '#1a1f72' },
    glow: 0.75,
    bulbs: true,
    motes: { color: '#ffe58a', n: 26, size: 0.11, drift: 0.25 },
    props: [['lamp', 1], ['stall', 1.05], ['drum', 0.9], ['stall', 1], ['stall', 1.05], ['lamp', 1], ['stall', 0.95], ['drum', 1], ['lamp', 1], ['stall', 0.95], ['drum', 0.9], ['stall', 0.95], ['lamp', 1], ['stall', 0.95], ['drum', 1], ['lamp', 1]],
  },
  {
    id: 'station', name: 'Station', tip: 'Look both ways, then cross',
    sky: 'linear-gradient(#ffe2b0, #ffc37d)',
    sun: { color: '#fff0cf', power: 2.8, at: [-8, 15, -6] },
    hemi: { sky: '#fff3dc', ground: '#b08a68', power: 1.4 },
    fill: { color: '#ffe6c8', power: 1.15 },
    rough: { base: '#b98a62', flecks: ['#a77a54', '#c99c74'], grains: true },
    soil: '#7a5238', mown: ['#78c66a', '#69b85d'], kerb: '#f7f2e6', wall: '#2d5bff', bumper: '#ffd23f',
    water: { shallow: '#58aee6', deep: '#2a78c4' },
    props: [['stall', 1], ['umbrella', 1], ['parked', 1], ['lamp', 1], ['stall', 0.95], ['drum', 1], ['umbrella', 0.95], ['stall', 0.9], ['drum', 0.9], ['lamp', 1], ['stall', 0.95], ['drum', 1], ['umbrella', 0.9], ['stall', 0.9], ['lamp', 1], ['umbrella', 1]],
  },
  {
    id: 'forest', name: 'Rainforest', tip: 'Over the river, or through the hollow log',
    sky: 'linear-gradient(#cfeccb, #7fc08a 60%, #4f9a68)',
    sun: { color: '#f4ffd0', power: 2.4, at: [-6, 16, -6] },
    hemi: { sky: '#e4ffe0', ground: '#4d7a4a', power: 1.4 },
    fill: { color: '#e8ffd8', power: 1 },
    rough: { base: '#1f6b3a', flecks: ['#185a30', '#2b7f47'] },
    soil: '#5b3a24', mown: ['#6cc95e', '#5cbb52'], kerb: '#c9a26a', wall: '#8a5a34', bumper: '#ff8a3c',
    water: { shallow: '#4fb3a0', deep: '#1f7a72' },
    motes: { color: '#ffffd0', n: 24, size: 0.08, drift: 0.2 },
    props: [['jungle', 1.2], ['palm', 1], ['jungle', 1], ['jungle', 1.15], ['palm', 1.1], ['jungle', 1], ['bush', 1.6], ['jungle', 0.85], ['bush', 1.5], ['stone', 1.3], ['jungle', 0.8], ['palm', 0.9], ['bush', 1.5], ['jungle', 0.8], ['bush', 1.4], ['stone', 1.2]],
  },
  {
    id: 'stadium', name: 'Stadium', tip: 'Beat the wall, then the keeper',
    sky: 'linear-gradient(#9fd4ff, #dff1ff)',
    sun: { color: '#fff6e0', power: 2.7, at: [-8, 15, -6] },
    hemi: { sky: '#ffffff', ground: '#8fae8a', power: 1.4 },
    fill: { color: '#fff3e0', power: 1.15 },
    rough: { base: '#c4573d', flecks: ['#b34c34', '#d1684e'], grains: true },
    soil: '#6b6f78', mown: ['#4fbf5f', '#41ae52'], kerb: '#ffffff', wall: '#ffffff', bumper: '#ffd23f',
    water: { shallow: '#58aee6', deep: '#2a78c4' },
    props: [['floodlight', 1], ['stand', 1], ['stand', 1], ['stand', 1], ['stand', 1], ['floodlight', 1], ['stand', 0.95], ['stand', 0.95], ['stand', 0.95], ['stand', 0.95], ['floodlight', 0.9], ['stand', 0.95], ['stand', 0.95], ['stand', 0.95], ['stand', 0.95], ['floodlight', 0.9]],
  },
  {
    id: 'snow', name: 'Snow day', tip: 'Up the slope, past the snowball',
    sky: 'linear-gradient(#a9cdf0, #e6f3ff)',
    sun: { color: '#fff4e4', power: 2.3, at: [-9, 13, -6] },
    hemi: { sky: '#f2f9ff', ground: '#a9bfd6', power: 1.25 },
    fill: { color: '#e6efff', power: 0.9 },
    rough: { base: '#eef5fb', flecks: ['#dbe7f2', '#ffffff'], grains: true },
    soil: '#8fa6bd', mown: ['#7cc9a0', '#6dbb92'], kerb: '#ff6a4a', wall: '#2d5bff', bumper: '#ff5a1f',
    water: { shallow: '#58aee6', deep: '#2a78c4' },
    motes: { color: '#ffffff', n: 90, size: 0.09, drift: 0.35 },
    props: [['snowpine', 1.25], ['snowpine', 0.95], ['igloo', 1], ['snowpine', 1.1], ['snowpine', 1.2], ['snowpine', 0.9], ['snowman', 1], ['snowpine', 0.9], ['stone', 1.2], ['snowpine', 1.05], ['snowman', 0.9], ['snowpine', 0.95], ['stone', 1], ['snowman', 0.95], ['snowpine', 0.9], ['stone', 1.3]],
  },
]

const std = (color: string, o: THREE.MeshStandardMaterialParameters = {}) => new THREE.MeshStandardMaterial({ color, roughness: 0.85, flatShading: true, ...o })

/** Everything that can stand round a hole. Each stands on the ground and is about two units across at most. */
export function propMaker(rand: () => number, night: boolean) {
  const leafGeo = new THREE.IcosahedronGeometry(1, 1)
  const coneGeo = new THREE.ConeGeometry(1, 1.5, 8)
  const box = new THREE.BoxGeometry(1, 1, 1)
  const trunkGeo = new THREE.CylinderGeometry(0.1, 0.15, 0.8, 7)
  const tube = new THREE.CylinderGeometry(1, 1, 1, 12)
  const m = {
    bark: std('#7a4b2d'), palmBark: std('#a87b4f'), pine: std('#1f7a4a'), stone: std('#b9b2a6'), frond: std('#2f9d52', { side: THREE.DoubleSide }),
    baobab: std('#9b7257'), olive: std('#7f8b3a'), mud: std('#c77f4f'), thatch: std('#d9ac5e'), dark: std('#2a1a18'), earth: std('#a8542b'), straw: std('#d8b35a'),
    white: std('#fff7e8'), wood: std('#8a5a3a'), skin: std('#f1e1bf'), pole: std('#e9e4f5'),
    snow: std('#fafdff'), concrete: std('#9aa0ab'),
    lamp: new THREE.MeshBasicMaterial({ color: '#ffe3a0' }),
  }
  const leaves = ['#3fa65a', '#2f9150', '#69b84c'].map((c) => std(c))
  const bright = ['#ff5a1f', '#2d5bff', '#ffd23f', '#1f9d55', '#e8291c'].map((c) => std(c, night ? { emissive: c, emissiveIntensity: 0.3 } : {}))
  let turn = 0
  const next = () => bright[turn++ % bright.length]

  type V3 = [number, number, number]
  const part = (g: THREE.BufferGeometry, mt: THREE.Material, at: V3, s: V3 | number, rot?: V3) => {
    const o = new THREE.Mesh(g, mt)
    o.position.set(...at)
    if (typeof s === 'number') o.scale.setScalar(s)
    else o.scale.set(...s)
    if (rot) o.rotation.set(...rot)
    o.castShadow = o.receiveShadow = true
    return o
  }

  const make: Record<PropKind, () => THREE.Object3D[]> = {
    round: () => {
      const l = leaves[Math.floor(rand() * 3)]
      return [part(trunkGeo, m.bark, [0, 0.4, 0], 1), part(leafGeo, l, [0, 1.3, 0], [0.72, 0.8, 0.72]), part(leafGeo, l, [0, 1.05, 0], [0.5, 0.45, 0.62])]
    },
    pine: () => [part(trunkGeo, m.bark, [0, 0.3, 0], 1), part(coneGeo, m.pine, [0, 1.05, 0], [0.72, 0.8, 0.72]), part(coneGeo, m.pine, [0, 1.65, 0], [0.55, 0.7, 0.55]), part(coneGeo, m.pine, [0, 2.2, 0], [0.36, 0.55, 0.36])],
    bush: () => [part(leafGeo, leaves[Math.floor(rand() * 3)], [0, 0.2, 0], [0.42, 0.34, 0.42])],
    stone: () => [part(leafGeo, m.stone, [0, 0.08, 0], [0.32, 0.22, 0.26])],
    straw: () => [part(leafGeo, m.straw, [0, 0.16, 0], [0.4, 0.3, 0.36]), part(leafGeo, m.straw, [0.32, 0.1, 0.12], [0.24, 0.2, 0.24])],
    palm: () => {
      const out: THREE.Object3D[] = []
      // the trunk leans a little more the higher it goes
      for (let i = 0; i < 6; i++) out.push(part(tube, m.palmBark, [i * i * 0.022, 0.2 + i * 0.38, 0], [0.13 - i * 0.009, 0.4, 0.13 - i * 0.009], [0, 0, -0.04 * i]))
      const top: V3 = [0.62, 2.35, 0]
      for (let i = 0; i < 8; i++) {
        const g = new THREE.Group()
        g.position.set(...top)
        g.rotation.y = (i / 8) * Math.PI * 2
        g.add(part(leafGeo, m.frond, [0.4, 0.06, 0], [0.44, 0.045, 0.15], [0, 0, 0.12]), part(leafGeo, m.frond, [0.92, -0.14, 0], [0.34, 0.035, 0.11], [0, 0, -0.62]))
        out.push(g)
      }
      out.push(part(leafGeo, m.bark, [0.72, 2.22, 0.1], 0.11), part(leafGeo, m.bark, [0.54, 2.2, -0.1], 0.11))
      return out
    },
    umbrella: () => {
      const g = new THREE.ConeGeometry(0.95, 0.5, 10, 1, true).toNonIndexed()
      const c = new THREE.Color()
      const a = ['#ff5a1f', '#2d5bff', '#ffd23f'][turn++ % 3]
      const cols: number[] = []
      const n = g.attributes.position.count
      const per = n / 10
      for (let i = 0; i < n; i++) {
        c.set(Math.floor(i / per) % 2 ? '#fff7e8' : a)
        cols.push(c.r, c.g, c.b)
      }
      g.setAttribute('color', new THREE.Float32BufferAttribute(cols, 3))
      const tilt = new THREE.Group()
      tilt.rotation.z = 0.16
      tilt.add(part(tube, m.white, [0, 0.85, 0], [0.035, 1.7, 0.035]), part(g, std('#ffffff', { vertexColors: true, side: THREE.DoubleSide }), [0, 1.65, 0], 1))
      return [tilt]
    },
    boat: () => {
      const hull = new THREE.SphereGeometry(1, 14, 5, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2)
      const paint = next()
      return [
        part(hull, std((paint.color as THREE.Color).getStyle(), { side: THREE.DoubleSide }), [0, 0.42, 0], [0.4, 0.42, 1.15]),
        part(tube, m.wood, [0, 0.36, 0], [0.36, 0.03, 1.05]),
        part(new THREE.TorusGeometry(1, 0.06, 5, 20).rotateX(Math.PI / 2), m.white, [0, 0.43, 0], [0.4, 0.6, 1.15]),
        part(box, m.white, [0, 0.46, 0.35], [0.7, 0.05, 0.16]),
        part(box, m.white, [0, 0.46, -0.35], [0.7, 0.05, 0.16]),
      ]
    },
    towel: () => {
      const [a, b] = [next(), next()]
      return [-2, -1, 0, 1, 2].map((i) => part(box, i % 2 ? m.white : i ? a : b, [0, 0.03, i * 0.24], [0.68, 0.05, 0.24]))
    },
    baobab: () => {
      const out: THREE.Object3D[] = [part(new THREE.CylinderGeometry(0.27, 0.44, 1.5, 9), m.baobab, [0, 0.75, 0], 1)]
      for (let i = 0; i < 6; i++) {
        const a = (i / 6) * Math.PI * 2 + 0.3
        const [x, z] = [Math.cos(a), Math.sin(a)]
        const r = 0.5 + rand() * 0.2
        const g = new THREE.Group()
        g.rotation.y = -a
        g.add(part(tube, m.baobab, [0.36, 1.72, 0], [0.06, 0.68, 0.06], [0, 0, -0.85]))
        out.push(g, part(leafGeo, m.olive, [x * r * 1.15, 2 + rand() * 0.18, z * r * 1.15], [0.3, 0.16, 0.3]))
      }
      out.push(part(leafGeo, m.olive, [0, 2.12, 0], [0.4, 0.2, 0.4]))
      return out
    },
    hut: () => [part(new THREE.CylinderGeometry(0.62, 0.66, 0.85, 14), m.mud, [0, 0.42, 0], 1), part(coneGeo, m.thatch, [0, 1.32, 0], [0.95, 0.68, 0.95]), part(box, m.dark, [0, 0.33, 0.6], [0.3, 0.62, 0.12]), part(tube, m.white, [0, 0.62, 0], [0.655, 0.07, 0.655])],
    mound: () => [part(coneGeo, m.earth, [0, 0.6, 0], [0.34, 0.85, 0.34]), part(coneGeo, m.earth, [0.24, 0.36, 0.08], [0.24, 0.5, 0.24]), part(coneGeo, m.earth, [-0.2, 0.28, 0.14], [0.22, 0.4, 0.22])],
    drum: () => [part(new THREE.CylinderGeometry(0.32, 0.2, 0.7, 12), next(), [0, 0.35, 0], 1), part(tube, m.skin, [0, 0.72, 0], [0.33, 0.06, 0.33]), part(tube, m.wood, [0, 0.55, 0], [0.32, 0.05, 0.32])],
    stall: () => {
      const paint = next()
      const out = [part(box, paint, [0, 0.35, 0], [1.3, 0.7, 0.8]), part(box, m.lamp, [0, 0.98, -0.3], [1.16, 0.56, 0.1]), part(box, m.wood, [0, 0.74, 0.06], [1.4, 0.07, 1])]
      for (const x of [-0.62, 0.62]) out.push(part(box, m.wood, [x, 1.1, 0.36], [0.06, 0.8, 0.06]), part(box, m.wood, [x, 1.1, -0.36], [0.06, 0.8, 0.06]))
      for (let i = 0; i < 6; i++) out.push(part(box, i % 2 ? m.white : paint, [-0.625 + i * 0.25, 1.56, 0.06], [0.25, 0.06, 1.2], [0.2, 0, 0]))
      for (let i = 0; i < 4; i++) out.push(part(leafGeo, bright[(turn + i) % bright.length], [-0.45 + i * 0.3, 0.86, 0.2], 0.11))
      return out
    },
    jungle: () => {
      const l = leaves[Math.floor(rand() * 3)]
      return [part(tube, m.bark, [0, 0.95, 0], [0.13, 1.9, 0.13]), part(leafGeo, l, [0, 2.1, 0], [0.85, 0.42, 0.85]), part(leafGeo, leaves[0], [0.35, 1.7, 0.1], [0.5, 0.26, 0.5]), part(leafGeo, m.pine, [-0.3, 2.45, -0.1], [0.5, 0.28, 0.5])]
    },
    parked: () => {
      const g = trotro('#2d5bff')
      g.rotation.y = 0.15
      return [g]
    },
    stand: () => {
      const out = [0, 1, 2].map((r) => part(box, r % 2 ? m.white : m.concrete, [0, 0.2 + r * 0.24, 0.35 - r * 0.42], [1.75, 0.4 + r * 0.48, 0.42]))
      for (let r = 0; r < 3; r++)
        for (let i = 0; i < 6; i++) {
          if (rand() < 0.12) continue
          const [x, y, z] = [-0.7 + i * 0.28, 0.5 + r * 0.48, 0.35 - r * 0.42]
          out.push(part(box, bright[Math.floor(rand() * 5)], [x, y, z], [0.2, 0.24, 0.16]), part(leafGeo, m.bark, [x, y + 0.2, z], 0.09))
        }
      return out
    },
    floodlight: () => [part(tube, m.pole, [0, 1.5, 0], [0.07, 3, 0.07]), part(box, m.concrete, [0, 3.05, 0], [0.95, 0.5, 0.12]), ...[-0.3, 0, 0.3].flatMap((x) => [2.94, 3.17].map((y) => part(leafGeo, m.lamp, [x, y, 0.08], 0.09)))],
    snowpine: () => [part(trunkGeo, m.bark, [0, 0.3, 0], 1), ...[[1.05, 0.72], [1.65, 0.55], [2.2, 0.36]].flatMap(([y, r]) => [part(coneGeo, m.pine, [0, y, 0], [r, 0.7, r]), part(coneGeo, m.snow, [0, y + 0.2, 0], [r * 0.66, 0.46, r * 0.66])])],
    snowman: () => [part(leafGeo, m.snow, [0, 0.36, 0], 0.42), part(leafGeo, m.snow, [0, 0.92, 0], 0.3), part(leafGeo, m.snow, [0, 1.33, 0], 0.21), part(coneGeo, bright[0], [0, 1.33, 0.3], [0.05, 0.16, 0.05], [Math.PI / 2, 0, 0]), part(tube, m.dark, [0, 1.52, 0], [0.24, 0.04, 0.24]), part(tube, m.dark, [0, 1.66, 0], [0.15, 0.26, 0.15]), part(tube, bright[4], [0, 1.13, 0], [0.22, 0.08, 0.22]), part(leafGeo, m.dark, [-0.08, 1.38, 0.19], 0.03), part(leafGeo, m.dark, [0.08, 1.38, 0.19], 0.03)],
    igloo: () => [part(new THREE.SphereGeometry(0.85, 12, 6, 0, Math.PI * 2, 0, Math.PI / 2), m.snow, [0, 0, 0], 1), part(box, m.snow, [0, 0.25, 0.8], [0.6, 0.5, 0.4]), part(box, m.dark, [0, 0.2, 1.0], [0.34, 0.38, 0.03])],
    lamp: () => {
      const bulb = part(leafGeo, m.lamp, [0, 2.3, 0], 0.2)
      bulb.castShadow = false
      return [part(tube, m.pole, [0, 1.1, 0], [0.045, 2.2, 0.045]), part(tube, m.pole, [0, 0.05, 0], [0.2, 0.1, 0.2]), bulb]
    },
  }
  /** things with a front keep it towards the green or the camera */
  const fronted = new Set<PropKind>(['hut', 'stall', 'boat', 'towel', 'umbrella', 'snowman', 'igloo'])
  /** and these turn all the way to it */
  const sideOn = new Set<PropKind>(['stall', 'stand', 'floodlight'])
  return (kind: PropKind, x: number, z: number, s: number) => {
    const g = new THREE.Group()
    g.add(...make[kind]())
    g.position.set(x, 0, z)
    // a palm leans away from the green, so it never hangs over your shot
    g.rotation.y = kind === 'palm' ? (z < -6 ? Math.PI / 2 : x < 0 ? Math.PI : 0) + (rand() - 0.5) * 0.5 : kind === 'stand' ? (z < -6 ? 0 : x < 0 ? Math.PI / 2 : -Math.PI / 2) : sideOn.has(kind) ? (z < -6 ? 0 : x < 0 ? 0.9 : -0.9) : fronted.has(kind) ? (rand() - 0.5) * 0.9 : rand() * 6
    g.scale.setScalar(s)
    return g
  }
}
