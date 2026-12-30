import { useLayoutEffect, useMemo, useRef, useState, type CSSProperties } from 'react'
import { place, useSteps, type Pictures } from '../../components/Pictures'
import { BALLS, FRAME_DT, OFF, POCKETS, R, guide, simulate, type Outcome, type Pos } from './physics'
import { FlatTable, TABLE_BOX, type FlatHandle } from './Table'
import type { Sink, Spot, View } from './ways'

/*
 * Pool in five moving pictures: the real table seen up close, and shots the real physics plays out, so
 * nothing here can happen that wouldn't in a match. Places are in table widths (physics.ts).
 */
interface Step {
  ms: number
  /** point the cue at this spot (the line shows the shot), gliding there from where it pointed */
  aim?: Spot
  /** point it so this ball goes to this pocket */
  sink?: [ball: number, pocket: number]
  /** draw the cue back this far, 0…1, gliding */
  power?: number
  /** strike at this power; the balls go on rolling through the steps after it */
  shoot?: number
  /** the white ball is dragged here */
  drag?: Spot
  /** choosing the 8's pocket: null is none yet */
  call?: number | null
  /** the balls that are yours, ringed */
  yours?: number[]
  turn?: string
  say?: { text: string; at: Spot; big?: boolean }
  tap?: Spot
  /** a finger resting on the table where it's aiming */
  finger?: boolean
  line?: number
}
interface Show {
  /** the part of the table on show: its left, top and width */
  view: [number, number, number]
  /** where each ball starts; 0 is the white one */
  balls: Record<number, [number, number]>
  /** where the cue points to begin with */
  aim: Spot
  who: Record<string, Spot>
  /** the power cue beside the table is on show */
  side?: boolean
  steps: Step[]
}
/** a step with everything worked out: where things are at its start, and where they've got to by its end */
interface Frame extends Step {
  pos: Pos
  from: { angle: number; power: number; cue: Spot }
  to: { angle: number; power: number; cue: Spot }
  /** the shot that's rolling, and how long after it was struck this step starts */
  roll?: { out: Outcome; since: number }
  /** the cue is out, lining up */
  lining: boolean
}

const cueOf = (p: Pos): Spot => ({ x: p[0], y: p[1] })
const angleTo = (a: Spot, b: Spot) => Math.atan2(b.y - a.y, b.x - a.x)
/** the way to point so the white ball sends `ball` into `pocket` */
function sinkAngle(p: Pos, ball: number, pocket: number) {
  const b = { x: p[ball * 2], y: p[ball * 2 + 1] }
  const away = angleTo(POCKETS[pocket], b)
  return angleTo(cueOf(p), { x: b.x + Math.cos(away) * 2 * R, y: b.y + Math.sin(away) * 2 * R })
}

function framesOf({ balls, aim, steps }: Show): Frame[] {
  let pos: Pos = Array.from({ length: BALLS * 2 }, () => OFF)
  for (const [n, [x, y]] of Object.entries(balls)) (pos[Number(n) * 2] = x), (pos[Number(n) * 2 + 1] = y)
  let now = { angle: angleTo(cueOf(pos), aim), power: 0, cue: cueOf(pos) }
  let roll: Frame['roll']
  return steps.map((s) => {
    if (s.shoot !== undefined) {
      const out = simulate(pos, { angle: now.angle, power: s.shoot, spin: 0 })
      roll = { out, since: 0 }
      const f: Frame = { ...s, pos, from: now, to: now, roll, lining: false }
      pos = out.end
      now = { ...now, power: 0, cue: cueOf(pos) }
      roll = { out, since: s.ms }
      return f
    }
    const lining = !!(s.aim || s.sink) || s.power !== undefined || !!s.finger || (!roll && !s.drag)
    if (lining || s.drag) roll = undefined
    const cue = s.drag ?? now.cue
    const to = { cue, power: s.power ?? now.power, angle: s.aim ? angleTo(cue, s.aim) : s.sink ? sinkAngle(pos, ...s.sink) : now.angle }
    const f: Frame = { ...s, pos, from: now, to, roll, lining }
    if (roll) roll = { ...roll, since: roll.since + s.ms }
    if (s.drag) pos = [cue.x, cue.y, ...pos.slice(2)]
    now = to
    return f
  })
}

/** the far end, with both its corner pockets */
const END: Show['view'] = [-0.087, -0.087, 1.174]
const LOW: Spot = { x: 0.13, y: 0.57 }

const AIM: Show = {
  view: END,
  who: { You: LOW },
  balls: { 0: [0.6, 0.5], 3: [0.3, 0.24], 12: [0.78, 0.2] },
  aim: { x: 0.95, y: 0.3 },
  steps: [
    { ms: 700, turn: 'You' },
    { ms: 1500, turn: 'You', finger: true, aim: { x: 0.5, y: 0.05 } },
    { ms: 800, turn: 'You', finger: true, sink: [3, 0] },
    { ms: 2000, turn: 'You', line: 1 },
    { ms: 900, turn: 'You', line: 1, shoot: 0.4 },
    { ms: 1700, turn: 'You', line: 1, say: { text: 'In!', at: { x: 0.2, y: 0.12 } } },
  ],
}

