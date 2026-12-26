/*
 * Throwback: a top-down arena, one boomerang each. Throw it and it flies out, bounces off walls and
 * comes back to you; while it's away you've nothing. One touch of the other's boomerang and you're out.
 * A yellow plate on the floor swaps which doors are shut, and a door shutting on you crushes you.
 *
 * Everything is in cell units (the arena is COLS × ROWS cells, y going down) and steps in fixed
 * 1/120 s ticks, so a round plays the same however fast the phone draws.
 */

export type Seat = 0 | 1
export const COLS = 11
export const ROWS = 15
export const DT = 1 / 120

/** player radius, speed, dash */
export const PR = 0.34
export const SPEED = 4.4
export const DASH_V = 13
export const DASH_T = 0.13
export const DASH_CD = 0.9
/** boomerang: radius, speed out and back, how long it flies out, how hard it turns home, how long before it falls */
export const BR = 0.2
export const B_OUT = 12
export const B_BACK = 12.5
export const OUT_T = 0.42
export const TURN = 7
export const LIFE = 3.4
/** how close you have to be to catch it or pick it up */
export const CATCH = 0.6
/** a door takes this long to slide shut (it crushes when it's all the way) */
export const DOOR_T = 0.22
/** a round with nobody out by now is a draw */
export const ROUND_MAX = 45

/*
 * The arenas: '#' wall, 'D' door (shut at the start), 'd' door (open at the start), 'S' plate,
 * 'A' / 'B' where you and the other start. Each is the same turned half round, so neither side is better.
 */
export interface Theme {
  /** the floor and its faint check */
  floor: string
  alt: string
  /** walls: the top and the face in front */
  top: string
  face: string
  /** fine lines on the floor (open door slots, grain) */
  line: string
}
export const THEMES: Record<string, Theme> = {
  paper: { floor: '#f3ead8', alt: '#ebdfc4', top: '#3b3546', face: '#121016', line: 'rgba(18,16,22,.3)' },
  slate: { floor: '#e7e7ec', alt: '#dcdce3', top: '#545a6b', face: '#262a36', line: 'rgba(18,16,22,.3)' },
  grass: { floor: '#e1eac6', alt: '#d4dfb6', top: '#4e7a3a', face: '#2a471d', line: 'rgba(30,50,20,.3)' },
  sand: { floor: '#f2e1bb', alt: '#e8d3a6', top: '#b5713a', face: '#6b3b17', line: 'rgba(80,40,10,.3)' },
  night: { floor: '#2b2836', alt: '#26232f', top: '#6e6596', face: '#3b3454', line: 'rgba(255,255,255,.22)' },
  lagoon: { floor: '#d9eded', alt: '#c9e3e3', top: '#2f7f88', face: '#154a50', line: 'rgba(10,50,55,.3)' },
  kente: { floor: '#f6e8c3', alt: '#eedca9', top: '#c4432c', face: '#6b1e11', line: 'rgba(90,30,10,.3)' },
}

export interface Arena {
  name: string
  theme: Theme
  rows: string[]
}

/**
 * An arena from its top half (rows 0–7): the bottom half is the top turned half round, with your
 * start (A) where theirs (B) is, so neither side is better. Row 7, the middle, must read the same
 * both ways.
 */
function turned(name: string, theme: Theme, top: string[]): Arena {
  const bottom = top
    .slice(0, 7)
    .reverse()
    .map((r) => [...r].reverse().join('').replace('B', 'A'))
  return { name, theme, rows: [...top, ...bottom] }
}

