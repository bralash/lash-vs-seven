import { useMemo } from 'react'
import { place, useSteps, type Pictures } from '../../components/Pictures'
import { PITS, sideOf, sow, sowPath } from './engine'

/*
 * Oware in four moving pictures. You're the bottom row, Ama the top. Each picture starts from a set position
 * and the real rules (engine.ts) play it on, one seed at a time.
 */
interface Step {
  ms?: number
  /** sow this pit of yours, seed by seed */
  sow?: number
  /** then take what that wins, pit by pit */
  take?: boolean
  /** a finger on this pit */
  tap?: number
  /** ringed pits, and ones that can't be played */
  ring?: number[]
  dim?: number[]
  say?: string
  big?: boolean
  line?: number
}
interface Show {
  /** 0–5 are yours, left to right; 6–11 Ama's, right to left */
  pits: number[]
  /** what each has already won: you, then Ama */
  stores: [number, number]
  steps: Step[]
}
interface Frame {
  ms: number
  line?: number
  say?: string
  big?: boolean
  tap?: number
  ring?: number[]
  dim?: number[]
  won?: boolean
  /** where every seed is: a pit, or a calabash (YOURS, HERS) */
  seeds: number[]
}

const YOURS = PITS
const HERS = PITS + 1
/** a pit's or a calabash's middle, in the picture */
const spot = (at: number): [number, number] => (at === YOURS ? [88, 56.5] : at === HERS ? [88, 7.5] : at < 6 ? [12 + at * 15.2, 41.5] : [12 + (11 - at) * 15.2, 22.5])
const SEED_MS = 430

function framesOf({ pits, stores, steps }: Show): Frame[] {
  let seeds = [...pits, ...stores].flatMap((n, at) => Array.from({ length: n }, () => at))
  const count = (at: number) => seeds.filter((s) => s === at).length
  /** the last seed of `from` goes to `to` */
  const move = (from: number, to: number) => {
    const k = seeds.lastIndexOf(from)
    seeds = seeds.map((s, i) => (i === k ? to : s))
  }
  let took: number[] = []
  return steps.flatMap(({ sow: pit, take, ms = 1000, ...s }): Frame[] => {
    const { say, big, line, dim } = s
    if (pit !== undefined) {
      took = sow(Array.from({ length: PITS }, (_, i) => count(i)), pit, 0).took
      return sowPath(pit, count(pit)).map((to, i, path) => {
        move(pit, to)
        const end = i === path.length - 1
        return { ms: end ? ms : SEED_MS, line, dim, ring: [to], say: end ? say : undefined, big, seeds }
      })
    }
    if (take)
      return took.flatMap((at) => {
        const n = count(at)
        const before: Frame = { ms, line, ring: [at], won: true, say: `Makes ${n}: take ${n === 1 ? 'it' : 'them'}`, seeds }
        for (let i = 0; i < n; i++) move(at, YOURS)
        return [before, { ms: 650, line, seeds }]
      })
    return [{ ...s, ms, seeds }]
  })
}

const START: Show = {
  pits: Array(PITS).fill(4),
  stores: [0, 0],
  steps: [
    { ms: 1100, ring: sideOf(0), say: 'Your six' },
    { ms: 800, tap: 3 },
    { sow: 3, line: 1, ms: 1000 },
    { ms: 900, line: 1 },
  ],
}

const TAKE: Show = {
  pits: [2, 0, 5, 1, 3, 1, 4, 1, 3, 5, 0, 4],
  stores: [9, 10],
  steps: [
    { ms: 900 },
    { ms: 700, tap: 4 },
    { sow: 4, ms: 700 },
    { take: true, ms: 1700, line: 1 },
    { ms: 1600, say: '+2', big: true, line: 1 },
  ],
}

