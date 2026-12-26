import * as THREE from 'three'
import { BAR, CUP, FRAME_DT, R, WALL, barAt, inArea, inPoly, nearest, wallsOf, type Ev, type Hole, type Outcome, type Pt } from '../../games/golf/physics'
import { K, addObstacles, wx, wz } from './obstacles'
import { propMaker, type Theme } from './themes'

/*
 * A Mini Golf hole in 3D. Only the drawing is new: shots come from the real game's physics.ts, which
 * works them out flat, and this plays the result back. The far end of the hole is away from the
 * camera. What moves on the green is in obstacles.ts.
 */

const KERB = 0.4
const SAND_DEPTH = 0.13
const CUP_DEPTH = 0.75
const BALL = R * K

export type View = 'whole' | 'ball'
export interface Pull {
  angle: number
  power: number
}

export interface GolfScene {
  /** where the ball will go if you let go now (screen pull, in px, from where you are to where you started) */
  angleOf(dx: number, dy: number): number
  setAim(p: Pull | null): void
  setView(v: View): void
  phase(): number
  play(out: Outcome, from: Pt, phase: number, on: { event(e: Ev): void; done(): void }): void
  place(at: Pt): void
  dispose(): void
}

/* ── small helpers ── */

/** the same "random" numbers every time, so the trees stay put */
function seeded(seed: number) {
  let s = seed
  return () => {
    s = (s * 16807) % 2147483647
    return s / 2147483647
  }
}

function canvasTexture(w: number, h: number, draw: (g: CanvasRenderingContext2D) => void) {
  const c = document.createElement('canvas')
  c.width = w
  c.height = h
  draw(c.getContext('2d')!)
  const t = new THREE.CanvasTexture(c)
  t.colorSpace = THREE.SRGBColorSpace
  t.wrapS = t.wrapT = THREE.RepeatWrapping
  t.anisotropy = 8
  return t
}

/** flat shapes are drawn in (x, z) and laid down: what was depth goes into the ground */
const layFlat = <T extends THREE.BufferGeometry>(g: T) => {
  g.rotateX(Math.PI / 2)
  return g
}

const polyPath = <T extends THREE.Path>(p: T, pts: Pt[]) => {
  pts.forEach(([x, y], i) => (i ? p.lineTo(wx(x), wz(y)) : p.moveTo(wx(x), wz(y))))
  p.closePath()
  return p
}
const circlePath = (x: number, y: number, r: number) => new THREE.Path().absarc(wx(x), wz(y), r * K, 0, Math.PI * 2)

/** a bar with round ends from a to b, standing on the ground */
function barGeometry(len: number, half: number, height: number) {
  const s = new THREE.Shape()
  s.absarc(len / 2, 0, half, -Math.PI / 2, Math.PI / 2, false)
  s.absarc(-len / 2, 0, half, Math.PI / 2, (Math.PI * 3) / 2, false)
  s.closePath()
  const bevel = 0.035
  const g = new THREE.ExtrudeGeometry(s, { depth: height - bevel, bevelEnabled: true, bevelSize: bevel, bevelOffset: -bevel, bevelThickness: bevel, bevelSegments: 3, curveSegments: 10 })
  // extruded towards the viewer, then stood up so that way is up
  g.rotateX(-Math.PI / 2)
  return g
}

const WATER_FRAG = /* glsl */ `
  varying vec2 vPos;
  uniform float uTime;
  uniform vec2 uHalf;
  uniform vec4 uRing;
  uniform vec3 uShallow;
  uniform vec3 uDeep;
  float wave(vec2 p) {
    return sin(p.x * 3.1 + uTime * 1.1 + sin(p.y * 2.3 + uTime * .7) * 1.4) + sin(p.y * 4.3 - uTime * .9 + sin(p.x * 1.9 - uTime * .5) * 1.7);
  }
  void main() {
    vec2 d = uHalf - abs(vPos);
    float edge = min(d.x, d.y);
    vec3 col = mix(uShallow, uDeep, smoothstep(0., .9, edge));
    float w = wave(vPos);
    col += vec3(.10, .17, .20) * smoothstep(.9, 1.7, w);
    float glint = smoothstep(.10, .0, abs(w - .35)) * .30;
    col += glint;
    float foam = smoothstep(.12, .085, edge + sin(vPos.x * 7. + vPos.y * 6. + uTime * 1.6) * .03);
    col = mix(col, vec3(.86, .95, .98), foam * .85);
    float r = length(vPos - uRing.xy);
    float ring = smoothstep(.09, .0, abs(r - uRing.z)) + .6 * smoothstep(.07, .0, abs(r - uRing.z * .55));
    col = mix(col, vec3(.95, .99, 1.), clamp(ring, 0., 1.) * uRing.w);
    gl_FragColor = vec4(col, 1.);
    #include <colorspace_fragment>
  }
`

