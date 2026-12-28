/**
 * The head-to-head record: you vs one person, all-time, kept on this device. Both players' devices
 * record the same finished matches, so their records agree without any shared storage. For someone signed in on several
 * devices it's what each one counted, added up (lib/kept.ts): `own` is this device's part, `read` all of them.
 * See docs/rivalry-plan.md.
 */

import type { Wear } from '../components/faces/wardrobe'
import type { OpsStyle } from '../components/OpsFace'
import { nowId, otherParts, rawParts, rawSame } from '../lib/kept'
import { load, save } from '../lib/storage'

export type Outcome = 'win' | 'loss' | 'draw'
export interface Tally {
  w: number
  l: number
  d: number
}
export interface Rival {
  /** the opponent's latest name (online) — pass & play keys carry both names instead */
  name: string
  total: Tally
  byGame: Record<string, Tally>
  /** current run of wins; draws end it */
  streak: { who: 'me' | 'them'; n: number } | null
  updatedAt: number
  /** the game you last played together (missing on records from before it was kept) */
  last?: string
  /** feats earned against each other, by feat id: how many matches each side earned it in */
  feats?: Record<string, FeatTally>
  /** online: the character they had on last time, and its clothes (missing on older records) */
  look?: OpsStyle
  wear?: Wear
}
export interface FeatTally {
  me: number
  them: number
}
/**
 * The record of a group of three or four who play together: how many matches each has won. Kept
 * as one record for the whole group rather than a head-to-head with each of them.
 */
export interface Group {
  /** everyone in it (uid online, the name in lower case in pass & play) → their latest name */
  members: Record<string, string>
  /** online: which member is you (your uid), so lists can say "You" */
  you?: string
  played: number
  /** matches won, by member; a match level at the top is played but won by nobody */
  wins: Record<string, number>
  byGame: Record<string, { played: number; wins: Record<string, number> }>
  /** current run of wins by one member */
  streak: { who: string; n: number } | null
  updatedAt: number
  last?: string
  /** online: each member's character last time */
  looks?: Record<string, OpsStyle>
}
interface Store {
  rivals: Record<string, Rival>
  groups: Record<string, Group>
  /** finished matches already counted, newest last */
  seen: string[]
  /** how the latest ones were counted, by match id, so one that two of your devices both counted can be taken back once */
  how?: Record<string, How>
}
/** k: the record it went to. A rival's: o which way it went, and each side's feats. A group's: v who won. */
interface How {
  k: string
  g: string
  o?: keyof Tally
  me?: string[]
  them?: string[]
  v?: string | null
}

const KEY = 'lvs_rivals'
const SEEN_MAX = 200
const HOW_MAX = 60
const noted = (s: Store, id: string, h: How) => Object.fromEntries([...Object.entries(s.how ?? {}), [id, h] as const].slice(-HOW_MAX))

const whole = (s: Partial<Store>): Store => ({ rivals: s.rivals ?? {}, groups: s.groups ?? {}, seen: s.seen ?? [], how: s.how ?? {} })
function own(): Store {
  try {
    return whole(JSON.parse(load(KEY) ?? '{}') as Partial<Store>)
  } catch {
    return whole({})
  }
}
const write = (s: Store) => save(KEY, JSON.stringify(s))

let added: { from: string; all: Store } | null = null
/** Everything, whichever device it was played on, with people who have changed id under the one they have now. */
function read(): Store {
  const from = [load(KEY), rawParts(), rawSame()].join('\n')
  if (added?.from !== from) added = { from, all: addUp([own(), ...otherParts<Store>('r').map(whole)]) }
  return { rivals: { ...added.all.rivals }, groups: { ...added.all.groups }, seen: added.all.seen }
}