const CHAIN: Show = {
  pits: [1, 3, 0, 2, 0, 4, 4, 1, 2, 1, 5, 0],
  stores: [11, 9],
  steps: [
    { ms: 800 },
    { ms: 700, tap: 5 },
    { sow: 5, ms: 600 },
    { take: true, ms: 1000 },
    { ms: 1500, ring: [6], say: 'Makes 5: stop', line: 1 },
    { ms: 1600, say: '+7', big: true, line: 1 },
  ],
}

const FEED: Show = {
  pits: [3, 1, 0, 2, 0, 4, 0, 0, 0, 0, 0, 0],
  stores: [20, 18],
  steps: [
    { ms: 1300, say: 'Ama has none' },
    { ms: 700, tap: 3, dim: [0, 1, 3] },
    { ms: 1600, dim: [0, 1, 3], say: 'Can’t reach her', line: 1 },
    { ms: 700, tap: 5, dim: [0, 1, 3] },
    { sow: 5, ms: 1700, dim: [0, 1, 3], say: 'Now she can play' },
  ],
}

/** the k-th seed's place round the middle of its pit: each keeps its own, however many there are */
const lie = (k: number): [number, number] => [Math.cos(k * 2.4) * 1.75 * Math.sqrt(k + 0.25), Math.sin(k * 2.4) * 1.75 * Math.sqrt(k + 0.25)]

function Scene({ show, playing, onLine }: { show: Show; playing: boolean; onLine: (line: number) => void }) {
  const frames = useMemo(() => framesOf(show), [show])
  const t = useSteps(frames, playing, onLine)
  const f = frames[t.i]
  const n = Array<number>(PITS + 2).fill(0)
  const lying = f.seeds.map((at) => {
    const [x, y] = spot(at)
    // a calabash heaps up: past a dozen they lie on the ones below
    const [dx, dy] = lie(n[at]++ % 12)
    return place(x + dx, y + dy)
  })
  return (
    <div className="pshow ow-show" key={t.run}>
      <span className="ow-show__board" />
      {n.map((count, at) => (
        <span key={at} className={`ow-show__pit${at >= PITS ? ' ow-show__pit--store' : ''}${f.ring?.includes(at) ? ' is-on' : ''}${f.won && f.ring?.includes(at) ? ' is-won' : ''}`} style={place(...spot(at))} data-n={count} />
      ))}
      {lying.map((at, i) => <span key={i} className={`ow-show__seed${f.dim?.includes(f.seeds[i]) ? ' is-dim' : ''}`} style={at} />)}
      {n.map((count, at) => {
        const [x, y] = spot(at)
        return <span key={at} className={`ow-show__n${at >= PITS ? ' ow-show__n--store' : ''}`} style={at >= PITS ? place(x - 10, y) : place(x + 5, y + 5)}>{count}</span>
      })}
      <span className="pshow__who is-turn" style={place(12, 56.5)}>You</span>
      <span className="pshow__who" style={place(12, 7.5)}>Ama</span>
      {f.say && <span key={f.say} className={`pshow__say${f.big ? ' pshow__say--big' : ''}`} style={place(47, 56.5)}>{f.say}</span>}
      {f.tap !== undefined && <span className="pshow__tap" style={place(...spot(f.tap))} />}
    </div>
  )
}

const scene = (show: Show) => (playing: boolean, onLine: (line: number) => void) => <Scene show={show} playing={playing} onLine={onLine} />

export const owarePictures: Pictures = {
  goal: 'First to win 25 seeds wins the game.',
  list: [
    { title: 'Tap a pit in your row', lines: ['The row nearest you is yours.', 'Its seeds drop one by one, round the board.'], scene: scene(START) },
    { title: 'Make 2 or 3 to win seeds', lines: ['Your last seed must land in their row.', 'If that pit now has 2 or 3, you take them.'], scene: scene(TAKE) },
    { title: 'Then check the pit before', lines: ['If it has 2 or 3 as well, take those too.', 'Stop at any other number, or at your row.'], scene: scene(CHAIN) },
    { title: 'Don’t leave them empty', lines: ['If their row is empty, you must send seeds.', 'Pits that can’t reach them can’t be played.'], scene: scene(FEED) },
  ],
}