export function createGolfScene(canvas: HTMLCanvasElement, hole: Hole, theme: Theme): GolfScene {
  const calm = matchMedia('(prefers-reduced-motion: reduce)').matches
  const phone = matchMedia('(pointer: coarse)').matches
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: 'high-performance' })
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2))
  renderer.shadowMap.enabled = true
  renderer.shadowMap.type = THREE.PCFShadowMap
  const scene = new THREE.Scene()
  const camera = new THREE.PerspectiveCamera(38, 1, 0.1, 120)

  /* ── light: a warm sun over the left shoulder of the far end, so shadows fall down and right like the site's ── */
  scene.add(new THREE.HemisphereLight(theme.hemi.sky, theme.hemi.ground, theme.hemi.power))
  const sun = new THREE.DirectionalLight(theme.sun.color, theme.sun.power)
  sun.position.set(...theme.sun.at)
  sun.castShadow = true
  sun.shadow.mapSize.setScalar(phone ? 1536 : 2048)
  Object.assign(sun.shadow.camera, { left: -13, right: 13, top: 13, bottom: -13, near: 1, far: 42 })
  sun.shadow.bias = -0.0006
  sun.shadow.normalBias = 0.025
  sun.shadow.radius = 3
  scene.add(sun)
  // a softer light from the tee end, or every side facing you would be in the shade
  const fill = new THREE.DirectionalLight(theme.fill.color, theme.fill.power)
  fill.position.set(3, 5, 12)
  scene.add(fill)
  if (theme.fog) scene.fog = new THREE.Fog(theme.fog.color, theme.fog.near, theme.fog.far)

  const rand = seeded(77)
  const surf: THREE.Mesh[] = []
  const mat = (color: string, o: THREE.MeshStandardMaterialParameters = {}) => new THREE.MeshStandardMaterial({ color, roughness: 0.85, ...o })
  const add = (g: THREE.BufferGeometry, m: THREE.Material | THREE.Material[], cast = true, receive = true) => {
    const o = new THREE.Mesh(g, m)
    o.castShadow = cast
    o.receiveShadow = receive
    scene.add(o)
    return o
  }

  /* ── the ground: a slab of rough on the page, with the green let into it ── */
  const xs = hole.green.map((p) => p[0])
  const ys = hole.green.map((p) => p[1])
  const M = 0.2
  const x0 = wx(Math.min(...xs) - M)
  const x1 = wx(Math.max(...xs) + M)
  const z0 = wz(Math.min(...ys) - M)
  const z1 = wz(Math.max(...ys) + M * 0.75)
  const rr = 1.5
  const land = new THREE.Shape()
  land.moveTo(x0 + rr, z0)
  land.lineTo(x1 - rr, z0)
  land.quadraticCurveTo(x1, z0, x1, z0 + rr)
  land.lineTo(x1, z1 - rr)
  land.quadraticCurveTo(x1, z1, x1 - rr, z1)
  land.lineTo(x0 + rr, z1)
  land.quadraticCurveTo(x0, z1, x0, z1 - rr)
  land.lineTo(x0, z0 + rr)
  land.quadraticCurveTo(x0, z0, x0 + rr, z0)
  land.holes.push(polyPath(new THREE.Path(), hole.green))

  const roughTex = canvasTexture(256, 256, (g) => {
    g.fillStyle = theme.rough.base
    g.fillRect(0, 0, 256, 256)
    for (let i = 0; i < 900; i++) {
      g.strokeStyle = theme.rough.flecks[rand() < 0.5 ? 0 : 1]
      g.lineWidth = 2
      const x = rand() * 256
      const y = rand() * 256
      g.beginPath()
      g.moveTo(x, y)
      if (theme.rough.grains) g.lineTo(x + 2, y)
      else g.lineTo(x + (rand() - 0.5) * 5, y - 4 - rand() * 5)
      g.stroke()
    }
  })
  roughTex.repeat.set(0.3, 0.3)
  const soil = mat(theme.soil)
  add(layFlat(new THREE.ExtrudeGeometry(land, { depth: 1.3, bevelEnabled: false, curveSegments: 10 })), [mat('#ffffff', { map: roughTex, roughness: 1 }), soil])
  // the page under it only takes the shadow
  const page = add(new THREE.PlaneGeometry(80, 80).rotateX(-Math.PI / 2), new THREE.ShadowMaterial({ opacity: 0.28 }), false)
  page.position.y = -1.3
  if (theme.surf) {
    // two rings of foam where the island meets the sea
    const shore = land.clone()
    shore.holes.length = 0
    for (const [grow, opacity] of [[1.045, 0.85], [1.12, 0.35]]) {
      const f = add(layFlat(new THREE.ShapeGeometry(shore, 10)), new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity, side: THREE.DoubleSide }), false, false)
      f.scale.set(grow + 0.02, 1, grow)
      f.position.set(0, -1.29 - (grow - 1) * 0.1, ((z0 + z1) / 2) * (1 - grow))
      surf.push(f)
    }
  }

  /* ── the green, mown in squares, with holes for the cup, the sand and the water ── */
  const greenShape = polyPath(new THREE.Shape(), hole.green)
  greenShape.holes.push(circlePath(...hole.cup, CUP))
  const inset = 0.002
  const [gx0, gx1, gy0, gy1] = [Math.min(...xs) + inset, Math.max(...xs) - inset, Math.min(...ys) + inset, Math.max(...ys) - inset]
  // the water's shader works in plain colours, straight from the theme
  const shade = (c: string) => new THREE.Color(c)
  const waters: { at: THREE.Vector2; mat: THREE.ShaderMaterial }[] = []
  for (const a of hole.water ?? []) {
    if (a.length !== 4) continue // round ponds aren't needed for the holes tried so far
    const [l, r] = [Math.max(a[0], gx0), Math.min(a[0] + a[2], gx1)]
    const [t, b] = [Math.max(a[1], gy0), Math.min(a[1] + a[3], gy1)]
    greenShape.holes.push(polyPath(new THREE.Path(), [[l, t], [r, t], [r, b], [l, b]]))
    const w = (r - l) * K
    const h = (b - t) * K
    const m = new THREE.ShaderMaterial({
      uniforms: { uTime: { value: 0 }, uHalf: { value: new THREE.Vector2(w / 2, h / 2) }, uRing: { value: new THREE.Vector4(0, 0, 0, 0) }, uShallow: { value: shade(theme.water.shallow) }, uDeep: { value: shade(theme.water.deep) } },
      vertexShader: 'varying vec2 vPos; void main() { vPos = position.xz; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
      fragmentShader: WATER_FRAG,
    })
    const pond = add(new THREE.PlaneGeometry(w, h).rotateX(-Math.PI / 2), m, false, false)
    pond.position.set(wx((l + r) / 2), -0.2, wz((t + b) / 2))
    waters.push({ at: new THREE.Vector2(pond.position.x, pond.position.z), mat: m })
  }
  const sandTex = canvasTexture(128, 128, (g) => {
    g.fillStyle = '#f0d594'
    g.fillRect(0, 0, 128, 128)
    for (let i = 0; i < 420; i++) {
      g.fillStyle = rand() < 0.5 ? '#dcb968' : '#fbe9b8'
      g.fillRect(rand() * 128, rand() * 128, 2, 2)
    }
  })
  for (const a of hole.sand ?? []) {
    if (a.length !== 3) continue
    greenShape.holes.push(circlePath(...a))
    const prof = Array.from({ length: 9 }, (_, i) => new THREE.Vector2((a[2] * K * i) / 8, -SAND_DEPTH * (1 - (i / 8) ** 2) - 0.015))
    const dish = add(new THREE.LatheGeometry(prof, 36), mat('#ffffff', { map: sandTex, roughness: 1, side: THREE.DoubleSide }), false)
    dish.position.set(wx(a[0]), 0, wz(a[1]))
  }
  const mown = canvasTexture(256, 256, (g) => {
    const c = [theme.mown[0], theme.mown[1], theme.mown[1], theme.mown[0]]
    c.forEach((f, i) => {
      g.fillStyle = f
      g.fillRect((i % 2) * 128, (i >> 1) * 128, 128, 128)
    })
    for (let i = 0; i < 2600; i++) {
      g.fillStyle = rand() < 0.5 ? 'rgba(255,255,255,.07)' : 'rgba(0,60,20,.08)'
      g.fillRect(rand() * 256, rand() * 256, 1.5, 4)
    }
  })
  mown.repeat.set(0.5, 0.5)
  add(layFlat(new THREE.ExtrudeGeometry(greenShape, { depth: 1, bevelEnabled: false, curveSegments: 40 })), [mat('#ffffff', { map: mown, roughness: 0.95 }), mat('#6d8f4e')], false)

  /* ── the cup, the tee and the flag ── */
  const cup = add(new THREE.CylinderGeometry(CUP * K * 0.96, CUP * K * 0.96, CUP_DEPTH, 40, 1, true), mat('#fbf7ee', { side: THREE.BackSide }), false, false)
  cup.position.set(wx(hole.cup[0]), -CUP_DEPTH / 2, wz(hole.cup[1]))
  const base = add(new THREE.CircleGeometry(CUP * K, 36).rotateX(-Math.PI / 2), mat('#1b1920'), false)
  base.position.set(wx(hole.cup[0]), -CUP_DEPTH, wz(hole.cup[1]))
  const rim = add(new THREE.RingGeometry(CUP * K * 0.96, CUP * K + 0.07, 40).rotateX(-Math.PI / 2), mat('#fbf7ee'), false)
  rim.position.set(wx(hole.cup[0]), 0.006, wz(hole.cup[1]))
  const tee = add(new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), mat('#f3ead8', { transparent: true, opacity: 0.4 }), false)
  tee.position.set(wx(hole.tee[0]), 0.006, wz(hole.tee[1]))

  const flag = new THREE.Group()
  flag.position.copy(base.position)
  const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 3.1, 10), mat('#fbf7ee', { roughness: 0.4 }))
  pole.position.y = 1.55
  const clothGeo = new THREE.PlaneGeometry(1.05, 0.62, 12, 3).translate(0.525, 0, 0)
  // a pennant: it narrows towards the tip
  const clothPos = clothGeo.attributes.position as THREE.BufferAttribute
  for (let i = 0; i < clothPos.count; i++) clothPos.setY(i, clothPos.getY(i) * (1 - (clothPos.getX(i) / 1.05) * 0.85))
  const cloth = new THREE.Mesh(clothGeo, mat('#e8291c', { side: THREE.DoubleSide, roughness: 0.7, emissive: '#e8291c', emissiveIntensity: 0.35 }))
  cloth.position.set(0.03, 2.76, 0)
  pole.castShadow = cloth.castShadow = true
  flag.add(pole, cloth)
  scene.add(flag)

  /* ── walls, bumpers and the moving bar ── */
  const kerb = mat(theme.kerb, { roughness: 0.6 })
  const inner = mat(theme.wall, { roughness: 0.55, emissive: theme.wall, emissiveIntensity: theme.glow ?? 0 })
  wallsOf(hole).forEach((w, i) => {
    const [ax, az, bx, bz] = [wx(w[0]), wz(w[1]), wx(w[2]), wz(w[3])]
    const len = Math.hypot(bx - ax, bz - az)
    // the walls on the green stand out from the kerb round it
    const m = add(barGeometry(len, WALL * K, KERB), i < hole.green.length ? kerb : inner)
    m.position.set((ax + bx) / 2, 0, (az + bz) / 2)
    m.rotation.y = -Math.atan2(bz - az, bx - ax)
  })
  const cap = mat('#fff7e8', { roughness: 0.4 })
  const bumpers = (hole.bumpers ?? []).map(([x, y, r]) => {
    const g = new THREE.Group()
    const m = mat(theme.bumper, { roughness: 0.35, emissive: theme.bumper, emissiveIntensity: theme.glow ?? 0 })
    const body = new THREE.Mesh(new THREE.CylinderGeometry(r * K, r * K, KERB * 1.2, 36), m)
    body.position.y = KERB * 0.6
    const top = new THREE.Mesh(new THREE.CylinderGeometry(r * K * 0.62, r * K * 0.7, 0.1, 36), cap)
    top.position.y = KERB * 1.2 + 0.05
    body.castShadow = body.receiveShadow = top.receiveShadow = true
    g.add(body, top)
    g.position.set(wx(x), 0, wz(y))
    scene.add(g)
    return { g, m, at: -1 }
  })
  let bar: THREE.Mesh | null = null
  if (hole.mover) {
    const mv = hole.mover
    const stripes = canvasTexture(128, 128, (g) => {
      g.fillStyle = '#ffd23f'
      g.fillRect(0, 0, 128, 128)
      g.fillStyle = '#121016'
      for (const o of [-128, 0, 128]) {
        g.beginPath()
        g.moveTo(o, 128)
        g.lineTo(o + 64, 128)
        g.lineTo(o + 192, 0)
        g.lineTo(o + 128, 0)
        g.fill()
      }
    })
    stripes.repeat.set(1.6, 1.6)
    // the track runs under wherever the bar goes
    const [ax, az, bx, bz] = [wx(mv.a[0]), wz(mv.a[1]), wx(mv.b[0]), wz(mv.b[1])]
    const track = add(barGeometry(Math.hypot(bx - ax, bz - az) + mv.len * K, 0.07, 0.04), mat('#24603a'), false)
    track.position.set((ax + bx) / 2, -0.032, (az + bz) / 2)
    track.rotation.y = -Math.atan2(bz - az, bx - ax)
    bar = add(barGeometry(mv.len * K, BAR * K, KERB * 1.35), mat('#ffffff', { map: stripes, roughness: 0.45 }))
    bar.rotation.y = -(mv.angle ?? 0)
  }

  const obstacles = addObstacles(scene, hole, theme, calm)

  /* ── what stands on the rough: each theme fills the same 16 spots with its own things ── */
  const cx = (x0 + x1) / 2
  const [L, RT, T] = [x0 + 0.95, x1 - 0.95, z0 + 0.95]
  const spots: [number, number][] = [
    [L + 0.2, T + 0.2], [L + 1.9, T - 0.05], [cx + 0.4, T - 0.15], [cx - 1.2, T + 0.1], [RT - 1.3, T + 0.05], [RT + 0.05, T + 1],
    [L - 0.05, -3.1], [L + 0.25, -1.4], [L, 0.7], [L - 0.1, 2.7], [L + 0.2, 5.4],
    [RT + 0.1, -2.6], [RT, -0.4], [RT - 0.1, 1.7], [RT + 0.05, 3.9], [RT - 0.2, 6.3],
  ]
  const place = propMaker(rand, !!theme.glow)
  const props = spots.map(([x, z], i) => {
    const g = place(theme.props[i][0], x, z, theme.props[i][1])
    if (!obstacles.taken.some((p) => Math.abs(p[0] - x) < 2 && Math.abs(p[1] - z) < 1.5)) scene.add(g)
    return g
  })

  /* ── bulbs strung from post to post round the far end and down both sides ── */
  if (theme.bulbs) {
    const [bl, br, bt, bb] = [x0 + 0.25, x1 - 0.25, z0 + 0.25, z1 - 0.6]
    const mid = (bt + bb) / 2
    const posts: [number, number][] = [[bl, bb], [bl, mid], [bl, bt], [cx, bt], [br, bt], [br, mid], [br, bb]]
    const N = 9
    const bulbs = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(0.1, 1), new THREE.MeshBasicMaterial(), (posts.length - 1) * N)
    const wire: THREE.Vector3[] = []
    const put = new THREE.Matrix4()
    const tint = ['#ffd23f', '#ff5a1f', '#5cd6ff', '#ff6fd0'].map((c) => new THREE.Color(c))
    let n = 0
    posts.forEach(([x, z], i) => {
      const post = add(new THREE.CylinderGeometry(0.045, 0.06, 2.7, 8), mat('#8d7fb0'))
      post.position.set(x, 1.35, z)
      const to = posts[i + 1]
      if (!to) return
      for (let j = 0; j <= N; j++) {
        const k = j / N
        const v = new THREE.Vector3(x + (to[0] - x) * k, 2.65 - Math.sin(k * Math.PI) * 0.6, z + (to[1] - z) * k)
        wire.push(v)
        if (j === N) continue
        bulbs.setMatrixAt(n, put.makeTranslation(v.x, v.y - 0.08, v.z))
        bulbs.setColorAt(n, tint[n % tint.length])
        n++
      }
    })
    add(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(wire), 160, 0.018, 4), mat('#151022'), false)
    scene.add(bulbs)
    // two warm pools of light on the green, cheap ones without shadows
    for (const [x, z] of [[-2.6, -3.5], [2.6, 2.5]]) {
      const l = new THREE.PointLight('#ffb35c', 26, 11, 1.8)
      l.position.set(x, 3, z)
      scene.add(l)
    }
  }

  /* ── dust or fireflies in the air ── */
  let motes: THREE.Points | null = null
  if (theme.motes && !calm) {
    const v = Array.from({ length: theme.motes.n }, () => [x0 + rand() * (x1 - x0), 0.3 + rand() * 3.4, z0 + rand() * (z1 - z0)]).flat()
    const g = new THREE.BufferGeometry()
    g.setAttribute('position', new THREE.Float32BufferAttribute(v, 3))
    motes = new THREE.Points(g, new THREE.PointsMaterial({ color: theme.motes.color, size: theme.motes.size, transparent: true, opacity: 0.8, depthWrite: false }))
    motes.frustumCulled = false
    scene.add(motes)
  }

  /* ── the ball ── */
  const ballTex = canvasTexture(256, 128, (g) => {
    g.fillStyle = '#ff5a1f'
    g.fillRect(0, 0, 256, 128)
    g.fillStyle = '#fff3e0'
    g.fillRect(0, 54, 256, 20)
    for (const x of [64, 192]) {
      g.beginPath()
      g.ellipse(x, 18, 26, 9, 0, 0, 7)
      g.ellipse(x, 110, 26, 9, 0, 0, 7)
      g.fill()
    }
  })
  const ball = add(new THREE.SphereGeometry(BALL, 32, 20), mat('#ffffff', { map: ballTex, roughness: 0.25, emissive: '#ffffff', emissiveMap: ballTex, emissiveIntensity: theme.glow ? 0.55 : 0 }))
  ball.rotation.set(0.5, 0.3, 0.9)

  /** how high the ball sits at a spot: it dips into the sand */
  const ground = (x: number, y: number) => {
    for (const a of hole.sand ?? []) if (a.length === 3 && inArea(a, x, y)) return -SAND_DEPTH * (1 - (Math.hypot(x - a[0], y - a[1]) / a[2]) ** 2)
    return 0
  }
  let at: Pt = [...hole.tee]
  const setBall = (x: number, y: number) => {
    at = [x, y]
    ball.position.set(wx(x), BALL + ground(x, y), wz(y))
  }
  setBall(...hole.tee)
  const axis = new THREE.Vector3()
  const spin = new THREE.Quaternion()

  /* ── aiming: dots along the ground the way it'll go, and a ring that fills with the power ── */
  const DOTS = 14
  const dotMat = new THREE.MeshBasicMaterial({ color: '#ffffff' })
  const dots = new THREE.InstancedMesh(new THREE.CircleGeometry(0.075, 14).rotateX(-Math.PI / 2), dotMat, DOTS)
  dots.frustumCulled = false
  const SEG = 48
  const ringMat = new THREE.MeshBasicMaterial({ color: '#ffd23f' })
  const ringGeo = new THREE.RingGeometry(BALL + 0.16, BALL + 0.27, SEG).rotateX(-Math.PI / 2)
  const ring = new THREE.Mesh(ringGeo, ringMat)
  const ringBack = new THREE.Mesh(new THREE.RingGeometry(BALL + 0.13, BALL + 0.3, SEG).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: '#121016' }))
  const ready = new THREE.Mesh(new THREE.RingGeometry(BALL + 0.1, BALL + 0.17, SEG).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: '#ffd23f', transparent: true }))
  dots.visible = ring.visible = ringBack.visible = false
  scene.add(dots, ring, ringBack, ready)
  const segs = wallsOf(hole)
  const m4 = new THREE.Matrix4()
  let aim: Pull | null = null
  const setAim = (p: Pull | null) => {
    aim = p
    dots.visible = ring.visible = ringBack.visible = !!p
    if (!p) return
    const reach = 0.08 + p.power * 0.5
    let n = 0
    for (let i = 0; i < DOTS; i++) {
      const d = R + 0.05 + i * 0.042
      if (d > reach) break
      const x = at[0] + Math.cos(p.angle) * d
      const y = at[1] + Math.sin(p.angle) * d
      // stop at the first wall: the bounce is yours to judge
      if (!inPoly(hole.green, x, y) || segs.some((s) => { const q = nearest(s, x, y); return Math.hypot(x - q[0], y - q[1]) < WALL + 0.008 })) break
      dots.setMatrixAt(n++, m4.makeTranslation(wx(x), ground(x, y) + 0.03, wz(y)))
    }
    dots.count = n
    dots.instanceMatrix.needsUpdate = true
    ringGeo.setDrawRange(0, Math.round(p.power * SEG) * 6)
    ringMat.color.set(p.power > 0.95 ? '#ff4a3a' : '#ffd23f')
  }

  /* ── splashes ── */
  const DROPS = 22
  const drops = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(0.09, 0), new THREE.MeshBasicMaterial({ color: '#d9f1ff' }), DROPS)
  drops.frustumCulled = false
  drops.visible = false
  scene.add(drops)
  const dropV = Array.from({ length: DROPS }, () => new THREE.Vector3())
  let splashAt = -1
  const splashPos = new THREE.Vector3()
  const splash = (now: number) => {
    splashAt = now
    splashPos.set(ball.position.x, -0.15, ball.position.z)
    for (const v of dropV) {
      const a = Math.random() * Math.PI * 2
      const s = 0.5 + Math.random() * 1.6
      v.set(Math.cos(a) * s, 3 + Math.random() * 3, Math.sin(a) * s)
    }
  }

  /* ── the camera: over the whole hole, or low behind the ball ── */
  let view: View = 'whole'
  const eye = new THREE.Vector3()
  const look = new THREE.Vector3()
  const wantEye = new THREE.Vector3()
  const wantLook = new THREE.Vector3()
  const wholeEye = new THREE.Vector3()
  const wholeLook = new THREE.Vector3()
  const facing = new THREE.Vector2(0, -1)
  const faceCup = () => {
    facing.set(wx(hole.cup[0]) - ball.position.x, wz(hole.cup[1]) - ball.position.z)
    if (facing.length() < 0.01) facing.set(0, -1)
    facing.normalize()
  }
  faceCup()

  let W = 1
  let H = 1
  /** back off just far enough for the whole hole to fit between the bar at the top and the hint */
  const fitWhole = () => {
    const pts: THREE.Vector3[] = []
    for (const [x, y] of hole.green) for (const h of [0, KERB]) pts.push(new THREE.Vector3(wx(x), h, wz(y)))
    pts.push(new THREE.Vector3(wx(hole.cup[0]), 2.6, wz(hole.cup[1])))
    const top = 1 - (2 * 76) / H
    const bottom = -1 + (2 * 64) / H
    const side = 1 - (2 * 14) / W
    const pitch = THREE.MathUtils.degToRad(W > H ? 50 : 56)
    const cam = camera.clone()
    const v = new THREE.Vector3()
    let lz = 0
    for (let d = 12; d < 70; d += 0.4) {
      let lo = 0
      let hi = 0
      let wide = 0
      for (let i = 0; i < 6; i++) {
        cam.position.set(0, Math.sin(pitch) * d, lz + Math.cos(pitch) * d)
        cam.lookAt(0, 0, lz)
        cam.updateMatrixWorld()
        lo = Infinity
        hi = -Infinity
        wide = 0
        for (const p of pts) {
          v.copy(p).project(cam)
          lo = Math.min(lo, v.y)
          hi = Math.max(hi, v.y)
          wide = Math.max(wide, Math.abs(v.x))
        }
        // slide along the hole until it sits in the middle of the free space
        lz -= ((lo + hi) / 2 - (top + bottom) / 2) * d * 0.4
      }
      if (hi <= top + 0.02 && lo >= bottom - 0.02 && wide <= side) break
      wholeEye.set(0, Math.sin(pitch) * (d + 0.4), lz + Math.cos(pitch) * (d + 0.4))
      wholeLook.set(0, 0, lz)
    }
    wholeEye.copy(cam.position)
    wholeLook.set(0, 0, lz)
  }
  const resize = () => {
    const box = canvas.parentElement!.getBoundingClientRect()
    W = Math.max(1, box.width)
    H = Math.max(1, box.height)
    renderer.setSize(W, H, false)
    camera.aspect = W / H
    camera.updateProjectionMatrix()
    fitWhole()
  }
  const watch = new ResizeObserver(resize)
  watch.observe(canvas.parentElement!)
  resize()

  const aimCamera = () => {
    if (view === 'whole') {
      wantEye.copy(wholeEye)
      wantLook.copy(wholeLook)
      return
    }
    const [bx, bz] = [ball.position.x, ball.position.z]
    wantEye.set(bx - facing.x * 5.6, 3.5, bz - facing.y * 5.6)
    wantLook.set(bx + facing.x * 3.4, 0, bz + facing.y * 3.4)
  }
  // the way in: from over the flag back to the tee
  aimCamera()
  if (calm) {
    eye.copy(wantEye)
    look.copy(wantLook)
  } else {
    eye.set(wx(hole.cup[0]) + 3.2, 3.2, wz(hole.cup[1]) + 5)
    look.set(wx(hole.cup[0]), 0.6, wz(hole.cup[1]))
  }

  /* ── from a pull on the screen to a way along the ground ── */
  const caster = new THREE.Raycaster()
  const floor = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0)
  const hit = new THREE.Vector3()
  const angleOf = (dx: number, dy: number) => {
    const d = Math.hypot(dx, dy) || 1
    const b = new THREE.Vector3(ball.position.x, 0, ball.position.z).project(camera)
    // 30 px on from the ball the way you're pointing, dropped onto the ground
    caster.setFromCamera(new THREE.Vector2(b.x + ((dx / d) * 60) / W, b.y - ((dy / d) * 60) / H), camera)
    if (!caster.ray.intersectPlane(floor, hit)) return Math.atan2(dy, dx)
    return Math.atan2(hit.z - ball.position.z, hit.x - ball.position.x)
  }

  /* ── every frame ── */
  const born = performance.now()
  let clock = { phase: 0, at: born }
  const phase = () => clock.phase + (performance.now() - clock.at) / 1000
  type Run = { out: Outcome; from: Pt; t0: number; e: number; ended: number; on: { event(e: Ev): void; done(): void } }
  let run: Run | null = null
  let popAt = -1
  /** when a ball in a pipe comes out of it (seconds into the shot) */
  let hiddenTo = -1
  let lift = 0
  let last = born
  let raf = 0

  const stepRun = (now: number) => {
    if (!run) return
    const r = run
    const t = Math.max(0, (now - r.t0) / 1000)
    while (r.e < r.out.events.length && r.out.events[r.e].t <= t) {
      const ev = r.out.events[r.e++]
      if (ev.k === 'splash') splash(now)
      if (ev.k === 'pipe') hiddenTo = ev.until
      if (ev.k === 'bump') {
        // the bumper that was hit gives a jump
        let hitOne = bumpers[0]
        for (const b of bumpers) if (b.g.position.distanceTo(ball.position) < hitOne.g.position.distanceTo(ball.position)) hitOne = b
        hitOne.at = now
      }
      r.on.event(ev)
    }
    ball.visible = t >= hiddenTo
    const f = t / FRAME_DT
    const n = r.out.frames.length - 1
    if (f < n) {
      const i = Math.floor(f)
      const [a, b] = [r.out.frames[i], r.out.frames[i + 1]]
      const k = f - i
      const [px, pz] = [ball.position.x, ball.position.z]
      setBall(a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k)
      // roll it by as far as it went
      const [mx, mz] = [ball.position.x - px, ball.position.z - pz]
      const dist = Math.hypot(mx, mz)
      if (dist > 1e-5) ball.quaternion.premultiply(spin.setFromAxisAngle(axis.set(mz / dist, 0, -mx / dist), dist / BALL))
      return
    }
    if (!r.ended) {
      r.ended = now
      const end = r.out.frames[n]
      setBall(end[0], end[1])
    }
    // into the cup or under the water, then hand back
    const s = (now - r.ended) / 1000
    if (r.out.holed || r.out.wet) {
      const floorY = r.out.holed ? BALL - CUP_DEPTH : -1.2
      ball.position.y = Math.max(floorY, BALL - 11 * s * s)
      if (s < (r.out.holed ? 0.45 : 0.75)) return
    }
    run = null
    if (r.out.wet) {
      setBall(...r.from)
      popAt = now
    }
    if (!r.out.holed) faceCup()
    r.on.done()
  }

  const frame = (now: number) => {
    raf = requestAnimationFrame(frame)
    const dt = Math.min(0.5, (now - last) / 1000)
    last = now
    const t = (now - born) / 1000
    stepRun(now)

    obstacles.tick(phase(), t)
    if (bar && hole.mover) {
      const [, , c] = barAt(hole.mover, phase())
      bar.position.set(wx(c[0]), 0.01, wz(c[1]))
    }
    for (const b of bumpers) {
      const k = b.at < 0 ? 0 : Math.max(0, 1 - (now - b.at) / 280)
      b.g.scale.set(1 + k * 0.16, 1 - k * 0.2, 1 + k * 0.16)
      b.m.emissiveIntensity = (theme.glow ?? 0) + k * 0.7
    }
    if (motes && theme.motes) {
      const a = motes.geometry.attributes.position as THREE.BufferAttribute
      for (let i = 0; i < a.count; i++) {
        let x = a.getX(i) + dt * theme.motes.drift * (0.6 + (i % 5) * 0.2)
        if (x > x1) x = x0
        a.setX(i, x)
        a.setY(i, a.getY(i) + Math.sin(t * 1.3 + i) * dt * 0.25)
      }
      a.needsUpdate = true
    }
    if (!calm) surf.forEach((f, i) => ((f.material as THREE.MeshBasicMaterial).opacity = (i ? 0.3 : 0.8) + Math.sin(t * 1.2 + i * 1.5) * 0.15))
    const pop = popAt < 0 ? 1 : Math.min(1, (now - popAt) / 260)
    ball.scale.setScalar(pop < 1 ? 0.2 + 0.8 * pop : 1)

    // the flag waves, and comes up out of the way as the ball gets near
    for (let i = 0; i < clothPos.count; i++) {
      const x = clothPos.getX(i)
      clothPos.setZ(i, calm ? 0 : Math.sin(x * 5 - t * 5) * 0.12 * x)
    }
    clothPos.needsUpdate = true
    clothGeo.computeVertexNormals()
    const near = Math.hypot(at[0] - hole.cup[0], at[1] - hole.cup[1]) < 0.17
    lift += ((near ? 1.5 : 0) - lift) * (1 - Math.exp(-dt * 9))
    flag.position.y = -CUP_DEPTH + lift

    for (const w of waters) {
      w.mat.uniforms.uTime.value = calm ? 0 : t
      const s = splashAt < 0 ? 9 : (now - splashAt) / 1000
      ;(w.mat.uniforms.uRing.value as THREE.Vector4).set(splashPos.x - w.at.x, splashPos.z - w.at.y, s * 1.7, Math.max(0, 1 - s / 1.1))
    }
    const ds = splashAt < 0 ? 9 : (now - splashAt) / 1000
    drops.visible = ds < 1.1
    if (drops.visible) {
      dropV.forEach((v, i) => {
        const y = splashPos.y + v.y * ds - 7 * ds * ds
        const s = y < splashPos.y ? 0 : 1 - ds * 0.6
        drops.setMatrixAt(i, m4.makeScale(s, s, s).setPosition(splashPos.x + v.x * ds, y, splashPos.z + v.z * ds))
      })
      drops.instanceMatrix.needsUpdate = true
    }

    const gy = ball.position.y - BALL
    ready.visible = !run && !aim
    ready.position.set(ball.position.x, gy + 0.02, ball.position.z)
    const beat = calm ? 0.5 : 0.5 + 0.5 * Math.sin(t * 4)
    ready.scale.setScalar(1 + beat * 0.14)
    ;(ready.material as THREE.MeshBasicMaterial).opacity = 1 - beat * 0.45
    ringBack.position.set(ball.position.x, gy + 0.02, ball.position.z)
    ring.position.set(ball.position.x, gy + 0.03, ball.position.z)

    aimCamera()
    // slower on the way in, quick once you're playing
    const k = calm ? 1 : 1 - Math.exp(-dt * (t < 2.6 ? 0.4 + t * 1.3 : 5))
    eye.lerp(wantEye, k)
    look.lerp(wantLook, k)
    camera.position.copy(eye)
    camera.lookAt(look)
    // nothing on the rough gets between you and the ball
    const [vx, vz] = [look.x - eye.x, look.z - eye.z]
    const vv = vx * vx + vz * vz || 1
    for (const p of props) {
      const k = Math.max(0, Math.min(1, ((p.position.x - eye.x) * vx + (p.position.z - eye.z) * vz) / vv))
      const off = Math.hypot(p.position.x - eye.x - vx * k, p.position.z - eye.z - vz * k)
      p.visible = view === 'whole' ? p.position.distanceTo(eye) > 3.6 : off > 2.6
    }
    renderer.render(scene, camera)
  }
  raf = requestAnimationFrame(frame)

  return {
    angleOf,
    setAim,
    setView(v) {
      view = v
      faceCup()
    },
    phase,
    play(out, from, ph, on) {
      setAim(null)
      const now = performance.now()
      clock = { phase: ph, at: now }
      hiddenTo = -1
      run = { out, from: [...from], t0: now, e: 0, ended: 0, on }
    },
    place(p) {
      run = null
      ball.visible = true
      setBall(...p)
      popAt = performance.now()
      faceCup()
    },
    dispose() {
      cancelAnimationFrame(raf)
      watch.disconnect()
      scene.traverse((o) => {
        if (!(o instanceof THREE.Mesh || o instanceof THREE.Points)) return
        o.geometry.dispose()
        for (const m of Array.isArray(o.material) ? o.material : [o.material]) {
          ;(m as THREE.MeshStandardMaterial).map?.dispose()
          m.dispose()
        }
      })
      renderer.dispose()
    },
  }
}
