import * as THREE from 'three'
import type { Stage } from '../../../match/board3d/stage'
import { box, faces, join, paper, post, type Point } from './fold'

/*
 * Where battleship is played: open water off the coast late in the afternoon, a white fort on the rocks, palms,
 * painted canoes. The water is folded like everything else: flat facets that never stop moving.
 */

/** the squares sit a little right of the middle, to leave room for the numbers */
export const OX = 0.24
/** how far each player's sea lies from the middle */
export const APART = 5.9
const SHORE = -9.6

const smooth = (a: number, b: number, x: number) => {
  const k = Math.min(1, Math.max(0, (x - a) / (b - a)))
  return k * k * (3 - 2 * k)
}
/** how high the water stands at a place: the same sum as in the shader below */
export const swell = (x: number, z: number, t: number) =>
  (0.03 + 0.075 * smooth(5.4, 12, Math.max(Math.abs(x) - APART, Math.abs(z)))) * (Math.sin(x * 0.9 + t * 1.1) + Math.sin(z * 1.3 - t * 0.9 + x * 0.4) + 0.6 * Math.sin((x + z) * 2.1 + t * 1.7))

const VERT = `
uniform float uT; varying vec2 vP; varying float vH;
float swell(vec2 p){ return (.03+.075*smoothstep(5.4,12.,max(abs(p.x)-${APART.toFixed(1)},abs(p.y))))*(sin(p.x*.9+uT*1.1)+sin(p.y*1.3-uT*.9+p.x*.4)+.6*sin((p.x+p.y)*2.1+uT*1.7)); }
`
const FRAG = `
uniform float uT; uniform sampler2D uCells; varying vec2 vP; varying float vH; float vTint; vec3 vInk;
`
const PAINT = `
{
  float shallow = smoothstep(-3., ${SHORE.toFixed(1)}, vP.y + sin(vP.x*.5)*.7);
  vec3 sea = mix(vec3(.006,.13,.3), vec3(.02,.26,.42), clamp(vH*5.+.5,0.,1.));
  sea = mix(sea, vec3(.06,.46,.48), shallow*.85);
  // surf, sliding up the sand and back
  float edge = vP.y - (${SHORE.toFixed(1)} + .62 + sin(vP.x*.8)*.22 + sin(vP.x*2.3+uT*.5)*.1 + sin(uT*.8)*.2);
  sea = mix(sea, vec3(.95,.97,.93), (1.-smoothstep(.0,.2,abs(edge)))*.85);
  float half2 = vP.x < 0. ? 0. : 1.;
  vec2 q = vP - vec2(${OX} + (half2*2.-1.)*${APART.toFixed(1)},0.) + 5.;
  vec2 w = fwidth(vP);
  vTint = 0.;
  if (q.x > -w.x && q.y > -w.y && q.x < 10.+w.x && q.y < 10.+w.y) {
    sea = mix(sea, vec3(.004,.075,.21), .62);
    vec4 cell = texture2D(uCells, (clamp(floor(q),0.,9.)+vec2(.5+half2*10.,.5))/vec2(20.,10.));
    vec2 f = abs(fract(q)-.5);
    float inside = 1.-smoothstep(.43,.455,max(f.x,f.y));
    vTint = cell.a*inside; vInk = cell.rgb;
    sea = mix(sea, vInk, vTint);
    vec2 g = abs(fract(q-.5)-.5)/w;
    sea = mix(sea, vec3(.5,.78,.9), (1.-min(min(g.x,g.y)/1.25,1.))*.5);
  }
  diffuseColor.rgb = sea;
}
`