const plus = (a: Tally, b: Tally): Tally => ({ w: a.w + b.w, l: a.l + b.l, d: a.d + b.d })
const sums = (a: Record<string, number>, b: Record<string, number>) => {
  const out = { ...a }
  for (const [k, n] of Object.entries(b)) out[k] = (out[k] ?? 0) + n
  return out
}
function addRival(a: Rival, b: Rival): Rival {
  const [late, early] = a.updatedAt >= b.updatedAt ? [a, b] : [b, a]
  const byGame = { ...a.byGame }
  for (const [g, t] of Object.entries(b.byGame)) byGame[g] = byGame[g] ? plus(byGame[g], t) : t
  const feats = { ...a.feats }
  for (const [id, t] of Object.entries(b.feats ?? {})) feats[id] = { me: (feats[id]?.me ?? 0) + t.me, them: (feats[id]?.them ?? 0) + t.them }
  return { ...early, ...late, total: plus(a.total, b.total), byGame, ...(Object.keys(feats).length ? { feats } : {}) }
}
function addGroup(a: Group, b: Group): Group {
  const [late, early] = a.updatedAt >= b.updatedAt ? [a, b] : [b, a]
  const byGame = { ...a.byGame }
  for (const [g, t] of Object.entries(b.byGame)) byGame[g] = byGame[g] ? { played: byGame[g].played + t.played, wins: sums(byGame[g].wins, t.wins) } : t
  return { ...early, ...late, members: { ...early.members, ...late.members }, played: a.played + b.played, wins: sums(a.wins, b.wins), byGame }
}
/** a group whose members' ids are today's; null when two of them turned out to be one person */
function today(key: string, g: Group): [string, Group] | null {
  if (!key.startsWith('group:')) return [key, g]
  const ids = Object.keys(g.members)
  if (ids.every((id) => nowId(id) === id)) return [key, g]
  if (new Set(ids.map(nowId)).size < ids.length) return null
  const as = <T,>(o: Record<string, T>) => Object.fromEntries(Object.entries(o).map(([id, v]) => [nowId(id), v]))
  const next: Group = { ...g, members: as(g.members), ...(g.you ? { you: nowId(g.you) } : {}), wins: as(g.wins), byGame: Object.fromEntries(Object.entries(g.byGame).map(([k, t]) => [k, { ...t, wins: as(t.wins) }])), streak: g.streak && { ...g.streak, who: nowId(g.streak.who) }, ...(g.looks ? { looks: as(g.looks) } : {}) }
  return [groupKey(Object.keys(next.members), false), next]
}
/** The parts, with any match counted in more than one of them left in only the first. */
function once(parts: Store[]): Store[] {
  const counted = new Set<string>()
  return parts.map((p) => {
    const again = Object.entries(p.how ?? {}).filter(([id]) => counted.has(id))
    for (const id of Object.keys(p.how ?? {})) counted.add(id)
    if (!again.length) return p
    const { rivals, groups } = structuredClone({ rivals: p.rivals, groups: p.groups })
    for (const [, h] of again) {
      const r = rivals[h.k]
      const g = groups[h.k]
      if (r && h.o) {
        for (const t of [r.total, r.byGame[h.g]]) if (t) t[h.o] = Math.max(0, t[h.o] - 1)
        for (const side of ['me', 'them'] as const) for (const id of h[side] ?? []) if (r.feats?.[id]) r.feats[id][side] = Math.max(0, r.feats[id][side] - 1)
        if (!(r.total.w + r.total.l + r.total.d)) delete rivals[h.k]
      } else if (g) {
        for (const t of [g, g.byGame[h.g]]) {
          if (!t) continue
          t.played = Math.max(0, t.played - 1)
          if (h.v && t.wins[h.v]) t.wins[h.v]--
        }
        if (!g.played) delete groups[h.k]
      }
    }
    return { ...p, rivals, groups }
  })
}
function addUp(each: Store[]): Store {
  const parts = once(each)
  const all: Store = { rivals: {}, groups: {}, seen: [...new Set(parts.flatMap((p) => p.seen))] }
  // a match between two of your own devices, from when they were two players, is nobody's record
  const me = new Set(parts.flatMap((p) => Object.values(p.groups).flatMap((g) => (g.you ? [nowId(g.you)] : []))))
  if (ME.id) me.add(nowId(ME.id))
  for (const p of parts) {
    for (const [k, r] of Object.entries(p.rivals)) {
      const key = nowId(k)
      if (me.has(key)) continue
      all.rivals[key] = all.rivals[key] ? addRival(all.rivals[key], r) : r
    }
    for (const [k, g] of Object.entries(p.groups)) {
      const t = today(k, g)
      if (t) all.groups[t[0]] = all.groups[t[0]] ? addGroup(all.groups[t[0]], t[1]) : t[1]
    }
  }
  return all
}
/** my own id, once it's known (account.ts) */
const ME: { id: string | null } = { id: null }
export function thisIsMe(id: string) {
  if (ME.id === id) return
  ME.id = id
  added = null
}
/** The ids of everyone in the record, to ask whether they've changed. */
export function knownIds(): string[] {
  const { rivals, groups } = read()
  return [...new Set([...Object.keys(rivals).filter((k) => !k.startsWith('local:')), ...Object.entries(groups).flatMap(([k, g]) => (k.startsWith('group:') ? Object.keys(g.members) : []))])].filter((id) => id !== ME.id)
}

