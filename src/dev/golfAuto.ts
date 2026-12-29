// Dev-only: plays Mini Golf by dragging on the board, the way a finger would, for the browser tests:
//   (await import('/src/dev/golfAuto.ts')).auto([0])      which seats this page plays for
import { opsShot } from '../games/golf/bot'
import { holeById } from '../games/golf/holes'
import { simulate } from '../games/golf/physics'
import type { Live } from '../games/golf/rules'

type Hooks = { golf?: { live: Live; rolling: boolean; phase: () => number }; board3d?: { angleOf(x: number, y: number): number; roll(s: number, x: number, y: number): void; stats(): unknown } }
const w = window as unknown as Hooks & { golfLog?: string[]; golfOff?: boolean; golfBad?: string[] }
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms))

export async function auto(seats: number[], level: 'easy' | 'medium' | 'hard' = 'hard', pace = 250) {
  Element.prototype.setPointerCapture = () => {}
  w.golfLog = []
  w.golfBad = []
  w.golfOff = false
  let seen = 0
  while (!w.golfOff) {
    await sleep(pace)
    const g = w.golf
    if (!g) continue
    const s = g.live.shot
    if (s && !g.rolling && s.n !== seen) {
      seen = s.n
      // what this page's own maths makes of the shot, against what the shooter's page wrote down
      const out = simulate(holeById(g.live.holes[s.at]), s.from, s, false)
      const b = g.live.balls[s.by]
      if (s.at === g.live.at && !s.up && !s.holed && (out.end[0] !== b.x || out.end[1] !== b.y)) w.golfBad.push(`${s.n}: ${out.end} / ${b.x},${b.y}`)
      if (!!s.holed !== out.holed || !!s.wet !== out.wet) w.golfBad.push(`${s.n}: in or wet differs`)
      w.golfLog.push(`${s.n} ${g.live.holes[s.at]} ${s.by}${s.holed ? ' in' : s.wet ? ' wet' : ''} ${out.end}`)
    }
    if (g.live.result) break
    const board = document.querySelector('.golf-board')
    const hint = document.querySelector('.golf-hint')?.textContent ?? ''
    if (g.rolling || !board || !seats.includes(g.live.turn) || !/Drag back|shot/.test(hint)) continue
    const h = holeById(g.live.holes[g.live.at])
    const me = g.live.balls[g.live.turn]
    const shot = opsShot(h, [me.x, me.y], g.phase() + 0.1, level)
    // which way to pull on the screen for that
    let best = 0
    let off = 9
    for (let d = 0; d < 720; d++) {
      const a = (d / 360) * Math.PI
      const v = w.board3d && !document.querySelector('.golf-board--flat') ? w.board3d.angleOf(Math.cos(a), Math.sin(a)) : a
      const e = Math.abs(Math.atan2(Math.sin(v - shot.angle), Math.cos(v - shot.angle)))
      if (e < off) (off = e), (best = a)
    }
    const r = board.getBoundingClientRect()
    const [x, y] = [r.left + r.width / 2, r.top + r.height / 2]
    const far = 12 + shot.power * Math.min(150, Math.min(innerWidth, innerHeight) * 0.4)
    const send = (type: string, px: number, py: number) => board.dispatchEvent(new PointerEvent(type, { bubbles: true, pointerId: 1, clientX: px, clientY: py }))
    send('pointerdown', x, y)
    send('pointermove', x - Math.cos(best) * far, y - Math.sin(best) * far)
    await sleep(60)
    send('pointerup', x - Math.cos(best) * far, y - Math.sin(best) * far)
    await sleep(400)
  }
  return w.golfLog
}
