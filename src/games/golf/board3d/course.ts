import * as THREE from 'three'
import { sky } from '../../../match/board3d/village'
import { CUP, R, WALL, gustAt, inArea, nearest, wallsOf, type Hole, type Pt } from '../physics'
import { K, addObstacles, bake, wx, wz } from './obstacles'
import { propMaker, type Theme } from './themes'

/*
 * One hole and the place it's in, built from its numbers (holes.ts) and its theme (themes.ts), and thrown away when the
 * match moves on to the next. The balls, the camera and the aiming stay: they're in scene.ts.
 */

export const KERB = 0.4
export const SAND_DEPTH = 0.13
export const CUP_DEPTH = 0.75
export const BALL = R * K

/* ── small helpers ── */

/** the same "random" numbers every time, so the trees stay put */
function seeded(seed: number) {
  let s = seed
  return () => {
    s = (s * 16807) % 2147483647
    return s / 2147483647
  }
}

/** the same, when you want to paint on it yourself */
const sheet = (w: number, h = w) => {
  let g!: CanvasRenderingContext2D
  const t = canvasTexture(w, h, (x) => void (g = x))
  return { g, t }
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
  uniform float uRound;
  uniform vec4 uRing;
  uniform vec3 uShallow;
  uniform vec3 uDeep;
  float wave(vec2 p) {
    return sin(p.x * 3.1 + uTime * 1.1 + sin(p.y * 2.3 + uTime * .7) * 1.4) + sin(p.y * 4.3 - uTime * .9 + sin(p.x * 1.9 - uTime * .5) * 1.7);
  }
  void main() {
    vec2 d = uHalf - abs(vPos);
    float edge = uRound > .5 ? uHalf.x - length(vPos) : min(d.x, d.y);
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

export type Course = ReturnType<typeof buildCourse>

export function buildCourse(scene: THREE.Group, hole: Hole, theme: Theme, calm: boolean) {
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

  /* ── the ground, as far as you can see, with the green let into it; the beach is an island ── */
  const xs = hole.green.map((p) => p[0])
  const ys = hole.green.map((p) => p[1])
  const M = 0.2
  const x0 = wx(Math.min(...xs) - M)
  const x1 = wx(Math.max(...xs) + M)
  const z0 = wz(Math.min(...ys) - M)
  const z1 = wz(Math.max(...ys) + M * 0.75)
  const rr = theme.surf ? 4 : 1.5
  const [l0, l1, n0, n1] = theme.surf ? [x0 - 2.6, x1 + 2.6, z0 - 4.2, z1 + 3.4] : [-60, 60, -64, 40]
  const land = new THREE.Shape()
  land.moveTo(l0 + rr, n0)
  land.lineTo(l1 - rr, n0)
  land.quadraticCurveTo(l1, n0, l1, n0 + rr)
  land.lineTo(l1, n1 - rr)
  land.quadraticCurveTo(l1, n1, l1 - rr, n1)
  land.lineTo(l0 + rr, n1)
  land.quadraticCurveTo(l0, n1, l0, n1 - rr)
  land.lineTo(l0, n0 + rr)
  land.quadraticCurveTo(l0, n0, l0 + rr, n0)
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
  sky({ sheet, keep: (x) => x, scene: scene as unknown as THREE.Scene }, theme.sky[0], theme.sky[1], theme.clouds ?? '#ffffff', theme.id.length)
  if (theme.surf) {
    const sea = add(new THREE.PlaneGeometry(200, 200).rotateX(-Math.PI / 2), mat('#2fb0c4', { roughness: 0.4 }), false)
    sea.position.y = -1.3
    // two rings of foam where the island meets the sea
    const shore = land.clone()
    shore.holes.length = 0
    for (const [grow, opacity] of [[1.045, 0.85], [1.12, 0.35]]) {
      const f = add(layFlat(new THREE.ShapeGeometry(shore, 10)), new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity, side: THREE.DoubleSide }), false, false)
      f.scale.set(grow + 0.02, 1, grow)
      f.position.set(0, -1.28 - (grow - 1) * 0.1, ((n0 + n1) / 2) * (1 - grow))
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
  const waterMat = (hw: number, hh: number, round: boolean) =>
    new THREE.ShaderMaterial({
      uniforms: { uTime: { value: 0 }, uRound: { value: round ? 1 : 0 }, uHalf: { value: new THREE.Vector2(hw, hh) }, uRing: { value: new THREE.Vector4(0, 0, 0, 0) }, uShallow: { value: shade(theme.water.shallow) }, uDeep: { value: shade(theme.water.deep) } },
      vertexShader: 'varying vec2 vPos; void main() { vPos = position.xz; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
      fragmentShader: WATER_FRAG,
    })
  for (const a of hole.water ?? []) {
    if (a.length === 3) {
      greenShape.holes.push(circlePath(...a))
      const m = waterMat(a[2] * K, a[2] * K, true)
      const pond = add(new THREE.CircleGeometry(a[2] * K, 40).rotateX(-Math.PI / 2), m, false, false)
      pond.position.set(wx(a[0]), -0.2, wz(a[1]))
      waters.push({ at: new THREE.Vector2(pond.position.x, pond.position.z), mat: m })
      continue
    }
    const [l, r] = [Math.max(a[0], gx0), Math.min(a[0] + a[2], gx1)]
    const [t, b] = [Math.max(a[1], gy0), Math.min(a[1] + a[3], gy1)]
    greenShape.holes.push(polyPath(new THREE.Path(), [[l, t], [r, t], [r, b], [l, b]]))
    const w = (r - l) * K
    const h = (b - t) * K
    const m = waterMat(w / 2, h / 2, false)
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
  const edges = wallsOf(hole).slice(0, hole.green.length)
  wallsOf(hole).forEach((w, i) => {
    const [ux, uy] = [w[2] - w[0], w[3] - w[1]].map((d) => (d / Math.hypot(w[2] - w[0], w[3] - w[1])) * WALL * 1.2)
    // one that runs into the kerb stops there, or its round end would poke out of the other side
    const kerbed = (x: number, y: number) => i >= hole.green.length && edges.some((e) => Math.hypot(nearest(e, x, y)[0] - x, nearest(e, x, y)[1] - y) < 0.002)
    const [s, e] = [kerbed(w[0], w[1]) ? 1 : 0, kerbed(w[2], w[3]) ? 1 : 0]
    const [ax, az, bx, bz] = [wx(w[0] + ux * s), wz(w[1] + uy * s), wx(w[2] - ux * e), wz(w[3] - uy * e)]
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
    const g = bake(place(theme.props[i][0], x, z, theme.props[i][1]))
    if (!obstacles.taken.some((p) => Math.abs(p[0] - x) < 2 && Math.abs(p[1] - z) < 1.5)) scene.add(g)
    return g
  })

  if (!theme.surf) {
    const beyond = new THREE.Group()
    const far: [number, number][] = []
    for (let row = 0; row < 4; row++) for (let i = -3 - row; i <= 3 + row; i++) far.push([i * (3 + row * 0.5) + (rand() - 0.5) * 1.6, z0 - 2.2 - row * 3.6 - rand() * 1.4])
    for (const s of [-1, 1]) for (let i = 0; i < 6; i++) far.push([s * (8.4 + rand() * 1.2 + (i % 2) * 2.6), -7 + i * 3 + rand()])
    far.forEach(([x, z], i) => {
      const [kind, size] = theme.props[(i * 5 + 1) % theme.props.length]
      beyond.add(place(kind, x, z, size * (1.05 + rand() * 0.35)))
    })
    const one = bake(beyond)
    one.traverse((o) => (o.castShadow = false))
    scene.add(one)
  } else {
    for (const [x, z, s] of [[-13, -19, 1.6], [6, -24, 1.4], [15, -14, 1.7]]) scene.add(bake(place('boat', x, z, s)).translateY(-1.5))
  }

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

  /** how high a ball sits at a spot: it dips into the sand */
  const ground = (x: number, y: number) => {
    for (const a of hole.sand ?? []) if (a.length === 3 && inArea(a, x, y)) return -SAND_DEPTH * (1 - (Math.hypot(x - a[0], y - a[1]) / a[2]) ** 2)
    return 0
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
  const m4 = new THREE.Matrix4()

  let lift = 0
  const always = !!(hole.movers || hole.spinners || hole.pushes)
  return {
    hole,
    ground,
    /** something on it never stops, so it has to be drawn at full speed */
    always,
    splash(now: number, x: number, z: number) {
      splashAt = now
      splashPos.set(x, -0.15, z)
      for (const v of dropV) {
        const a = Math.random() * Math.PI * 2
        const s = 0.5 + Math.random() * 1.6
        v.set(Math.cos(a) * s, 3 + Math.random() * 3, Math.sin(a) * s)
      }
    },
    /** the bumper nearest (x, z) was hit: it gives a jump */
    bump(now: number, x: number, z: number) {
      const far = (b: (typeof bumpers)[number]) => Math.hypot(b.g.position.x - x, b.g.position.z - z)
      let near = bumpers[0]
      for (const b of bumpers) if (far(b) < far(near)) near = b
      if (near) near.at = now
    },
    /** `t`: seconds since the match came up; `near`: a ball is close to the cup, so the flag goes up out of its way */
    tick(now: number, t: number, dt: number, phase: number, near: boolean) {
      obstacles.tick(phase, t)
      for (const b of bumpers) {
        const k = b.at < 0 ? 0 : Math.max(0, 1 - (now - b.at) / 280)
        b.g.scale.set(1 + k * 0.16, 1 - k * 0.2, 1 + k * 0.16)
        b.m.emissiveIntensity = (theme.glow ?? 0) + k * 0.7
      }
      if (motes && theme.motes) {
        // the wind that blows the ball blows the dust
        const gust = hole.pushes?.[0]?.gust ? 1 + gustAt(hole.pushes[0], phase) * 4 : 1
        const a = motes.geometry.attributes.position as THREE.BufferAttribute
        for (let i = 0; i < a.count; i++) {
          let x = a.getX(i) + dt * theme.motes.drift * gust * (0.6 + (i % 5) * 0.2)
          if (x > x1) x = x0
          a.setX(i, x)
          a.setY(i, a.getY(i) + Math.sin(t * 1.3 + i) * dt * 0.25)
        }
        a.needsUpdate = true
      }
      if (!calm) surf.forEach((f, i) => ((f.material as THREE.MeshBasicMaterial).opacity = (i ? 0.3 : 0.8) + Math.sin(t * 1.2 + i * 1.5) * 0.15))
      for (let i = 0; i < clothPos.count; i++) {
        const x = clothPos.getX(i)
        clothPos.setZ(i, calm ? 0 : Math.sin(x * 5 - t * 5) * 0.12 * x)
      }
      clothPos.needsUpdate = true
      clothGeo.computeVertexNormals()
      lift += ((near ? 1.5 : 0) - lift) * (1 - Math.exp(-dt * 9))
      flag.position.y = -CUP_DEPTH + lift
      const ds = splashAt < 0 ? 9 : (now - splashAt) / 1000
      for (const w of waters) {
        w.mat.uniforms.uTime.value = calm ? 0 : t
        ;(w.mat.uniforms.uRing.value as THREE.Vector4).set(splashPos.x - w.at.x, splashPos.z - w.at.y, ds * 1.7, Math.max(0, 1 - ds / 1.1))
      }
      drops.visible = ds < 1.1
      if (drops.visible) {
        dropV.forEach((v, i) => {
          const y = splashPos.y + v.y * ds - 7 * ds * ds
          const s = y < splashPos.y ? 0 : 1 - ds * 0.6
          drops.setMatrixAt(i, m4.makeScale(s, s, s).setPosition(splashPos.x + v.x * ds, y, splashPos.z + v.z * ds))
        })
        drops.instanceMatrix.needsUpdate = true
      }
      return always || drops.visible || Math.abs((near ? 1.5 : 0) - lift) > 0.01
    },
    /** nothing on the rough gets between you and the ball */
    clear(eye: THREE.Vector3, look: THREE.Vector3, whole: boolean) {
      const [vx, vz] = [look.x - eye.x, look.z - eye.z]
      const vv = vx * vx + vz * vz || 1
      for (const p of props) {
        const k = Math.max(0, Math.min(1, ((p.position.x - eye.x) * vx + (p.position.z - eye.z) * vz) / vv))
        const off = Math.hypot(p.position.x - eye.x - vx * k, p.position.z - eye.z - vz * k)
        p.visible = whole ? p.position.distanceTo(eye) > 3.6 : off > 2.6
      }
    },
    dispose() {
      scene.traverse((o) => {
        if (!(o instanceof THREE.Mesh || o instanceof THREE.Points)) return
        o.geometry.dispose()
        if (o instanceof THREE.InstancedMesh) o.dispose()
        for (const m of Array.isArray(o.material) ? o.material : [o.material]) {
          ;(m as THREE.MeshStandardMaterial).map?.dispose()
          m.dispose()
        }
      })
      scene.clear()
    },
  }
}