export const ARENAS: Arena[] = [
  {
    name: 'Yard',
    theme: THEMES.paper,
    rows: [
      '...........',
      '.........B.',
      '..##...##..',
      '....bbb....',
      '.#...#...#.',
      '.#.......#.',
      '....###....',
      'bb.......bb',
      '....###....',
      '.#.......#.',
      '.#...#...#.',
      '....bbb....',
      '..##...##..',
      '.A.........',
      '...........',
    ],
  },
  {
    name: 'Gate',
    theme: THEMES.slate,
    rows: [
      '...........',
      '.........B.',
      '...#...#...',
      '...#...#...',
      '......S....',
      '##.......##',
      '...........',
      '#D###d###D#',
      '...........',
      '##.......##',
      '....S......',
      '...#...#...',
      '...#...#...',
      '.A.........',
      '...........',
    ],
  },
  {
    name: 'Maze',
    theme: THEMES.grass,
    rows: [
      '...........',
      '.#####...B.',
      '.....#.....',
      '.###.#.###.',
      '.#.......#.',
      '.#.##D##.#.',
      '...#...#...',
      '##.d.S.d.##',
      '...#...#...',
      '.#.##D##.#.',
      '.#.......#.',
      '.###.#.###.',
      '.....#.....',
      '.A...#####.',
      '...........',
    ],
  },
  // open ground, single blocks scattered: long straight throws
  turned('Pillars', THEMES.sand, [
    '...........',
    '.........B.',
    '.#...#...#.',
    '...........',
    '...o...o...',
    '.#.......#.',
    '.....#.....',
    '..#.....#..',
  ]),
  // a walled ring with a plate inside: its doorways swap, so you can shut yourself in (or them)
  turned('Ring', THEMES.night, [
    '...........',
    '.........B.',
    '...........',
    '..#######..',
    '..#.....D..',
    '..#.....#..',
    '..d.....#..',
    '..#..S..#..',
  ]),
  // long walls in a zigzag: rows to run along, banks to throw off
  turned('Lanes', THEMES.lagoon, [
    '...........',
    '.........B.',
    '.######....',
    '........o..',
    '....######.',
    '...........',
    '.######....',
    '...........',
  ]),
  // a cross in the middle, its arms gated; the plates are in the far corners
  turned('Cross', THEMES.kente, [
    '...........',
    '.S.......B.',
    '...........',
    '.....#.....',
    '..#..#..#..',
    '.....#.....',
    '.....D.....',
    '.###d.d###.',
  ]),
  // four rooms in the middle, corridors round the ends
  turned('Rooms', THEMES.paper, [
    '...........',
    '.........B.',
    '...........',
    '###.###.###',
    '.b...#...b.',
    '.....#.....',
    '.....#.....',
    '##.#####.##',
  ]),
  // walls that run corner to corner: you can't slip between them, a boomerang glances off
  turned('Zigzag', THEMES.grass, [
    '...........',
    '.........B.',
    '.......#...',
    '......#....',
    '.##..#.....',
    '.........#.',
    '...#....#..',
    '....#.#....',
  ]),
  // two shutter walls across the arena: a plate on each side swaps which gaps are open
  turned('Shutters', THEMES.slate, [
    '...........',
    '.........B.',
    '...........',
    '#d#######D#',
    '...........',
    '....S......',
    '...........',
    '###D.#.D###',
  ]),
  // bushes everywhere: hide, sneak up, throw from cover (and give yourself away)
  turned('Garden', THEMES.slate, [
    '...........',
    '.bb......B.',
    '.bb..#..bb.',
    '.....#..bb.',
    '..##...b...',
    '..b........',
    'bbb..#..##.',
    '.bb..o..bb.',
  ]),
  // bumper posts all over: they fling a boomerang on faster, so throws come at you from odd angles
  turned('Pinball', THEMES.night, [
    '...........',
    '.........B.',
    '..o.....o..',
    '.....o.....',
    '.o...#...o.',
    '...o...o...',
    '.....#.....',
    '.o...o...o.',
  ]),
]

export interface Player {
  x: number
  y: number
  /** which way you face (radians), and which way you last moved */
  face: number
  alive: boolean
  armed: boolean
  /** dash time left, cooldown left, and its way */
  dash: number
  cd: number
  dashA: number
  /** standing on the plate (it only swaps again once you've stepped off) */
  onPlate: boolean
  /** how you went out, for the look */
  outAt?: number
  how?: 'hit' | 'crush'
  /** seen through a bush until then (a throw gives you away) */
  reveal: number
}