export function buildWater(stage: Stage) {
  const { keep, scene } = stage
  /** what each square is stained with: colour, and how strongly (rows run across both seas) */
  const stain = new Uint8Array(800)
  const cells = keep(new THREE.DataTexture(stain, 20, 10))
  cells.colorSpace = THREE.NoColorSpace
  const time = { value: 0 }
  // facets of slightly different shapes, tightest where you play
  const N = 124
  const at: number[] = []
  let seed = 5
  const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647
  const spread = (k: number) => {
    const u = (k / N) * 2 - 1
    return Math.sign(u) * (Math.abs(u) * 19 + Math.abs(u) ** 5 * 40)
  }
  for (let r = 0; r <= N; r++)
    for (let c = 0; c <= N; c++) {
      const edge = r === 0 || c === 0 || r === N || c === N
      const x = spread(c)
      const z = spread(r)
      const gap = edge ? 0 : 0.3 * Math.min(spread(c + 1) - x, spread(r + 1) - z)
      at.push(x + (rnd() - 0.5) * gap * 2, 0, z - 3 + (rnd() - 0.5) * gap * 2)
    }
  const index: number[] = []
  for (let r = 0; r < N; r++)
    for (let c = 0; c < N; c++) {
      const i = r * (N + 1) + c
      index.push(...((r + c) % 2 ? [i, i + N + 1, i + 1, i + 1, i + N + 1, i + N + 2] : [i, i + N + 1, i + N + 2, i, i + N + 2, i + 1]))
    }
  const geo = keep(new THREE.BufferGeometry())
  geo.setAttribute('position', new THREE.Float32BufferAttribute(at, 3))
  geo.setAttribute('normal', new THREE.Float32BufferAttribute(at.map((_, i) => (i % 3 === 1 ? 1 : 0)), 3))
  geo.setIndex(index)
  const mat = keep(new THREE.MeshStandardMaterial({ roughness: 0.55, flatShading: true, envMapIntensity: 0.55 }))
  mat.onBeforeCompile = (s) => {
    s.uniforms.uT = time
    s.uniforms.uCells = { value: cells }
    s.vertexShader = s.vertexShader
      .replace('#include <common>', `#include <common>${VERT}`)
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvP = position.xz; vH = swell(vP); transformed.y += vH;')
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', `#include <common>${FRAG}`)
      .replace('#include <color_fragment>', PAINT)
      // stained squares glow a little, so they read the same on every facet
      .replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance += vTint > 0. ? vInk*vTint*.45 : vec3(0.);')
  }
  const sea = new THREE.Mesh(geo, mat)
  sea.receiveShadow = true
  sea.frustumCulled = false
  scene.add(sea)
  return {
    /** moves the water on to a moment, in seconds */
    flow: (t: number) => void (time.value = t),
    /** `n`: the square, plus 100 in the right-hand sea */
    stain(n: number, color: THREE.Color | null, strength: number) {
      const i = n % 100
      const at = Math.floor(i / 10) * 20 + (i % 10) + (n >= 100 ? 10 : 0)
      stain.set(color ? [color.r * 255, color.g * 255, color.b * 255, strength * 255] : [0, 0, 0, 0], at * 4)
      cells.needsUpdate = true
    },
  }
}

const palm = (x: number, y: number, z: number, tall: number, lean: number, turn: number) => {
  const out: THREE.BufferGeometry[] = []
  const top: Point = [x + lean, y + tall, z]
  const w = 0.13
  out.push(faces([[x - w, y, z - w], [x + w, y, z - w], top, [x + w, y, z - w], [x + w, y, z + w], top, [x + w, y, z + w], [x - w, y, z + w], top, [x - w, y, z + w], [x - w, y, z - w], top], '#8a5f3c'))
  for (let k = 0; k < 7; k++) {
    const a = turn + (k / 7) * Math.PI * 2
    const long = 1.15 + (k % 3) * 0.16
    const p = (r: number, up: number, off: number): Point => [top[0] + Math.cos(a + off) * r, top[1] + up, top[2] + Math.sin(a + off) * r]
    // a frond is a strip folded along its spine
    for (const side of [-1, 1]) out.push(faces([top, p(long * 0.55, 0.26, 0), p(long * 0.6, 0.04, side * 0.36), p(long * 0.55, 0.26, 0), p(long, -0.38, 0), p(long * 0.6, 0.04, side * 0.36)], side < 0 ? '#2f8a4c' : '#46a85c'))
  }
  return out
}

