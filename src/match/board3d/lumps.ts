import * as THREE from 'three'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import type { Stage } from './stage'

/** Everything in a place that only stands there, gathered into one piece so a phone draws it in one go. */
export function lumps() {
  const all: THREE.BufferGeometry[] = []
  const c = new THREE.Color()
  return {
    add(geo: THREE.BufferGeometry, color: string, x = 0, y = 0, z = 0, turn: readonly [number, number, number] = [0, 0, 0]) {
      const g = geo.index ? geo.toNonIndexed() : geo
      if (turn[0]) g.rotateX(turn[0])
      if (turn[1]) g.rotateY(turn[1])
      if (turn[2]) g.rotateZ(turn[2])
      g.translate(x, y, z)
      g.deleteAttribute('uv')
      c.set(color)
      const n = g.attributes.position.count
      g.setAttribute('color', new THREE.BufferAttribute(new Float32Array(n * 3).map((_, i) => [c.r, c.g, c.b][i % 3]), 3))
      all.push(g)
    },
    /** the one mesh of them all */
    mesh({ keep }: Stage, { casts = true, glow = false, flat = true }: { casts?: boolean; glow?: boolean; flat?: boolean } = {}) {
      const m = new THREE.Mesh(
        keep(mergeGeometries(all)),
        keep(glow ? new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false }) : new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.85, flatShading: flat, side: THREE.DoubleSide })),
      )
      m.castShadow = casts
      m.receiveShadow = !glow
      return m
    },
  }
}

/** Scraps of paper thrown up when something good happens (or dust, or grass): one mesh, used over and over. */
export function scraps({ keep, scene, calm }: Stage, count = 90, size = 0.13) {
  const bits = Array.from({ length: count }, () => ({ p: new THREE.Vector3(), v: new THREE.Vector3(), spin: 0, at: 0, life: 0, size: 0, fall: 4.5 }))
  const m = keep(new THREE.InstancedMesh(keep(new THREE.PlaneGeometry(size, size * 0.7)), keep(new THREE.MeshBasicMaterial({ color: '#ffffff', side: THREE.DoubleSide, toneMapped: false, fog: false })), count))
  m.frustumCulled = false
  const tint = new THREE.Color('#ffffff')
  for (let i = 0; i < count; i++) m.setColorAt(i, tint)
  scene.add(m)
  const o = new THREE.Object3D()
  let next = 0
  return {
    burst(now: number, p: THREE.Vector3 | readonly [number, number, number], n: number, speed: number, colours: readonly string[], life: number, { big = 1, up = 1, fall = 4.5 } = {}) {
      if (calm) return
      for (let k = 0; k < n; k++) {
        const i = next++ % count
        const a = Math.random() * Math.PI * 2
        const v = speed * (0.4 + Math.random() * 0.6)
        const b = bits[i]
        if (p instanceof THREE.Vector3) b.p.copy(p)
        else b.p.set(p[0], p[1], p[2])
        b.v.set(Math.cos(a) * v, speed * (0.3 + Math.random() * 0.8) * up, Math.sin(a) * v)
        Object.assign(b, { spin: Math.random() * 14, at: now, life: life * (0.6 + Math.random() * 0.4), size: big, fall })
        m.setColorAt(i, tint.set(colours[k % colours.length]))
      }
      m.instanceColor!.needsUpdate = true
    },
    /** true while any are in the air */
    step(now: number) {
      let any = false
      bits.forEach((b, i) => {
        const t = (now - b.at) / 1000
        const left = b.life ? 1 - (now - b.at) / b.life : 0
        if (left > 0) any = true
        o.position.copy(b.p).addScaledVector(b.v, t)
        o.position.y = Math.max(0.02, o.position.y - b.fall * t * t)
        o.rotation.set(b.spin * t, b.spin * t * 0.7, b.spin)
        o.scale.setScalar(left > 0 ? b.size * Math.min(1, left * 2) : 0)
        o.updateMatrix()
        m.setMatrixAt(i, o.matrix)
      })
      m.instanceMatrix.needsUpdate = true
      return any
    },
  }
}
export const PARTY = ['#ffc531', '#ff6f4a', '#4ac1a2', '#f0567f', '#fffaf0', '#7f9bff'] as const