const SOFT: Spot = { x: 0.9, y: 0.36 }
const SHOOT: Show = {
  view: [0.1, -0.087, 1.174],
  side: true,
  who: { You: { x: 0.24, y: 0.57 } },
  balls: { 0: [0.42, 0.42], 2: [0.72, 0.21] },
  aim: { x: 0.7, y: 0.2 },
  steps: [
    { ms: 500, turn: 'You', sink: [2, 1] },
    { ms: 900, turn: 'You', power: 0.3 },
    { ms: 800, turn: 'You', say: { text: 'Soft', at: SOFT } },
    { ms: 700, turn: 'You', power: 0.95 },
    { ms: 900, turn: 'You', say: { text: 'Hard', at: SOFT } },
    { ms: 800, turn: 'You', power: 0, line: 1 },
    { ms: 1100, turn: 'You', say: { text: 'No shot', at: SOFT }, line: 1 },
    { ms: 800, turn: 'You', power: 0.45 },
    { ms: 1000, turn: 'You', shoot: 0.45 },
    { ms: 1600, turn: 'You' },
  ],
}

const KINDS: Show = {
  view: END,
  who: { You: LOW },
  balls: { 0: [0.42, 0.42], 5: [0.2, 0.2], 1: [0.82, 0.2], 6: [0.62, 0.1], 11: [0.4, 0.09], 14: [0.9, 0.5] },
  aim: { x: 0.2, y: 0.24 },
  steps: [
    { ms: 700, turn: 'You', sink: [5, 0] },
    { ms: 1200, turn: 'You', shoot: 0.36 },
    { ms: 1800, turn: 'You', yours: [1, 6], say: { text: 'You’re solids', at: { x: 0.5, y: 0.3 } } },
    { ms: 1100, turn: 'You', yours: [1, 6], say: { text: 'Go again', at: { x: 0.5, y: 0.3 } }, line: 1 },
    { ms: 900, turn: 'You', yours: [1, 6], sink: [1, 1], line: 1 },
    { ms: 1000, turn: 'You', yours: [1, 6], shoot: 0.4, line: 1 },
    { ms: 1700, turn: 'You', yours: [6], say: { text: 'And again', at: { x: 0.5, y: 0.3 } }, line: 1 },
  ],
}

const FOUL: Show = {
  view: END,
  who: { You: LOW, Ama: { x: 0.86, y: 0.57 } },
  balls: { 0: [0.5, 0.5], 4: [0.24, 0.14], 10: [0.58, 0.24], 13: [0.85, 0.16] },
  aim: { x: 0.55, y: 0.24 },
  steps: [
    { ms: 1100, turn: 'You', yours: [4] },
    { ms: 700, turn: 'You', yours: [4], shoot: 0.3 },
    { ms: 1600, turn: 'You', yours: [4], say: { text: 'Foul!', at: { x: 0.5, y: 0.36 }, big: true } },
    { ms: 700, turn: 'Ama', line: 1 },
    { ms: 1500, turn: 'Ama', drag: { x: 0.66, y: 0.34 }, line: 1 },
    { ms: 900, turn: 'Ama', sink: [13, 1], line: 1 },
    { ms: 900, turn: 'Ama', shoot: 0.35, line: 1 },
    { ms: 1500, turn: 'Ama', line: 1 },
  ],
}

const EIGHT: Show = {
  view: END,
  who: { You: LOW },
  balls: { 0: [0.6, 0.46], 8: [0.28, 0.2], 9: [0.8, 0.25] },
  aim: { x: 0.33, y: 0.1 },
  steps: [
    { ms: 1000, turn: 'You', yours: [8], call: null },
    { ms: 800, turn: 'You', yours: [8], call: 0, tap: { x: 0, y: 0 } },
    { ms: 900, turn: 'You', yours: [8], call: 0, sink: [8, 0] },
    { ms: 1000, turn: 'You', call: 0, shoot: 0.4 },
    { ms: 2300, turn: 'You', say: { text: 'You win!', at: { x: 0.5, y: 0.3 }, big: true } },
  ],
}

const SINK_S = 0.34
const ease = (u: number) => (u < 0.5 ? 2 * u * u : 1 - (2 - 2 * u) ** 2 / 2)

