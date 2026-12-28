import { useSyncExternalStore } from 'react'
import type { OpsStyle } from '../components/OpsFace'
import { nowId, onKept, otherParts } from '../lib/kept'
import { load, save } from '../lib/storage'
import { listRivals, type Rival } from './rivalry'

/*
 * The cards you win by playing: which there are, how far along each one is, and which are still waiting
 * to be opened. Matches with people are already counted in the rivals record (rivalry.ts), so those counts
 * are read from it, old matches included; only what it doesn't keep is stored here: games against Ops,
 * wins by character, finished mission weeks and special days. Kept on this device, like the record itself,
 * and added up with your other devices' the same way (lib/kept.ts): `own` is this one's part, `read` all of them.
 *
 * The pictures (src/cards) are heavy, so they load only when a card is shown.
 */

export type Level = 'none' | 'paper' | 'kente' | 'gold'
const RANK: Record<Level, number> = { none: 0, paper: 1, kente: 2, gold: 3 }

/** how a card was first won */
export interface First {
  /** when (0: before cards were kept) */
  at: number
  /** against whom */
  who?: string
  /** a number worth telling: moves, seeds */
  n?: number
  /** the final score, mine first */
  score?: [number, number]
}
export interface CardState {
  id: string
  /** how many times so far */
  n: number
  /** how many it takes to find it */
  need: number
  steps: [kente: number, gold: number]
  level: Level
  /** the level it was last opened at: lower than `level` means it's waiting */
  opened: Level
  first?: First
  /** a rival's card: their record */
  rival?: Rival & { key: string }
}

interface Store {
  /** matches already counted here */
  seen: string[]
  /** the latest wins, by match id, and who I wore: two of your devices may both have counted one */
  wore?: Record<string, OpsStyle>
  /** games against Ops, by game: played and won */
  ops: Record<string, { p: number; w: number }>
  /** matches won wearing each character */
  crew: Partial<Record<OpsStyle, number>>
  /** mission weeks finished */
  weeks: number[]
  /** years a match was played on 6 March */
  march: number[]
  first: Record<string, First>
  opened: Record<string, Level>
}

const KEY = 'lvs_cards'
const SEEN_MAX = 200
/** a game against Ops, or a win in character, has to last this long to count (as in chips.ts) */
const MIN_MATCH_MS = 20_000

/* ── the rules ── */

interface Sources {
  s: Store
  rivals: (Rival & { key: string })[]
  /** people only: pass & play has no "you" */
  online: (Rival & { key: string })[]
}
interface Rule {
  id: string
  need: number
  steps: [number, number]
  count: (x: Sources) => number
}
const sum = (list: number[]) => list.reduce((a, b) => a + b, 0)
const moment = (feat: string): Rule => ({ id: feat, need: 1, steps: [5, 25], count: ({ online }) => sum(online.map((r) => r.feats?.[feat]?.me ?? 0)) })
const place = (game: string): Rule => ({ id: `place:${game}`, need: 3, steps: [15, 50], count: ({ s, online }) => sum(online.map((r) => r.byGame[game]?.w ?? 0)) + (s.ops[game]?.w ?? 0) })
/** pass & play counts here: you were certainly playing */
const played = ({ s, rivals }: Sources, game: string) => sum(rivals.map(({ byGame: { [game]: t } }) => (t ? t.w + t.l + t.d : 0))) + (s.ops[game]?.p ?? 0)
const thing = (game: string): Rule => ({ id: `thing:${game}`, need: 10, steps: [50, 150], count: (x) => played(x, game) })
const crew = (look: OpsStyle): Rule => ({ id: `crew:${look}`, need: 5, steps: [25, 100], count: ({ s }) => s.crew[look] ?? 0 })