export type RangState = 'held' | 'out' | 'back' | 'down'
export interface Rang {
  x: number
  y: number
  vx: number
  vy: number
  t: number
  state: RangState
  onPlate: boolean
  /** how many times a bumper's flung it this throw (two at most) */
  kicks?: number
  /** counts throws, so Ops can tell one from the next */
  n: number
}

export interface Round {
  arena: number
  t: number
  /** the doors are swapped from how they started */
  flipped: boolean
  /** when they were last swapped */
  flipAt: number
  players: [Player, Player]
  rangs: [Rang, Rang]
  /** who won the round (-1 both out / time), once it's decided, and when */
  winner: Seat | -1 | null
  overAt: number
  /** a thing that happened this tick, for sounds: cleared by whoever reads it */
  events: string[]
  /** where each player last saw the other (the truth unless they're hiding in a bush) */
  seenAt: [{ x: number; y: number }, { x: number; y: number }]
  /** when each bumper (by "c,r") last flung a boomerang, for the flash */
  bumped: Record<string, number>
}

export interface Input {
  /** move, each between -1 and 1 */
  mx: number
  my: number
  /** throw this way (radians) this tick */
  throwA?: number
  dash?: boolean
}

export const cellAt = (a: number, c: number, r: number) => {
  if (c < 0 || r < 0 || c >= COLS || r >= ROWS) return '#'
  return ARENAS[a].rows[r][c]
}

/** a door that's shut right now (one sliding shut counts once it's all the way) */
export function doorShut(round: Round, ch: string) {
  const startShut = ch === 'D'
  const shut = startShut !== round.flipped
  if (!shut) return false
  // just swapped: it's still sliding
  return round.t - round.flipAt >= DOOR_T || round.flipAt < 0
}

export function solid(round: Round, c: number, r: number) {
  const ch = cellAt(round.arena, c, r)
  if (ch === '#') return true
  if (ch === 'D' || ch === 'd') return doorShut(round, ch)
  return false
}

/** a cell you can't walk or see straight through: a wall, a shut door, or a bumper post */
export function blocked(round: Round, c: number, r: number) {
  return solid(round, c, r) || cellAt(round.arena, c, r) === 'o'
}

/** bumper posts: this big, and they fling a boomerang on this much faster */
export const BUMP_R = 0.3
const BUMP_KICK = 1.4
const BUMP_MAX = 17

export const inBush = (round: Round, p: { x: number; y: number }) => cellAt(round.arena, Math.floor(p.x), Math.floor(p.y)) === 'b'
/** how close you have to be to see someone in a bush */
export const BUSH_SEE = 1.7

/** can `viewer` see player k? Not while k's in a bush, unless they're close or just threw */
export function seen(round: Round, viewer: Seat, k: Seat) {
  const p = round.players[k]
  if (viewer === k || !p.alive || !inBush(round, p)) return true
  const v = round.players[viewer]
  if (v.alive && Math.hypot(p.x - v.x, p.y - v.y) < BUSH_SEE) return true
  return round.t < p.reveal
}

function spawn(a: number, mark: string) {
  const rows = ARENAS[a].rows
  for (let r = 0; r < ROWS; r++) {
    const c = rows[r].indexOf(mark)
    if (c >= 0) return { x: c + 0.5, y: r + 0.5 }
  }
  return { x: 1.5, y: 1.5 }
}

export function freshRound(arena: number): Round {
  const mk = (mark: string, face: number): Player => ({ ...spawn(arena, mark), face, alive: true, armed: true, dash: 0, cd: 0, dashA: face, onPlate: false, reveal: 0 })
  const rang = (): Rang => ({ x: 0, y: 0, vx: 0, vy: 0, t: 0, state: 'held', onPlate: false, n: 0 })
  const a = spawn(arena, 'A')
  const b = spawn(arena, 'B')
  return {
    seenAt: [b, a],
    bumped: {},
    arena,
    t: 0,
    flipped: false,
    flipAt: -1,
    players: [mk('A', -Math.PI / 2), mk('B', Math.PI / 2)],
    rangs: [rang(), rang()],
    winner: null,
    overAt: 0,
    events: [],
  }
}

