/*
 * The Peka Cup: a one-night football knockout for 4 or 8. Who's in, the draw, and one entry a match
 * live at cups/{code}; the matches themselves are ordinary football rooms (matches/football/{room}).
 * There's no server: whoever has the cup open works out what's next from the same facts, writes it
 * down once, and the database keeps the first answer (see database.rules.json).
 */

/** a player's id, or ops1–ops3 where Ops fills an empty place */
export type Who = string

export interface Entrant {
  name: string
  seat: number
  online: boolean
  at: number
  look?: string
  wear?: string
}

/** how a match was decided: played out, the other one left or never came, nobody was there, or Ops against Ops */
export type How = 'played' | 'walk' | 'toss' | 'ops'

export interface Tie {
  a: Who
  b: Who
  /** server time both players were known */
  at: number
  /** the football room it's played in, once somebody has pressed Play */
  room?: string
  /** decided: who goes through, the score in a and b's order, and how */
  w?: Who
  s?: [number, number]
  how?: How
}

export interface Cup {
  code: string
  hostId: string
  createdAt: number
  seats?: Record<string, string>
  players?: Record<string, Entrant>
  /** server time of the draw */
  drawnAt?: number
  /** the draw, top to bottom */
  slots?: Who[]
  ties?: Record<string, Tie>
}

export const MOST = 8
/** two people is a match, not a cup */
export const FEWEST = 3
/** someone who pressed Play waits this long for the other one, then goes through */
export const NO_SHOW_MS = 180_000
/** nobody pressed Play: one of them goes through after this long, so the cup never gets stuck */
export const NOBODY_MS = 300_000
/** a match nobody has been in for this long is called on the score */
export const DEAD_MS = 900_000
/** after this long the next goal wins */
export const GOLDEN_MS = 480_000

export const isOps = (id: Who) => id.startsWith('ops')
export const sizeFor = (people: number) => (people > 4 ? 8 : 4)
export const roundsIn = (size: number) => Math.log2(size)
export const tieId = (round: number, i: number) => `r${round}m${i}`
export const roundName = (round: number, rounds: number) => ['Final', 'Semi-final', 'Quarter-final'][rounds - 1 - round] ?? 'Match'

export function shuffle<T>(xs: T[], rand = Math.random): T[] {
  const out = [...xs]
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1))
    ;[out[i], out[j]] = [out[j], out[i]]
  }
  return out
}

/** The draw. Ops fills the empty places, never two of them in one first match (there are always enough people). */
export function drawCup(people: string[], rand = Math.random): Who[] {
  const size = sizeFor(people.length)
  const [...left] = shuffle(people, rand)
  const ops = Array.from({ length: size - people.length }, (_, i) => `ops${i + 1}`)
  // one person in every match first, then everyone else in the second places
  const firsts = left.splice(0, size / 2)
  const seconds = shuffle([...left, ...ops], rand)
  return firsts.flatMap((p, i) => (rand() < 0.5 ? [p, seconds[i]] : [seconds[i], p]))
}

/** Who plays in a match, as far as it's known. */
export function pairOf(cup: Cup, round: number, i: number): [Who | null, Who | null] {
  if (round === 0) return [cup.slots?.[i * 2] ?? null, cup.slots?.[i * 2 + 1] ?? null]
  return [cup.ties?.[tieId(round - 1, i * 2)]?.w ?? null, cup.ties?.[tieId(round - 1, i * 2 + 1)]?.w ?? null]
}

export interface Place {
  id: string
  round: number
  i: number
  pair: [Who | null, Who | null]
  tie?: Tie
}

/** The whole bracket, round by round. */
export function bracket(cup: Cup): Place[][] {
  const size = cup.slots?.length ?? 0
  if (!size) return []
  return Array.from({ length: roundsIn(size) }, (_, round) =>
    Array.from({ length: size / 2 ** (round + 1) }, (_, i) => ({ id: tieId(round, i), round, i, pair: pairOf(cup, round, i), tie: cup.ties?.[tieId(round, i)] })),
  )
}

export const finalOf = (cup: Cup) => bracket(cup).at(-1)?.[0]
export const championOf = (cup: Cup): Who | null => finalOf(cup)?.tie?.w ?? null
export const loserOf = (t: Tie): Who | null => (t.w ? (t.w === t.a ? t.b : t.a) : null)

/** The match I'm in now: both players known and not decided yet. */
export const myPlace = (cup: Cup, me: string) => bracket(cup).flat().find((p) => p.tie && !p.tie.w && (p.tie.a === me || p.tie.b === me))
/** I'm still in it (waiting on another match counts). */
export const stillInCup = (cup: Cup, me: string) => !!cup.slots?.includes(me) && !Object.values(cup.ties ?? {}).some((t) => loserOf(t) === me)
/** The match I went out in. */
export const outIn = (cup: Cup, me: string) => bracket(cup).flat().find((p) => p.tie && loserOf(p.tie) === me)

/** What the cup's own room of a match says, as far as deciding it goes. */
export interface Pitch {
  status?: string
  createdAt?: number
  leftBy?: string
  /** ids by seat */
  seats: [string | undefined, string | undefined]
  online: Record<string, boolean>
  scores?: { s0: number; s1: number }
  winner?: 0 | 1
}

export type Verdict = Required<Pick<Tie, 'w' | 's' | 'how'>>

/** a room's score in the match's own order; an Ops match has the person in seat 0 and nobody in seat 1 */
export function scoreOf(t: Tie, p: Pitch | null | undefined): [number, number] {
  const s: [number, number] = [p?.scores?.s0 ?? 0, p?.scores?.s1 ?? 0]
  return p?.seats[0] === t.b ? [s[1], s[0]] : s
}

/** Is this match decided, from what its room shows at `now` (server time)? */
export function judge(t: Tie, p: Pitch | null | undefined, now: number, toss = Math.random): Verdict | null {
  if (t.w) return null
  if (isOps(t.a) && isOps(t.b)) {
    const aWins = toss() < 0.5
    const other = Math.floor(toss() * 3)
    return { w: aWins ? t.a : t.b, s: aWins ? [3, other] : [other, 3], how: 'ops' }
  }
  const s = scoreOf(t, p)
  const other = (id: string | undefined) => (id === t.a ? t.b : t.a)
  if (p?.winner !== undefined) {
    const host = p.seats[0]
    return { w: p.winner === 0 && host ? host : other(host), s, how: 'played' }
  }
  if (p?.status === 'abandoned' && p.leftBy) return { w: other(p.leftBy), s, how: 'walk' }
  const nobody = !p || !Object.values(p.online).some(Boolean)
  if (!nobody) return null
  if ((!p || p.status === 'waiting') && now - t.at > NOBODY_MS) return { w: isOps(t.a) ? t.a : isOps(t.b) ? t.b : (p?.seats[0] ?? t.a), s: [0, 0], how: 'toss' }
  if (p?.status === 'playing' && now - t.at > DEAD_MS) return { w: s[1] > s[0] || (s[1] === s[0] && isOps(t.b)) ? t.b : t.a, s, how: 'toss' }
  return null
}
