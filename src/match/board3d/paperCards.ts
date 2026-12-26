import * as THREE from 'three'
import type { Stage } from './stage'

/*
 * Paper cards for a 3D table: thin rounded cards cut from one painted sheet of faces, each with a shade painted
 * under it (cards in a pile lie too close for real shadows to show). Used by Uno; Spar has its own.
 */

export const W = 1.5
export const H = 2.1
const CORNER = 0.14
const SHADE = 0.24

/** a rounded card's outline, `grow` wider all round */
export function outline(grow = 0) {
  const w = W / 2 + grow
  const h = H / 2 + grow
  const r = CORNER + grow
  const s = new THREE.Shape()
  s.moveTo(-w + r, -h)
  s.lineTo(w - r, -h)
  s.absarc(w - r, -h + r, r, -Math.PI / 2, 0)
  s.lineTo(w, h - r)
  s.absarc(w - r, h - r, r, 0, Math.PI / 2)
  s.lineTo(-w + r, h)
  s.absarc(-w + r, h - r, r, Math.PI / 2, Math.PI)
  s.lineTo(-w, -h + r)
  s.absarc(-w + r, -h + r, r, Math.PI, Math.PI * 1.5)
  return s
}

/**
 * `paint(g, i)` draws face `i` in a box `cw` × `ch`; the last one is the back.
 * Cards lie in their own flat plane, face towards +z.
 */
export function paperCards(stage: Stage, count: number, cw: number, ch: number, fine: number, paint: (g: CanvasRenderingContext2D, i: number) => void) {
  const { keep, sheet, scene } = stage
  const COLS = 8
  const ROWS = Math.ceil(count / COLS)
  const { g, t } = sheet(COLS * cw * fine, ROWS * ch * fine)
  g.scale(fine, fine)
  for (let i = 0; i < count; i++) {
    g.save()
    g.translate((i % COLS) * cw, Math.floor(i / COLS) * ch)
    g.beginPath()
    g.rect(0, 0, cw, ch)
    g.clip()
    paint(g, i)
    g.restore()
  }
  const cut = new Map<number, THREE.BufferGeometry>()
  const face = (i: number) => {
    const had = cut.get(i)
    if (had) return had
    const geo = keep(new THREE.ShapeGeometry(outline(), 6))
    const p = geo.attributes.position
    const uv = geo.attributes.uv
    for (let k = 0; k < p.count; k++) uv.setXY(k, ((i % COLS) + p.getX(k) / W + 0.5) / COLS, 1 - (Math.floor(i / COLS) + 0.5 - p.getY(k) / H) / ROWS)
    cut.set(i, geo)
    return geo
  }
  const paper = keep(new THREE.MeshStandardMaterial({ map: t, roughness: 0.66 }))
  const backGeo = keep(face(count - 1).clone().rotateY(Math.PI))
  const shadeGeo = keep(new THREE.PlaneGeometry(W + SHADE * 2, H + SHADE * 2))
  const px = 128
  const dim = sheet((W + SHADE * 2) * px, (H + SHADE * 2) * px)
  dim.g.fillStyle = '#1d0f08'
  for (let i = 0; i < 14; i++) {
    const out = SHADE * px * (1 - i / 14) * 0.94
    dim.g.globalAlpha = 0.01 + 0.07 * (i / 14) ** 1.6
    dim.g.beginPath()
    dim.g.roundRect(SHADE * px - out, SHADE * px - out, W * px + out * 2, H * px + out * 2, CORNER * px + out)
    dim.g.fill()
  }
  const shade = keep(new THREE.MeshBasicMaterial({ map: dim.t, transparent: true, depthWrite: false }))

  /** a card showing face `i`, or its back on both sides */
  return (i: number | null) => {
    const card = new THREE.Group()
    const back = new THREE.Mesh(backGeo, paper)
    back.position.z = -0.007
    back.castShadow = true
    card.add(back)
    if (i !== null) {
      const front = new THREE.Mesh(face(i), paper)
      front.position.z = 0.007
      front.castShadow = front.receiveShadow = true
      const under = new THREE.Mesh(shadeGeo, shade)
      under.position.z = -0.011
      card.add(front, under)
    }
    scene.add(card)
    return card
  }
}