function Scene({ show, playing, onLine }: { show: Show; playing: boolean; onLine: (line: number) => void }) {
  const frames = useMemo(() => framesOf(show), [show])
  const t = useSteps(frames, playing, onLine)
  const f = frames[t.i]
  const table = useRef<FlatHandle>(null)
  /** how far through a gliding step it is */
  const [u, setU] = useState(0)

  useLayoutEffect(() => {
    const glides = f.from.angle !== f.to.angle || f.from.power !== f.to.power || f.from.cue !== f.to.cue
    const t0 = performance.now()
    let raf = 0
    const draw = (now: number) => {
      const ms = now - t0
      if (f.roll) {
        const { out, since } = f.roll
        const s = (since + ms) / 1000
        const k = Math.min(out.frames.length - 1, Math.floor(s / FRAME_DT))
        const sinks: Sink[] = out.events.flatMap((e) => (e.k === 'pot' && e.t <= s ? [{ ball: e.a, from: e, to: POCKETS[e.pocket], u: Math.min(1, (s - e.t) / SINK_S) }] : []))
        table.current?.balls(out.frames[k], sinks)
      }
      const at = glides ? ease(Math.min(1, ms / Math.min(700, f.ms * 0.75))) : 1
      setU(at)
      if (playing && (f.roll || at < 1)) raf = requestAnimationFrame(draw)
    }
    draw(t0)
    return () => cancelAnimationFrame(raf)
  }, [f, playing])

  const mix = (a: number, b: number) => a + (b - a) * u
  const cue = { x: mix(f.from.cue.x, f.to.cue.x), y: mix(f.from.cue.y, f.to.cue.y) }
  const angle = mix(f.from.angle, f.to.angle)
  const power = mix(f.from.power, f.to.power)
  const pos = f.drag ? [cue.x, cue.y, ...f.pos.slice(2)] : f.pos
  useLayoutEffect(() => {
    if (!f.roll) table.current?.balls(pos)
  })
  const view: View = {
    aim: f.lining || f.drag ? { cue, angle, power, guide: f.lining ? guide(pos, angle) : null } : null,
    inHand: f.drag ? 'anywhere' : null,
    calling: f.call !== undefined,
    call: f.call ?? null,
    yours: [],
  }
  const [vx, vy, w] = show.view
  const at = (s: Spot) => place(((s.x - vx) * 100) / w, ((s.y - vy) * 100) / w)
  /** a resting finger: on the table where it's pointing, on the white ball it's dragging */
  const finger = f.finger ? { x: cue.x + Math.cos(angle) * 0.33, y: cue.y + Math.sin(angle) * 0.33 } : f.drag && u < 1 ? cue : null
  const rest = f.roll ? f.roll.out.end : pos
  return (
    <div className="pshow pl-show" key={t.run} style={{ '--vx': vx - TABLE_BOX.x, '--vy': vy - TABLE_BOX.y, '--tw': TABLE_BOX.w, '--w': w } as CSSProperties}>
      <FlatTable ref={table} view={view} pos={pos} lying={false} />
      {!f.roll || f.roll.since > 0 ? f.yours?.map((n) => rest[n * 2] !== OFF && <span key={n} className="pl-show__ring" style={at({ x: rest[n * 2], y: rest[n * 2 + 1] })} />) : null}
      {show.side && (
        <span className="pl-show__side">
          <span className="poolm-power">
            <span className="poolm-power__ticks" />
            <span className="poolm-power__cue" style={{ translate: `0 ${power * 72}%` }} />
          </span>
          {power > 0.01 && <span className="pl-show__finger" style={{ top: `${14 + power * 58}%` }} />}
        </span>
      )}
      {finger && <span className="pl-show__finger" style={at(finger)} />}
      {Object.entries(show.who).map(([who, s]) => <span key={who} className={`pshow__who${f.turn === who ? ' is-turn' : ''}`} style={at(s)}>{who}</span>)}
      {f.say && <span key={f.say.text} className={`pshow__say${f.say.big ? ' pshow__say--big' : ''}`} style={at(f.say.at)}>{f.say.text}</span>}
      {f.tap && <span className="pshow__tap" style={at(f.tap)} />}
    </div>
  )
}

const scene = (show: Show) => (playing: boolean, onLine: (line: number) => void) => <Scene show={show} playing={playing} onLine={onLine} />

export const poolPictures: Pictures = {
  goal: 'Sink your seven balls, then the 8, to win.',
  list: [
    { title: 'Touch where you want to hit', lines: ['Slide your finger and the cue turns with it.', 'The lines show where both balls will go.'], scene: scene(AIM) },
    { title: 'Pull the cue down, let go', lines: ['A little is soft, all the way is hard.', 'Push it back up if you change your mind.'], scene: scene(SHOOT) },
    { title: 'Solids or stripes?', lines: ['The first kind you sink is yours to clear.', 'Sink one of yours and you go again.'], scene: scene(KINDS) },
    { title: 'Hit one of yours first', lines: ['Hit theirs, miss, or sink the white: foul.', 'Then they put the white ball anywhere.'], scene: scene(FOUL) },
    { title: 'Finish with the 8', lines: ['Tap a pocket, then sink the 8 in that one.', 'Too early or the wrong pocket, and you lose.'], scene: scene(EIGHT) },
  ],
}