/**
 * Pushes a circle out of the walls it overlaps; returns the way it was pushed (0,0 if it wasn't).
 * Done twice so a corner (two walls) settles.
 */
export function pushOut(round: Round, p: { x: number; y: number }, r: number) {
  let nx = 0
  let ny = 0
  /** the bumper it touched, if any */
  let bump: string | null = null
  for (let pass = 0; pass < 2; pass++) {
    for (let cy = Math.floor(p.y - r); cy <= Math.floor(p.y + r); cy++)
      for (let cx = Math.floor(p.x - r); cx <= Math.floor(p.x + r); cx++) {
        if (!solid(round, cx, cy)) continue
        const qx = Math.max(cx, Math.min(cx + 1, p.x))
        const qy = Math.max(cy, Math.min(cy + 1, p.y))
        let dx = p.x - qx
        let dy = p.y - qy
        const d = Math.hypot(dx, dy)
        if (d >= r) continue
        if (d < 1e-6) {
          // the centre is inside the block: out the nearest side
          const sides = [p.x - cx, cx + 1 - p.x, p.y - cy, cy + 1 - p.y]
          const k = sides.indexOf(Math.min(...sides))
          dx = k === 0 ? -1 : k === 1 ? 1 : 0
          dy = k === 2 ? -1 : k === 3 ? 1 : 0
          p.x += dx * (sides[k] + r)
          p.y += dy * (sides[k] + r)
        } else {
          dx /= d
          dy /= d
          p.x += dx * (r - d)
          p.y += dy * (r - d)
        }
        nx += dx
        ny += dy
      }
    // bumper posts: round, so pushed straight out from the middle
    for (let cy = Math.floor(p.y - r - 0.5); cy <= Math.floor(p.y + r + 0.5); cy++)
      for (let cx = Math.floor(p.x - r - 0.5); cx <= Math.floor(p.x + r + 0.5); cx++) {
        if (cellAt(round.arena, cx, cy) !== 'o') continue
        let dx = p.x - (cx + 0.5)
        let dy = p.y - (cy + 0.5)
        const d = Math.hypot(dx, dy)
        if (d >= r + BUMP_R) continue
        dx = d > 1e-6 ? dx / d : 0
        dy = d > 1e-6 ? dy / d : -1
        p.x = cx + 0.5 + dx * (r + BUMP_R)
        p.y = cy + 0.5 + dy * (r + BUMP_R)
        nx += dx
        ny += dy
        bump = `${cx},${cy}`
      }
  }
  const m = Math.hypot(nx, ny)
  return m > 0 ? { nx: nx / m, ny: ny / m, bump } : null
}

/**
 * How many cells each cell is from a goal cell, walking round walls (-1: can't get there). Kept
 * per arena, door setting and goal, since a boomerang asks every tick.
 */
const fields = new Map<string, Int16Array>()
function fieldTo(round: Round, gc: number, gr: number) {
  const sliding = round.flipAt >= 0 && round.t - round.flipAt < DOOR_T
  const key = `${round.arena}:${round.flipped}:${sliding}:${gc}:${gr}`
  let f = fields.get(key)
  if (f) return f
  f = new Int16Array(COLS * ROWS).fill(-1)
  const q = [gr * COLS + gc]
  f[q[0]] = 0
  for (let h = 0; h < q.length; h++) {
    const i = q[h]
    const c = i % COLS
    const r = (i - c) / COLS
    for (const [dc, dr] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const nc = c + dc
      const nr = r + dr
      if (nc < 0 || nr < 0 || nc >= COLS || nr >= ROWS || blocked(round, nc, nr)) continue
      const k = nr * COLS + nc
      if (f[k] >= 0) continue
      f[k] = f[i] + 1
      q.push(k)
    }
  }
  if (fields.size > 400) fields.clear()
  fields.set(key, f)
  return f
}