/** the games with cards so far */
export const CARD_GAMES = ['battleship', 'connect4', 'oware', 'checkers', 'chess']
const RULES: Rule[] = [
  ...['connect4:quick', 'connect4:lastslot', 'chess:quick', 'chess:queenless', 'oware:haul', 'oware:nailbiter', 'checkers:shutout', 'checkers:triple', 'battleship:untouched', 'battleship:wire'].map(moment),
  ...CARD_GAMES.map(place),
  ...CARD_GAMES.map(thing),
  { id: 'ghana:trotro', need: 1, steps: [5, 20], count: ({ s }) => s.weeks.length },
  { id: 'ghana:fanice', need: 4, steps: [10, 30], count: ({ s }) => s.weeks.length },
  { id: 'ghana:loom', need: 1, steps: [5, 25], count: (x) => Math.min(...CARD_GAMES.map((g) => played(x, g))) },
  { id: 'ghana:gate', need: 1, steps: [2, 5], count: ({ s }) => s.march.length },
  ...(['queen', 'bot', 'cyclops', 'die', 'prime'] as OpsStyle[]).map(crew),
]
const RIVAL_STEPS: [number, number] = [10, 50]
/** how many there are to find, everybody's rival cards counted as one */
export const CARDS_IN_ALL = RULES.length + 1

const levelOf = (n: number, need: number, [kente, gold]: [number, number]): Level => (n < need ? 'none' : n >= gold ? 'gold' : n >= kente ? 'kente' : 'paper')

function statesOf(s: Store): CardState[] {
  const rivals = listRivals()
  const online = rivals.filter((r) => !r.key.startsWith('local:'))
  const x: Sources = { s, rivals, online }
  const state = (id: string, n: number, need: number, steps: [number, number], rival?: CardState['rival']): CardState => ({ id, n, need, steps, level: levelOf(n, need, steps), opened: s.opened[id] ?? 'none', first: s.first[id], rival })
  return [
    ...RULES.map((r) => state(r.id, r.count(x), r.need, r.steps)),
    ...online.map((r) => state(`rival:${r.key}`, r.total.w + r.total.l + r.total.d, 1, RIVAL_STEPS, r)),
  ]
}

/* ── storage ── */

const listeners = new Set<() => void>()
let now: CardState[] | null = null

const whole = (got: Partial<Store>): Store => ({ wore: got.wore ?? {}, seen: got.seen ?? [], ops: got.ops ?? {}, crew: got.crew ?? {}, weeks: got.weeks ?? [], march: got.march ?? [], first: got.first ?? {}, opened: got.opened ?? {} })
/** a rival's card goes with them when their id changes */
const cardId = (id: string) => (id.startsWith('rival:') ? `rival:${nowId(id.slice(6))}` : id)

/** (one with no date is older than cards, or from a device that couldn't know) */
const earlier = (a: First | undefined, b: First) => (!a || !a.at || (b.at && b.at < a.at) ? (b.at || !a ? b : a) : a)

function read(): Store {
  const parts = [own(), ...otherParts<Store>('c').map(whole)]
  const all = whole({ seen: [...new Set(parts.flatMap((p) => p.seen))], weeks: [...new Set(parts.flatMap((p) => p.weeks))], march: [...new Set(parts.flatMap((p) => p.march))] })
  const won = new Set<string>()
  for (const p of parts) {
    for (const [id, l] of Object.entries(p.wore ?? {})) {
      if (won.has(id)) all.crew[l] = (all.crew[l] ?? 0) - 1
      won.add(id)
    }
    for (const [g, t] of Object.entries(p.ops)) all.ops[g] = { p: (all.ops[g]?.p ?? 0) + t.p, w: (all.ops[g]?.w ?? 0) + t.w }
    for (const [l, n] of Object.entries(p.crew) as [OpsStyle, number][]) all.crew[l] = (all.crew[l] ?? 0) + n
    for (const [k, f] of Object.entries(p.first)) all.first[cardId(k)] = earlier(all.first[cardId(k)], f)
    for (const [k, l] of Object.entries(p.opened)) if (RANK[l] > RANK[all.opened[cardId(k)] ?? 'none']) all.opened[cardId(k)] = l
  }
  return all
}