const empty = (): Tally => ({ w: 0, l: 0, d: 0 })
const FIELD = { win: 'w', loss: 'l', draw: 'd' } as const
const bump = (t: Tally, o: Outcome): Tally => ({ ...t, [FIELD[o]]: t[FIELD[o]] + 1 })

/** Pass & play has no uids: the pair of names is the rival. Sorted, so swapping seats is the same pair. */
export function localKey(names: [string, string]) {
  const [a, b] = [...names].map((n) => n.trim().toLowerCase()).sort()
  return `local:${a}|${b}`
}

/**
 * Count one finished match (from "my" side — in pass & play, the side of the name that sorts first),
 * with the feats each side earned in it. Safe to call repeatedly: a matchId already counted is ignored.
 * Returns the rival's record either way.
 */
export function recordResult(r: {
  game: string
  key: string
  name: string
  outcome: Outcome
  matchId: string
  feats?: { me: string[]; them: string[] }
  look?: OpsStyle
  wear?: Wear
}): Rival {
  const all = read()
  const known = all.rivals[r.key]
  if (all.seen.includes(r.matchId) && known) return known

  // counted on this device's part; a run of wins goes on from wherever the last match was played
  const s = own()
  const base: Rival = s.rivals[r.key] ?? { name: r.name, total: empty(), byGame: {}, streak: null, updatedAt: 0 }
  const who = r.outcome === 'win' ? 'me' : r.outcome === 'loss' ? 'them' : null
  const feats = { ...base.feats }
  for (const side of ['me', 'them'] as const)
    for (const id of r.feats?.[side] ?? []) {
      const t = feats[id] ?? { me: 0, them: 0 }
      feats[id] = { ...t, [side]: t[side] + 1 }
    }
  const next: Rival = {
    name: r.name,
    total: bump(base.total, r.outcome),
    byGame: { ...base.byGame, [r.game]: bump(base.byGame[r.game] ?? empty(), r.outcome) },
    streak: who ? { who, n: known?.streak?.who === who ? known.streak.n + 1 : 1 } : null,
    updatedAt: Date.now(),
    last: r.game,
    ...(Object.keys(feats).length ? { feats } : {}),
    ...(r.look ? { look: r.look, wear: r.wear ?? [] } : {}),
  }
  s.rivals[r.key] = next
  s.how = noted(s, r.matchId, { k: r.key, g: r.game, o: FIELD[r.outcome], ...(r.feats?.me.length ? { me: r.feats.me } : {}), ...(r.feats?.them.length ? { them: r.feats.them } : {}) })
  s.seen = [...s.seen, r.matchId].slice(-SEEN_MAX)
  write(s)
  return read().rivals[r.key] ?? next
}

/** Flip a record to the other side's point of view (pass & play, when seat 1's name sorts first). */
export function flip(r: Rival): Rival {
  const f = (t: Tally): Tally => ({ w: t.l, l: t.w, d: t.d })
  return {
    ...r,
    total: f(r.total),
    byGame: Object.fromEntries(Object.entries(r.byGame).map(([g, t]) => [g, f(t)])),
    streak: r.streak && { who: r.streak.who === 'me' ? 'them' : 'me', n: r.streak.n },
    feats: r.feats && Object.fromEntries(Object.entries(r.feats).map(([id, t]) => [id, { me: t.them, them: t.me }])),
  }
}

/**
 * The lines shown on Results. `me` is "You" online, or player 1's name in pass & play; `them` the other name.
 * e.g. "You lead Seven 7–5 all-time" · "Seven leads 5–3 all-time" · "All square at 4–4"
 */
export function describe(r: Rival, me: string, them: string, gameName: (slug: string) => string) {
  const { w, l, d } = r.total
  const you = me === 'You'
  const drawn = d ? ` (${d} drawn)` : ''
  const line =
    w === l
      ? you
        ? `All square with ${them} at ${w}–${l}${drawn}`
        : `${me} and ${them} are all square at ${w}–${l}${drawn}`
      : w > l
        ? `${me} ${you ? 'lead' : 'leads'} ${them} ${w}–${l} all-time${drawn}`
        : `${them} leads ${you ? 'you' : me} ${l}–${w} all-time${drawn}`

  const s = r.streak
  const streak = s && s.n >= 2 ? `${s.who === 'me' ? me : them} ${s.who === 'me' && you ? 'have' : 'has'} won ${s.n} in a row` : null

  const games = Object.entries(r.byGame).sort((a, b) => b[1].w + b[1].l + b[1].d - (a[1].w + a[1].l + a[1].d))
  const split = games.length > 1 ? games.map(([g, t]) => `${gameName(g)} ${t.w}–${t.l}`).join(' · ') : null

  return { line, streak, split }
}

