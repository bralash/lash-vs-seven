import type { Gift } from '../../components/GiftSheet'
import { asWear, type Wear } from '../../components/faces/wardrobe'
import { asCrew, type OpsStyle } from '../../components/OpsFace'
import { GAMES, gameBySlug } from '../../games/registry'
import { codeOf } from '../../lib/firebase'
import { BONUS, BONUS_ID, missionsFor, REWARD, weekOf } from '../../match/missions'
import { thingOf, THINGS } from '../../match/things'
import { seasonOf } from '../../tower/floors'
import { stand } from '../Rivals'

/*
 * What the admin page knows, worked out from the two things the admin may read: every wallet, and the
 * rooms (kept about a day). Nothing here touches the database, so /dev/admin can feed it made-up players.
 *
 * Matches come from the wallets' ledgers, which keep today and the two days before. So matches are only
 * ever counted for today and yesterday. They are the ones that paid: with friends, or beating Ops.
 */

export interface Paid { d?: string; t?: number; r?: string; w?: boolean }
export interface Wallet {
  chips?: number
  name?: string
  seen?: number
  first?: number
  /** signed in with Google */
  google?: true
  owned?: Record<string, true>
  paid?: Record<string, Paid>
  tower?: { s: number; at: number; hearts: number; best: number; champ?: boolean; got?: Record<string, true> }
  missions?: { w: number; got?: Record<string, true>; n?: Record<string, number> }
  gifts?: Record<string, Gift>
}
export interface RoomLite {
  status?: string
  createdAt?: number
  startedAt?: number
  endedAt?: number
  endReason?: string
  noWatch?: boolean
  watchers?: Record<string, unknown>
  players?: Record<string, { name?: string; online?: boolean; seat?: number; look?: string; wear?: string }>
}
export interface Raw {
  wallets: Record<string, Wallet>
  matches: Record<string, Record<string, RoomLite>>
  /** devices that became part of another player (lib/account.ts), by the id they had before */
  joined?: Record<string, { to?: string; at?: number; done?: boolean }>
}