function own(): Store {
  let got: Partial<Store> = {}
  let fresh = true
  try {
    const raw = load(KEY)
    fresh = !raw
    if (raw) got = JSON.parse(raw) as Partial<Store>
  } catch {
    /* unreadable: start again from the record */
  }
  const s = whole(got)
  // the first time: whatever the record already earned was won before cards were kept
  if (fresh) {
    for (const c of statesOf(s)) {
      if (c.level === 'none') continue
      const who = listRivals().find((r) => !r.key.startsWith('local:') && r.feats?.[c.id]?.me)?.name
      s.first[c.id] = { at: 0, ...(who ? { who } : {}) }
    }
    write(s)
  }
  return s
}

const write = (s: Store) => save(KEY, JSON.stringify(s))

function changed() {
  now = null
  listeners.forEach((f) => f())
}
onKept(changed)

/** Call before the record takes in a new match: it settles what was already there. */
export const openAlbum = () => void own()

export interface Counted {
  matchId: string
  game: string
  /** my result; missing in pass & play, where there's no "me" */
  outcome?: 'win' | 'loss' | 'draw'
  ops?: boolean
  /** the character I wore */
  look?: OpsStyle
  /** who I played */
  who?: string
  /** what I did in it (moments.ts) */
  did?: Record<string, number>
  startedAt?: number
}

/** the number a moment's card tells */
const TELLS: Record<string, string> = { 'oware:haul': 'haul', 'chess:quick': 'moves' }

/** Counts one finished match towards the cards, after the record has it. The same match twice is ignored. */
export function countMatch(m: Counted) {
  if (read().seen.includes(m.matchId)) return
  const s = own()
  s.seen = [...s.seen, m.matchId].slice(-SEEN_MAX)
  const quick = !!m.startedAt && Date.now() - m.startedAt < MIN_MATCH_MS
  const won = m.outcome === 'win'
  if (!quick) {
    if (m.ops) {
      const g = s.ops[m.game] ?? { p: 0, w: 0 }
      s.ops[m.game] = { p: g.p + 1, w: g.w + (won ? 1 : 0) }
    }
    if (won && m.look) {
      s.crew[m.look] = (s.crew[m.look] ?? 0) + 1
      s.wore = Object.fromEntries([...Object.entries(s.wore ?? {}), [m.matchId, m.look] as const].slice(-60))
    }
    const d = new Date()
    if (d.getMonth() === 2 && d.getDate() === 6 && !s.march.includes(d.getFullYear())) s.march = [...s.march, d.getFullYear()]
  }
  write(s)
  stamp(m)
  // counted while a results screen is being drawn: tell the others once it's done
  now = null
  queueMicrotask(changed)
}

/** writes down when, and how, each newly found card was won */
function stamp(m?: Counted) {
  const s = own()
  const all = read()
  for (const c of statesOf(all)) {
    if (c.level === 'none' || all.first[c.id]) continue
    const n = m?.did?.[TELLS[c.id]]
    const { mine, theirs } = m?.did ?? {}
    s.first[c.id] = { at: Date.now(), ...(m?.who ? { who: m.who } : {}), ...(n ? { n } : {}), ...(mine !== undefined && theirs !== undefined ? { score: [mine, theirs] } : {}) }
  }
  write(s)
}

/** All three of a week's missions, collected. Safe to call again for the same week. */
export function countWeek(week: number) {
  if (read().weeks.includes(week)) return
  const s = own()
  s.weeks = [...s.weeks, week]
  write(s)
  stamp()
  changed()
}

/** This card has been opened, at the level it's at. */
export function markOpened(id: string) {
  const c = statesOf(read()).find((x) => x.id === id)
  if (!c || c.opened === c.level) return
  const s = own()
  s.opened[id] = c.level
  write(s)
  changed()
}

const states = () => (now ??= statesOf(read()))
const subscribe = (f: () => void) => {
  listeners.add(f)
  return () => void listeners.delete(f)
}
/** Every card and how far along it is. */
export const useCards = (): CardState[] => useSyncExternalStore(subscribe, states)
export const isWaiting = (c: CardState) => RANK[c.level] > RANK[c.opened]
export const foundCount = (list: CardState[]) => list.filter((c) => c.level !== 'none' && !c.rival).length + (list.some((c) => c.rival) ? 1 : 0)