/** a fishing canoe: long, turned up at both ends, painted in bands */
export const canoe = (hull: string, band: string) => {
  const ribs: [number, number, number][] = [[-1.25, 0.02, 0.4], [-0.8, 0.17, 0.2], [0, 0.23, 0.16], [0.8, 0.17, 0.2], [1.25, 0.02, 0.44]]
  const out: THREE.BufferGeometry[] = []
  for (let k = 1; k < ribs.length; k++)
    for (const s of [-1, 1]) {
      const [a, b] = [ribs[k - 1], ribs[k]]
      const p = (r: number[], half: number, y: number): Point => [r[0], y, s * r[1] * half]
      const m = (r: number[]) => r[2] * 0.45
      out.push(faces([p(a, 0.6, -0.12), p(b, 0.6, -0.12), p(b, 0.9, m(b)), p(a, 0.6, -0.12), p(b, 0.9, m(b)), p(a, 0.9, m(a))], hull))
      out.push(faces([p(a, 0.9, m(a)), p(b, 0.9, m(b)), p(b, 1, b[2]), p(a, 0.9, m(a)), p(b, 1, b[2]), p(a, 1, a[2])], band))
      out.push(faces([p(a, 0.8, 0.04), p(b, 0.8, 0.04), [b[0], 0.04, 0], p(a, 0.8, 0.04), [b[0], 0.04, 0], [a[0], 0.04, 0]], '#7b5233'))
    }
  for (const x of [-0.5, 0.05, 0.55]) out.push(box(0.1, 0.03, 0.36, x, 0.13, 0, '#e8d3a8'))
  return out
}