export const DAY = 864e5
export const WEEK = 7 * DAY
export const num = (n: number) => n.toLocaleString('en-GB')
export const many = (n: number, one: string, more = `${one}s`) => `${num(n)} ${n === 1 ? one : more}`
export const gameName = (slug: string) => gameBySlug(slug)?.name ?? slug
const pad = (n: number) => String(n).padStart(2, '0')
/** the local day, as the ledger writes it */
export const dayOf = (t: number) => {
  const d = new Date(t)
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`
}
/** local midnight, `back` days ago */
export const midnight = (now: number, back = 0) => {
  const d = new Date(now)
  return new Date(d.getFullYear(), d.getMonth(), d.getDate() - back).getTime()
}

export function ago(t: number | undefined, now: number) {
  if (!t) return 'never'
  const s = Math.max(0, (now - t) / 1000)
  if (s < 90) return 'just now'
  if (s < 3600) return `${Math.round(s / 60)} min ago`
  if (s < 86400) return many(Math.round(s / 3600), 'hour') + ' ago'
  const d = Math.round(s / 86400)
  return d === 1 ? 'a day ago' : d < 60 ? `${d} days ago` : `${Math.round(d / 30)} months ago`
}

export interface PlayedMatch { key: string; game: string; day: string; won: boolean; ops: boolean; rival?: string; chips: number }
export interface Player {
  uid: string
  code: string
  label: string
  named: boolean
  w: Wallet
  chips: number
  /** has ever finished a match, earned, bought or climbed: opening the app alone makes a wallet */
  played: boolean
  look: OpsStyle
  wear?: Wear
  climb: NonNullable<Wallet['tower']> | null
  matches: PlayedMatch[]
  owned: string[]
  /** signed in with Google, so more devices can join */
  google: boolean
  /** the codes of the devices that joined this player, newest first */
  was: { code: string; at: number }[]
}
export interface LiveRoom {
  game: string
  code: string
  room: RoomLite
  who: { uid: string; name: string; online: boolean; look: OpsStyle; wear?: Wear }[]
  since: number
  /** someone could watch it now */
  watch: boolean
}
export interface GameRow { slug: string; name: string; today: number; yesterday: number; live: number; rooms: number; early: number }

/** the last three days of the ledger; somebody who stopped playing keeps older lines, which don't count */
function matchesOf(w: Wallet, since: string, now: (id: string) => string): PlayedMatch[] {
  // a room of three or four is written as everybody in it
  const rival = (r?: string) => (r?.startsWith('group:') ? 'group:' + r.slice(6).split('|').map(now).join('|') : r && now(r))
  return Object.entries(w.paid ?? {}).map(([key, p]) => ({ key, game: key.split(':')[0], day: p?.d ?? '', won: !!p?.w, ops: !p?.r, rival: rival(p?.r), chips: p?.t ?? 0 })).filter((m) => m.day >= since && m.chips > 0)
}

const isPlayed = (w: Wallet) => !!((w.chips ?? 0) > 0 || Object.keys(w.paid ?? {}).length || w.tower || Object.keys(w.owned ?? {}).length || w.missions)

export function work(raw: Raw, now: number) {
  const season = seasonOf(now)
  const today = dayOf(now)
  const yesterday = dayOf(midnight(now, 1))
  const since = dayOf(midnight(now, 2))

  /* a device that joined another player is that player, wherever its old id still turns up: rooms, and other people's matches */
  const joined = raw.joined ?? {}
  const idNow = (id: string) => {
    for (let k = 0; k < 9 && joined[id]?.done && joined[id].to; k++) id = joined[id].to!
    return id
  }
  const was: Record<string, Player['was']> = {}
  for (const [old, j] of Object.entries(joined)) if (j?.done && j.to) (was[idNow(old)] ??= []).push({ code: codeOf(old), at: j.at ?? 0 })

  const rooms = Object.entries(raw.matches ?? {}).flatMap(([game, codes]) => Object.entries(codes ?? {}).flatMap(([code, room]) => (room ? [{ game, code, room }] : [])))
  // names and characters from rooms: wallets don't hold what a player wears
  const seenIn: Record<string, { name?: string; look?: OpsStyle; wear?: Wear }> = {}
  for (const { room } of [...rooms].sort((a, b) => (b.room.createdAt ?? 0) - (a.room.createdAt ?? 0)))
    for (const [id, p] of Object.entries(room.players ?? {})) {
      const s = (seenIn[idNow(id)] ??= {})
      s.name ||= p?.name
      const look = asCrew(p?.look)
      if (!s.look && look) Object.assign(s, { look, wear: asWear(p?.wear) })
    }

  const players: Player[] = Object.entries(raw.wallets ?? {}).map(([uid, w]) => {
    const known = seenIn[uid]
    const name = w.name || known?.name || ''
    return {
      uid,
      code: codeOf(uid),
      label: name || `Player ${codeOf(uid)}`,
      named: !!name,
      w,
      chips: w.chips ?? 0,
      played: isPlayed(w),
      look: known?.look ?? stand(uid, []),
      wear: known?.wear,
      climb: w.tower && w.tower.s === season ? w.tower : null,
      matches: matchesOf(w, since, idNow),
      owned: Object.keys(w.owned ?? {}),
      google: !!w.google || !!was[uid],
      was: (was[uid] ?? []).sort((a, b) => b.at - a.at),
    }
  })
  const byId = new Map(players.map((p) => [p.uid, p]))
  const nameOf = (id: string) => byId.get(idNow(id))?.label ?? seenIn[idNow(id)]?.name ?? `Player ${codeOf(id)}`

  /* who's playing, and who's waiting for somebody */
  const live: LiveRoom[] = rooms
    .map(({ game, code, room }) => {
      const who = Object.entries(room.players ?? {})
        .sort((a, b) => (a[1]?.seat ?? 0) - (b[1]?.seat ?? 0))
        .map(([id, p]) => [idNow(id), p] as const)
        .map(([uid, p]) => ({ uid, name: p?.name || nameOf(uid), online: !!p?.online, look: asCrew(p?.look) ?? stand(uid, []), wear: asWear(p?.wear) }))
      return { game, code, room, who, since: room.startedAt ?? room.createdAt ?? now, watch: room.status === 'playing' && !room.noWatch && !!gameBySlug(game)?.watch && Object.keys(room.watchers ?? {}).length < 10 }
    })
    .filter((r) => (r.room.status === 'playing' || r.room.status === 'waiting') && r.who.some((p) => p.online))
    .sort((a, b) => Number(b.room.status === 'playing') - Number(a.room.status === 'playing') || b.since - a.since)
  const playing = live.filter((r) => r.room.status === 'playing')

  /* matches: two players' ledgers hold the same match, so count each once */
  const unique = new Map<string, PlayedMatch & { uid: string }>()
  for (const p of players) for (const m of p.matches) if (!unique.has(m.key)) unique.set(m.key, { ...m, uid: p.uid })
  const all = [...unique.values()]
  const matches = { today: all.filter((m) => m.day === today), yesterday: all.filter((m) => m.day === yesterday) }

  const games = new Map<string, GameRow>()
  const row = (slug: string) => {
    if (!games.has(slug)) games.set(slug, { slug, name: gameName(slug), today: 0, yesterday: 0, live: 0, rooms: 0, early: 0 })
    return games.get(slug)!
  }
  // the ones nobody touched belong on the list too
  for (const g of GAMES) if (g.status === 'live' && !g.hidden) row(g.slug)
  for (const m of matches.today) row(m.game).today++
  for (const m of matches.yesterday) row(m.game).yesterday++
  for (const r of playing) row(r.game).live++
  for (const { game, room } of rooms)
    if (room.startedAt && room.startedAt > now - DAY) {
      const g = row(game)
      g.rooms++
      if (room.status === 'abandoned') g.early++
    }

  /* who plays whom */
  const pairs = new Map<string, { a: string; b: string; n: number; games: Set<string> }>()
  for (const m of all) {
    if (!m.rival || m.rival.includes(':') || (m.day !== today && m.day !== yesterday)) continue
    if (m.rival === m.uid) continue // their own two devices, before they were joined
    const [a, b] = [m.uid, m.rival].sort()
    const pair = pairs.get(`${a} ${b}`) ?? { a, b, n: 0, games: new Set<string>() }
    pair.n++
    pair.games.add(m.game)
    pairs.set(`${a} ${b}`, pair)
  }

  /* new players a day, the last fortnight; clocks that run ahead count as today */
  const newDays = Array.from({ length: 14 }, (_, i) => {
    const from = midnight(now, 13 - i)
    const to = i === 13 ? Infinity : midnight(now, 12 - i)
    return { at: from, n: players.filter((p) => p.w.first && p.w.first >= from && p.w.first < to).length }
  })
  /* did they come back? each week's newcomers, and how many were seen again a day or more later */
  const cohorts = Array.from({ length: 6 }, (_, i) => {
    const from = now - (i + 1) * WEEK
    const came = players.filter((p) => p.w.first && p.w.first > from && p.w.first <= from + WEEK)
    return { back: i, came: came.length, again: came.filter((p) => (p.w.seen ?? 0) - p.w.first! >= DAY).length, lately: came.filter((p) => now - (p.w.seen ?? 0) < WEEK).length }
  })

  /* the shop */
  const owners: Record<string, number> = {}
  for (const p of players) for (const id of p.owned) owners[id] = (owners[id] ?? 0) + 1
  const things = THINGS.map((t) => ({ ...t, owners: owners[t.id] ?? 0 }))
  const worth = players.reduce((s, p) => s + worthOf(p.owned), 0)
  const chips = players.reduce((s, p) => s + p.chips, 0)

  const week = weekOf(now)
  const onMissions = players.filter((p) => p.w.missions?.w === week)
  const missions = [...missionsFor(week).map((m) => ({ id: m.id, name: m.name, blurb: m.blurb, pays: REWARD[m.tier] })), { id: BONUS_ID, name: 'All three', blurb: 'The bonus for doing the lot', pays: BONUS }].map((m) => ({ ...m, got: onMissions.filter((p) => p.w.missions!.got?.[m.id]).length }))

  const gifts = players.flatMap((p) => Object.entries(p.w.gifts ?? {}).map(([id, g]) => ({ ...g, id, player: p }))).sort((a, b) => b.at - a.at)
  const climbers = players.filter((p) => p.climb).sort((a, b) => Number(!!b.climb!.champ) - Number(!!a.climb!.champ) || b.climb!.at - a.climb!.at || b.climb!.best - a.climb!.best)
  const activeIn = (ms: number) => players.filter((p) => p.w.seen && now - p.w.seen < ms)

  return {
    now, season, players, byId, nameOf, live, playing, matches,
    games: [...games.values()],
    pairs: [...pairs.values()].sort((a, b) => b.n - a.n),
    newDays, cohorts, things, worth, chips, missions,
    onMissions: onMissions.length, gifts, climbers,
    activeToday: activeIn(DAY), activeWeek: activeIn(WEEK),
    newWeek: players.filter((p) => p.w.first && now - p.w.first < WEEK),
  }
}
export type Facts = ReturnType<typeof work>

export const worthOf = (owned: string[]) => owned.reduce((s, id) => s + (thingOf(id)?.price ?? 0), 0)

/* ── the players list ── */

type Keep = (p: Player, now: number) => boolean
const idle = (p: Player, now: number) => now - (p.w.seen ?? 0)
export const FILTERS = {
  played: { label: 'Has played', keep: (p) => p.played },
  all: { label: 'Everyone', keep: () => true },
  today: { label: 'Here today', keep: (p, now) => idle(p, now) < DAY },
  week: { label: 'Here this week', keep: (p, now) => idle(p, now) < WEEK },
  new: { label: 'New this week', keep: (p, now) => !!p.w.first && now - p.w.first < WEEK },
  quiet: { label: 'Gone quiet', keep: (p, now) => p.played && idle(p, now) >= WEEK && idle(p, now) < 30 * DAY },
  gone: { label: 'Away 30 days', keep: (p, now) => idle(p, now) >= 30 * DAY },
  savers: { label: 'Never bought', keep: (p) => p.chips >= 200 && !p.owned.length },
  hills: { label: 'On Paper Hills', keep: (p) => !!p.climb },
  google: { label: 'Signed in', keep: (p) => p.google },
  visitors: { label: 'Never played', keep: (p) => !p.played },
} satisfies Record<string, { label: string; keep: Keep }>
export type FilterId = keyof typeof FILTERS

const height = (p: Player) => (p.climb ? p.climb.at + (p.climb.champ ? 1 : 0) : 0)
export const SORTS = {
  seen: { label: 'Last here', by: (a, b) => (b.w.seen ?? 0) - (a.w.seen ?? 0) },
  chips: { label: 'Most chips', by: (a, b) => b.chips - a.chips },
  matches: { label: 'Most matches', by: (a, b) => b.matches.length - a.matches.length },
  owned: { label: 'Owns most', by: (a, b) => b.owned.length - a.owned.length },
  hills: { label: 'Highest hill', by: (a, b) => height(b) - height(a) },
  newest: { label: 'Newest', by: (a, b) => (b.w.first ?? 0) - (a.w.first ?? 0) },
  name: { label: 'Name', by: (a, b) => Number(b.named) - Number(a.named) || a.label.localeCompare(b.label) },
} satisfies Record<string, { label: string; by: (a: Player, b: Player) => number }>
export type SortId = keyof typeof SORTS

export const search = (players: Player[], q: string) => {
  const s = q.trim().toLowerCase()
  return s ? players.filter((p) => p.label.toLowerCase().includes(s) || p.code.toLowerCase().startsWith(s) || p.was.some((w) => w.code.toLowerCase().startsWith(s))) : players
}

/** Others going by the same name. Maybe the same person somewhere they haven't signed in, maybe not: only they know. */
export const namesakes = (f: Facts, p: Player) => {
  const plain = (s: string) => s.trim().toLowerCase()
  return p.named ? f.players.filter((q) => q.uid !== p.uid && q.named && plain(q.label) === plain(p.label)).sort((a, b) => (b.w.seen ?? 0) - (a.w.seen ?? 0)) : []
}

/** The list as a spreadsheet file. A name starting with = or + would run as a formula, so it's quoted off. */
export function csv(players: Player[]) {
  const cell = (v: string | number) => {
    const s = typeof v === 'string' && /^[=+\-@\t\r]/.test(v) ? `'${v}` : String(v)
    return `"${s.replace(/"/g, '""')}"`
  }
  const day = (t?: number) => (t ? dayOf(t) : '')
  return [
    ['Name', 'Code', 'Chips', 'First here', 'Last here', 'Matches (last 3 days)', 'Hill', 'Owns', 'Signed in', 'Devices joined'],
    ...players.map((p) => [p.named ? p.label : '', p.code, p.chips, day(p.w.first), day(p.w.seen), p.matches.length, p.climb ? (p.climb.champ ? 'Champion' : p.climb.at) : '', p.owned.map((id) => thingOf(id)?.name ?? id).join(', '), p.google ? 'Yes' : '', p.was.map((w) => w.code).join(', ')]),
  ].map((r) => r.map(cell).join(',')).join('\r\n')
}