/** the centre of the next cell on the way from a boomerang to its owner, round the walls */
function wayHome(round: Round, g: { x: number; y: number }, home: { x: number; y: number }) {
  const f = fieldTo(round, Math.floor(home.x), Math.floor(home.y))
  let c = Math.floor(g.x)
  let r = Math.floor(g.y)
  if (f[r * COLS + c] < 0) {
    // in a bumper's cell, beside its post: out into the open cell nearest home
    let out: { x: number; y: number } | null = null
    let bestV = 1e9
    for (const [dc, dr] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const nc = c + dc
      const nr = r + dr
      if (nc < 0 || nr < 0 || nc >= COLS || nr >= ROWS) continue
      const v = f[nr * COLS + nc]
      if (v >= 0 && v < bestV) {
        bestV = v
        out = { x: nc + 0.5, y: nr + 0.5 }
      }
    }
    return out
  }
  // a couple of cells ahead, as long as it can see them, so it cuts corners smoothly
  let best: { x: number; y: number } | null = null
  for (let n = 0; n < 3; n++) {
    let next: [number, number] | null = null
    for (const [dc, dr] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const nc = c + dc
      const nr = r + dr
      if (nc < 0 || nr < 0 || nc >= COLS || nr >= ROWS) continue
      const v = f[nr * COLS + nc]
      if (v >= 0 && v < f[r * COLS + c] && (!next || v < f[next[1] * COLS + next[0]])) next = [nc, nr]
    }
    if (!next) break
    ;[c, r] = next
    const p = { x: c + 0.5, y: r + 0.5 }
    if (n > 0 && !clearLine(round, g.x, g.y, p.x, p.y, BR)) break
    best = p
  }
  return best
}

/**
 * One tick of a flying boomerang: out, then turning home, bouncing off walls. `home` is where its
 * owner stands (null: nobody to come back to). Returns what it did, for the caller.
 */
export function flyRang(round: Round, g: Rang, home: { x: number; y: number } | null, dt: number): string | null {
  g.t += dt
  if (g.state === 'out' && g.t >= OUT_T) g.state = 'back'
  if (g.state === 'back') {
    if (!home || g.t >= LIFE) {
      g.state = 'down'
      g.vx = g.vy = 0
      return 'fell'
    }
    const near = Math.hypot(home.x - g.x, home.y - g.y)
    const sp = Math.min(B_BACK, Math.hypot(g.vx, g.vy) + 30 * dt)
    if (near < 1.4 && clearLine(round, g.x, g.y, home.x, home.y)) {
      // close in: straight to the hand (turning, it could circle you and never land)
      g.vx = ((home.x - g.x) / near) * sp
      g.vy = ((home.y - g.y) / near) * sp
    } else {
      // a wall between: head for the next open cell on the way round, turning hard
      let to = home
      let turnBy = TURN
      if (!clearLine(round, g.x, g.y, home.x, home.y, BR)) {
        const step = wayHome(round, g, home)
        if (step) {
          to = step
          turnBy = TURN * 3
        }
      }
      // turn toward it, no faster than turnBy radians a second (that's the boomerang's arc)
      const want = Math.atan2(to.y - g.y, to.x - g.x)
      const now = Math.atan2(g.vy, g.vx)
      let d = want - now
      while (d > Math.PI) d -= Math.PI * 2
      while (d < -Math.PI) d += Math.PI * 2
      const turn = turnBy * (near < 2.5 ? 2.5 : 1) * dt
      const a = now + Math.max(-turn, Math.min(turn, d))
      g.vx = Math.cos(a) * sp
      g.vy = Math.sin(a) * sp
    }
  }
  g.x += g.vx * dt
  g.y += g.vy * dt
  const n = pushOut(round, g, BR)
  if (n) {
    const dot = g.vx * n.nx + g.vy * n.ny
    if (dot < 0) {
      g.vx -= 2 * dot * n.nx
      g.vy -= 2 * dot * n.ny
      if (n.bump && g.state === 'out' && (g.kicks ?? 0) < 2) {
        g.kicks = (g.kicks ?? 0) + 1
        // a bumper flings it on, faster, and it flies out a little longer before it turns home
        const sp = Math.hypot(g.vx, g.vy)
        const to = Math.min(BUMP_MAX, sp * BUMP_KICK)
        g.vx *= to / sp
        g.vy *= to / sp
        g.state = 'out'
        g.t = Math.min(g.t, OUT_T - 0.2)
        return `bump:${n.bump}`
      }
      return 'bounce'
    }
  }
  return null
}