/** Everyone you've played, most recent first, with their storage key. */
export function listRivals(): (Rival & { key: string })[] {
  return Object.entries(read().rivals)
    .map(([key, r]) => ({ ...r, key }))
    .sort((a, b) => b.updatedAt - a.updatedAt)
}

/** The game to offer a rematch in: the last one played, else the most played. */
export function lastGame(r: Rival): string | undefined {
  if (r.last) return r.last
  const played = (t: Tally) => t.w + t.l + t.d
  return Object.entries(r.byGame).sort((a, b) => played(b[1]) - played(a[1]))[0]?.[0]
}

/* ── Groups of three or four ─────────────────────────────────────────── */

/** A group's key: its members, sorted, so the same people always land on the same record. */
export const groupKey = (members: string[], local: boolean) => `${local ? 'localgroup' : 'group'}:${[...members].sort().join('|')}`

/** Count one finished match for a group. `winner` is the winning member's key, or null when level at the top. */
export function recordGroup(r: { game: string; key: string; members: Record<string, string>; you?: string; winner: string | null; matchId: string; looks?: Record<string, OpsStyle> }): Group {
  const all = read()
  const known = all.groups[r.key]
  if (all.seen.includes(r.matchId) && known) return known
  const s = own()
  const base: Group = s.groups[r.key] ?? { members: r.members, played: 0, wins: {}, byGame: {}, streak: null, updatedAt: 0 }
  const add = (w: Record<string, number>) => (r.winner ? { ...w, [r.winner]: (w[r.winner] ?? 0) + 1 } : w)
  const g = base.byGame[r.game] ?? { played: 0, wins: {} }
  const next: Group = {
    members: { ...base.members, ...r.members },
    ...(r.you ? { you: r.you } : {}),
    played: base.played + 1,
    wins: add(base.wins),
    byGame: { ...base.byGame, [r.game]: { played: g.played + 1, wins: add(g.wins) } },
    streak: r.winner ? { who: r.winner, n: known?.streak?.who === r.winner ? known.streak.n + 1 : 1 } : null,
    updatedAt: Date.now(),
    last: r.game,
    ...(r.looks ? { looks: { ...base.looks, ...r.looks } } : {}),
  }
  s.groups[r.key] = next
  s.how = noted(s, r.matchId, { k: r.key, g: r.game, v: r.winner })
  s.seen = [...s.seen, r.matchId].slice(-SEEN_MAX)
  write(s)
  return read().groups[r.key] ?? next
}

/** Members by wins, most first: [key, name, wins]. `you` (online: your uid) is named "You". */
export function standings(wins: Record<string, number>, members: Record<string, string>, you?: string): [string, string, number][] {
  return Object.entries(members)
    .map(([k, n]) => [k, k === you ? 'You' : n, wins[k] ?? 0] as [string, string, number])
    .sort((a, b) => b[2] - a[2] || a[1].localeCompare(b[1]))
}

/** "Seven leads the group" · "Seven and You share the lead" · "All square" */
export function groupLead(table: [string, string, number][]): string {
  const top = table[0]?.[2] ?? 0
  const leaders = table.filter((t) => t[2] === top).map((t) => t[1])
  if (!top || leaders.length === table.length) return 'All square'
  if (leaders.length === 1) return `${leaders[0]} ${leaders[0] === 'You' ? 'lead' : 'leads'} the group`
  return `${leaders.slice(0, -1).join(', ')} and ${leaders.at(-1)} share the lead`
}

/** "Seven 3 · You 2 · Esi 1" */
export const standingLine = (table: [string, string, number][]) => table.map(([, n, w]) => `${n} ${w}`).join(' · ')

/** Every group you've finished a match with, most recent first, with their storage key. */
export function listGroups(): (Group & { key: string })[] {
  return Object.entries(read().groups)
    .map(([key, g]) => ({ ...g, key }))
    .sort((a, b) => b.updatedAt - a.updatedAt)
}