export function buildCoast(stage: Stage) {
  const { scene, keep, put } = stage
  const sun = stage.addSun('#ffdcaa', 3.6, [-13, 17, 7], 0.62, 0.4)
  sun.shadow.camera.far = 50
  scene.add(new THREE.HemisphereLight('#cfeaff', '#7fae9f', 1.05))

  const card = keep(paper())
  const land: THREE.BufferGeometry[] = []
  // the beach: a strip that rises from the water to the grass, folded every few steps
  const steps = 40
  const X = (k: number) => -50 + (k / steps) * 100
  const wob = (k: number, s: number) => Math.sin(k * 1.7 + s) * 0.35 + Math.sin(k * 0.6 + s * 2) * 0.4
  const rows: [number, number, string, string][] = [[SHORE + 0.9, -0.25, '#efcf95', '#e9c588'], [SHORE - 0.7, 0.16, '#f3d9a4', '#edcf98'], [SHORE - 2.5, 0.45, '#8fb765', '#83ad5b'], [SHORE - 5, 1.3, '#6fa556', '#649a4e'], [SHORE - 9, 3.1, '#578f4d', '#4e8546'], [SHORE - 17, 3.4, '#4a7c46', '#4a7c46'], [SHORE - 40, 0, '', '']]
  for (let r = 0; r < rows.length - 1; r++)
    for (let k = 0; k < steps; k++) {
      const p = (i: number, q: number): Point => [X(i), rows[q][1] + (q > 1 ? wob(i, q) * 0.5 * Math.min(2, q - 1) : 0), rows[q][0] + (q > 0 ? wob(i, q) : wob(i, 0) * 0.4)]
      land.push(faces([p(k, r), p(k + 1, r), p(k, r + 1)], rows[r][2]), faces([p(k + 1, r), p(k + 1, r + 1), p(k, r + 1)], rows[r][3]))
    }

  /* the fort: white walls on a shelf of rock, a cannon in every gap */
  const fort: THREE.BufferGeometry[] = []
  const [fx, fz, fy] = [0.2, SHORE - 3.1, 1.15]
  const WALL = '#fbf3e2'
  const SHADE = '#e9dcc3'
  for (const [x, z, r, h, c] of [[-3.1, 1.5, 1.3, 1.1, '#6d6a72'], [-1.2, 2.0, 1.4, 0.95, '#7b7780'], [1.0, 2.0, 1.5, 1.05, '#6d6a72'], [3.1, 1.5, 1.4, 1.1, '#7b7780'], [0, 0.4, 3.9, 1.2, '#75717a']] as const) fort.push(post(r, r * 0.84, h, 7, fx + x, -0.05, fz + z, c))
  fort.push(box(6.2, 1.05, 3.1, fx, fy, fz, WALL), box(5.7, 0.06, 2.6, fx, fy + 1.05, fz, SHADE))
  for (let k = 0; k < 9; k++) fort.push(box(0.4, 0.26, 0.22, fx - 2.9 + k * 0.725, fy + 1.05, fz + 1.44, WALL))
  for (let k = 0; k < 4; k++) fort.push(box(0.5, 0.1, 0.12, fx - 2.18 + k * 1.45, fy + 1.14, fz + 1.5, '#2b2f3b', Math.PI / 2))
  for (const s of [-1, 1]) fort.push(post(0.72, 0.62, 1.5, 8, fx + s * 3.1, fy - 0.1, fz + 1.4, WALL), post(0.74, 0.74, 0.14, 8, fx + s * 3.1, fy + 1.4, fz + 1.4, SHADE))
  fort.push(box(3.3, 1.0, 1.3, fx - 0.4, fy + 1.05, fz - 0.7, WALL), box(1.1, 1.75, 1.1, fx + 1.8, fy + 1.05, fz - 0.7, WALL))
  // red roofs
  const roof = (x: number, z: number, w: number, d: number, y: number, up: number) => {
    const [a, b, c, e]: Point[] = [[x - w, y, z + d], [x + w, y, z + d], [x + w, y, z - d], [x - w, y, z - d]]
    const [l, r]: Point[] = [[x - w + Math.min(w, d), y + up, z], [x + w - Math.min(w, d), y + up, z]]
    return [faces([a, b, r, a, r, l], '#d2573a'), faces([c, e, l, c, l, r], '#b94630'), faces([b, c, r], '#c44e34'), faces([e, a, l], '#c44e34')]
  }
  fort.push(...roof(fx - 0.4, fz - 0.7, 1.8, 0.8, fy + 2.05, 0.6), ...roof(fx + 1.8, fz - 0.7, 0.68, 0.68, fy + 2.8, 0.62))
  for (let k = 0; k < 4; k++) fort.push(box(0.24, 0.4, 0.05, fx - 1.6 + k * 0.8, fy + 1.4, fz - 0.05, '#3c5a7d'))
  fort.push(box(0.26, 0.42, 0.05, fx + 1.8, fy + 2.05, fz - 0.14, '#3c5a7d'))
  land.push(...fort)

  for (const [x, z, h, l, t] of [[-8.6, -11.6, 2.5, 0.5, 0], [-7.3, -12.4, 3, 0.35, 1], [-5.6, -11.5, 2.3, -0.4, 2], [-3.9, -12.8, 2.8, 0.3, 0.5], [5.6, -11.6, 2.6, 0.4, 0.3], [8.3, -12.3, 3.1, 0.4, 1.4], [10.2, -11.7, 2.4, 0.5, 2.2], [-11.4, -12, 2.9, -0.4, 0.8], [12.9, -12.8, 3, -0.3, 0.2], [-14.5, -12.6, 2.6, 0.4, 1.7], [15.6, -11.8, 2.5, 0.4, 2.6], [17.4, -12.9, 3, -0.4, 1.1], [-17.2, -11.8, 2.8, 0.3, 0.1], [-19.5, -13, 3.1, -0.3, 2.3], [21, -12.4, 2.7, 0.4, 0.7]] as const) land.push(...palm(x, 0.35, z, h, l, t))
  // canoes pulled up on the sand
  for (const [x, z, turn, a, b] of [[-6.3, -10.2, 1.2, '#2450c5', '#ffc531'], [-5.2, -10.35, 1.42, '#d8402c', '#fff6e2'], [7.6, -10.25, 1.75, '#2f9e68', '#ff6a2b']] as const) {
    const g = join(canoe(a, b))
    land.push(tint(g.rotateY(turn).translate(x, 0.12, z)))
  }
  const shore = put(join(land), card, 0, 0, 0)
  shore.castShadow = true

  /* canoes out fishing, clear of the squares; the caller rocks them */
  return ([[-8.3, -7.5, 0.25, '#d8402c', '#ffc531'], [4.4, -7.7, 2.8, '#2450c5', '#fff6e2'], [9.6, 9.2, 0.5, '#2f9e68', '#ffc531'], [-3.2, 9.4, 2.7, '#ff6a2b', '#2450c5'], [15.4, -2.6, 1.9, '#d8402c', '#fff6e2'], [-15.6, 2.8, 1.2, '#2450c5', '#ffc531']] as const).map(([x, z, turn, a, b]) => {
    const m = put(join(canoe(a, b)), card, x, 0, z)
    m.rotation.y = turn
    return m
  })
}
/** only the attributes everything else on shore has */
const tint = (g: THREE.BufferGeometry) => {
  g.deleteAttribute('normal')
  return g
}