const plateUnder = (round: Round, x: number, y: number) => cellAt(round.arena, Math.floor(x), Math.floor(y)) === 'S'

function swapDoors(round: Round) {
  round.flipped = !round.flipped
  round.flipAt = round.t
  round.events.push('swap')
}

/** one tick of the round */
export function step(round: Round, inputs: [Input, Input]) {
  const dt = DT
  const wasT = round.t
  round.t += dt
  const live = round.winner === null

  // the players
  round.players.forEach((p, k) => {
    if (!p.alive) return
    const inp = live ? inputs[k] : { mx: 0, my: 0 }
    p.cd = Math.max(0, p.cd - dt)
    const m = Math.hypot(inp.mx, inp.my)
    const mx = m > 1 ? inp.mx / m : inp.mx
    const my = m > 1 ? inp.my / m : inp.my
    if (m > 0.15) p.face = Math.atan2(my, mx)
    if (inp.dash && p.cd <= 0 && p.dash <= 0) {
      p.dash = DASH_T
      p.cd = DASH_CD
      p.dashA = m > 0.15 ? Math.atan2(my, mx) : p.face
      round.events.push(`dash${k}`)
    }
    let vx = mx * SPEED
    let vy = my * SPEED
    if (p.dash > 0) {
      p.dash -= dt
      vx = Math.cos(p.dashA) * DASH_V
      vy = Math.sin(p.dashA) * DASH_V
    }
    p.x += vx * dt
    p.y += vy * dt
    pushOut(round, p, PR)
    // a throw
    const g = round.rangs[k]
    if (inp.throwA !== undefined && p.armed && g.state === 'held') {
      p.armed = false
      p.face = inp.throwA
      g.state = 'out'
      g.t = 0
      g.n++
      g.kicks = 0
      g.x = p.x + Math.cos(inp.throwA) * 0.3
      g.y = p.y + Math.sin(inp.throwA) * 0.3
      g.vx = Math.cos(inp.throwA) * B_OUT
      g.vy = Math.sin(inp.throwA) * B_OUT
      g.onPlate = plateUnder(round, g.x, g.y)
      pushOut(round, g, BR)
      // throwing from a bush gives you away for a moment
      p.reveal = round.t + 0.6
      round.events.push(`throw${k}`)
    }
    // stepping on the plate
    const on = plateUnder(round, p.x, p.y)
    if (on && !p.onPlate) swapDoors(round)
    p.onPlate = on
  })

  // the boomerangs
  round.rangs.forEach((g, k) => {
    const owner = round.players[k]
    if (g.state === 'held') {
      g.x = owner.x
      g.y = owner.y
      return
    }
    if (g.state === 'out' || g.state === 'back') {
      const did = flyRang(round, g, owner.alive ? owner : null, dt)
      if (did === 'bounce') round.events.push('bounce')
      else if (did?.startsWith('bump:')) {
        round.bumped[did.slice(5)] = round.t
        round.events.push('bump')
      }
      const on = plateUnder(round, g.x, g.y)
      if (on && !g.onPlate) swapDoors(round)
      g.onPlate = on
      // it hits the other
      const foe = round.players[1 - k]
      if (live && foe.alive && Math.hypot(foe.x - g.x, foe.y - g.y) < PR + BR) {
        foe.alive = false
        foe.outAt = round.t
        foe.how = 'hit'
        round.events.push(`hit${1 - k}`)
      }
    }
    // caught on the way back, or picked up off the floor
    if ((g.state === 'back' || g.state === 'down' || (g.state === 'out' && g.t > 0.25)) && owner.alive && Math.hypot(owner.x - g.x, owner.y - g.y) < CATCH) {
      g.state = 'held'
      owner.armed = true
      round.events.push(`catch${k}`)
    }
  })
  // two in the air meet: both fall
  const [a, b] = round.rangs
  const flying = (g: Rang) => g.state === 'out' || g.state === 'back'
  if (flying(a) && flying(b) && Math.hypot(a.x - b.x, a.y - b.y) < BR * 2.2) {
    a.state = b.state = 'down'
    a.vx = a.vy = b.vx = b.vy = 0
    round.events.push('clash')
  }

  // a door finishing sliding shut: anyone in its way is crushed, a boomerang lying there is pushed out
  if (round.flipAt >= 0 && wasT - round.flipAt < DOOR_T && round.t - round.flipAt >= DOOR_T) {
    round.players.forEach((p, k) => {
      if (!p.alive) return
      for (let cy = Math.floor(p.y - PR * 0.7); cy <= Math.floor(p.y + PR * 0.7); cy++)
        for (let cx = Math.floor(p.x - PR * 0.7); cx <= Math.floor(p.x + PR * 0.7); cx++) {
          const ch = cellAt(round.arena, cx, cy)
          if (p.alive && (ch === 'D' || ch === 'd') && doorShut(round, ch)) {
            p.alive = false
            p.outAt = round.t
            p.how = 'crush'
            round.events.push(`crush${k}`)
          }
        }
      if (p.alive) pushOut(round, p, PR)
    })
    for (const g of round.rangs) if (g.state !== 'held') pushOut(round, g, BR)
  }

  // what each can see of the other
  for (const v of [0, 1] as Seat[]) {
    const o = round.players[1 - v]
    if (seen(round, v, (1 - v) as Seat)) round.seenAt[v] = { x: o.x, y: o.y }
  }

  // decided?
  if (live) {
    const out = round.players.map((p) => !p.alive)
    if (out[0] || out[1]) {
      round.winner = out[0] && out[1] ? -1 : out[0] ? 1 : 0
      round.overAt = round.t
    } else if (round.t >= ROUND_MAX) {
      round.winner = -1
      round.overAt = round.t
    }
  }
}