/* ── things worth a look ── */

export interface Hint { id: string; text: string; why: string; tab: string; filter?: FilterId }
export function hints(f: Facts): Hint[] {
  const out: Hint[] = []
  const quiet = f.players.filter((p) => FILTERS.quiet.keep(p, f.now)).length
  if (quiet) out.push({ id: 'quiet', text: `${many(quiet, 'player has', 'players have')} gone quiet`, why: 'Used to play, not here for a week. A gift might bring them back.', tab: 'players', filter: 'quiet' })
  const fresh = f.newWeek
  const never = fresh.filter((p) => !p.played).length
  if (fresh.length >= 4 && never >= fresh.length / 2) out.push({ id: 'never', text: `${num(never)} of ${num(fresh.length)} new people never finished a match`, why: 'They came this week, looked round and left.', tab: 'players', filter: 'visitors' })
  for (const g of f.games.filter((g) => g.rooms >= 5 && g.early / g.rooms >= 0.4).sort((a, b) => b.early / b.rooms - a.early / a.rooms).slice(0, 2))
    out.push({ id: `early-${g.slug}`, text: `${g.name} gets left early`, why: `Somebody left or dropped out of ${g.early} of its ${g.rooms} rooms in the last day.`, tab: 'games' })
  const savers = f.players.filter((p) => FILTERS.savers.keep(p)).length
  if (savers) out.push({ id: 'savers', text: `${many(savers, 'player', 'players')} could buy something and ${savers === 1 ? 'hasn’t' : 'haven’t'}`, why: 'They have 200 chips or more and nothing from the shop.', tab: 'players', filter: 'savers' })
  const unopened = f.gifts.filter((g) => !g.seen && f.now - g.at > 3 * DAY).length
  if (unopened) out.push({ id: 'gifts', text: `${many(unopened, 'gift')} still not opened`, why: 'Sent more than three days ago.', tab: 'gifts' })
  return out
}