/** is there a clear line between two points (nothing solid in the way)? */
export function clearLine(round: Round, x1: number, y1: number, x2: number, y2: number, pad = 0) {
  const d = Math.hypot(x2 - x1, y2 - y1)
  const n = Math.ceil(d / 0.15)
  for (let i = 1; i < n; i++) {
    const x = x1 + ((x2 - x1) * i) / n
    const y = y1 + ((y2 - y1) * i) / n
    if (blocked(round, Math.floor(x), Math.floor(y))) return false
    if (pad > 0) {
      const ox = (-(y2 - y1) / d) * pad
      const oy = ((x2 - x1) / d) * pad
      if (blocked(round, Math.floor(x + ox), Math.floor(y + oy)) || blocked(round, Math.floor(x - ox), Math.floor(y - oy))) return false
    }
  }
  return true
}

/** where a throw from (x, y) at angle a would go, for the aim line: points along its flight out */
export function throwPath(round: Round, x: number, y: number, a: number, secs = 0.7) {
  const g: Rang = { x: x + Math.cos(a) * 0.3, y: y + Math.sin(a) * 0.3, vx: Math.cos(a) * B_OUT, vy: Math.sin(a) * B_OUT, t: 0, state: 'out', onPlate: false, n: 0 }
  pushOut(round, g, BR)
  const pts = [{ x: g.x, y: g.y }]
  const home = { x, y }
  for (let i = 0; i < secs / DT; i++) {
    flyRang(round, g, home, DT)
    if (i % 3 === 2) pts.push({ x: g.x, y: g.y })
    if (g.state === 'down' || (g.state === 'back' && Math.hypot(g.x - x, g.y - y) < CATCH)) break
  }
  return pts
}
