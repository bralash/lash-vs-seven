import { get, onDisconnect, onValue, ref, remove, runTransaction, serverTimestamp, set, update } from 'firebase/database'
import { useEffect, useState } from 'react'
import { initialFootballState } from '../games/football/FootballMatch'
import { FINAL_GROUND } from '../games/football/places'
import { db, playerId } from '../lib/firebase'
import { cleanUpMyOldRooms, createRoom, joinRoom, randomCode, rememberRoom, roomPath, startMatch, withMyLook } from '../lobby/rooms'
import { drawCup, isOps, MOST, type Cup, type Entrant, type Pitch, type Tie, type Verdict } from './logic'

/* The Peka Cup in the database: everything here writes the smallest piece the rules allow. */

const at = (code: string, rest = '') => ref(db, `cups/${code}${rest && `/${rest}`}`)

export const cupUrl = (code: string) => `${location.origin}/pekacup?room=${code}`

const myEntry = (name: string, seat: number) => ({ name, seat, online: true, at: serverTimestamp() })

export async function createCup(name: string): Promise<string> {
  const pid = playerId()
  cleanUpMyOldRooms().catch(() => {})
  for (let tries = 0; tries < 6; tries++) {
    const code = randomCode()
    if ((await get(at(code, 'createdAt'))).exists()) continue
    await withMyLook((look) => set(at(code), { code, hostId: pid, createdAt: serverTimestamp(), seats: { 0: pid }, players: { [pid]: { ...myEntry(name, 0), ...look } } }), false)
    rememberRoom('cup', code)
    return code
  }
  throw new Error('Could not find a free cup code')
}

export type JoinCup = 'ok' | 'missing' | 'started' | 'full' | 'offline'

export async function joinCup(code: string, name: string): Promise<JoinCup> {
  const pid = playerId()
  try {
    // someone may take a place between the look and the claim: the rules refuse it, and we look again
    for (let tries = 0; tries < MOST; tries++) {
      const cup = (await get(at(code))).val() as Cup | null
      if (!cup) return 'missing'
      if (cup.players?.[pid]) return 'ok'
      if (cup.drawnAt) return 'started'
      const seat = Array.from({ length: MOST }, (_, i) => i).find((i) => !cup.seats?.[i])
      if (seat === undefined) return 'full'
      try {
        await withMyLook((look) => update(at(code), { [`seats/${seat}`]: pid, [`players/${pid}`]: { ...myEntry(name, seat), ...look } }), false)
        return 'ok'
      } catch {
        /* that place has gone */
      }
    }
    return 'full'
  } catch {
    return 'offline'
  }
}

/** Before the draw: a guest gives up their place, the host closes the cup. */
export async function leaveCup(cup: Cup) {
  const pid = playerId()
  if (cup.drawnAt) return
  if (cup.hostId === pid) await remove(at(cup.code))
  else await update(at(cup.code), { [`seats/${cup.players?.[pid]?.seat}`]: null, [`players/${pid}`]: null })
}

/** Before the draw: the host takes someone out, freeing their place. */
export const takeOutOfCup = (code: string, who: string, seat: number) => update(at(code), { [`seats/${seat}`]: null, [`players/${who}`]: null })

/** Marks me here while the cup is open on this phone. */
export function trackCup(code: string) {
  const mine = at(code, `players/${playerId()}`)
  const here = at(code, `players/${playerId()}/online`)
  // only ever an entry that's still there: never bring back one that was given up
  const mark = (online: boolean) => runTransaction(mine, (p: Entrant | null) => (p ? { ...p, online } : null)).catch(() => {})
  const stop = onValue(ref(db, '.info/connected'), (s) => {
    if (s.val() === true) onDisconnect(here).set(false).then(() => mark(true)).catch(() => {})
  })
  // the cup closed on another of my devices, or an old connection timed out: I'm still here
  const stopSelf = onValue(here, (s) => void (s.val() === false && mark(true)))
  return () => {
    stop()
    stopSelf()
    onDisconnect(here).cancel().catch(() => {})
    mark(false)
  }
}

export async function draw(cup: Cup) {
  await update(at(cup.code), { slots: drawCup(Object.keys(cup.players ?? {})), drawnAt: serverTimestamp() })
}

/** Writes down that a match can be played. Every phone tries; the first one counts. */
export const openTie = (code: string, id: string, a: string, b: string) => set(at(code, `ties/${id}`), { a, b, at: serverTimestamp() }).catch(() => {})

/** Writes down who won. Every phone tries; the first one counts. */
export const settleTie = (code: string, id: string, v: Verdict) => update(at(code, `ties/${id}`), { ...v }).catch(() => {})

/**
 * Into the football room for my match: the first of us to press Play opens it, the other joins it.
 * Against Ops it starts at once, with nobody in the second seat (this phone plays her).
 */
export async function enterTie(code: string, id: string, tie: Tie, name: string, final: boolean): Promise<string> {
  const pid = playerId()
  const roomRef = at(code, `ties/${id}/room`)
  let room = (await get(roomRef)).val() as string | null
  if (!room) {
    const mine = await createRoom('football', name)
    try {
      await set(roomRef, mine)
      if (isOps(tie.a) || isOps(tie.b)) await startCupMatch(mine, final)
      return mine
    } catch {
      // the other one got there first
      remove(ref(db, roomPath('football', mine))).catch(() => {})
      room = (await get(roomRef)).val() as string | null
      if (!room) throw new Error('No room for this match')
    }
  }
  const there = await joinRoom('football', room, name)
  if (!there.ok) throw new Error(there.error)
  // this phone died between opening the room and starting it
  if (isOps(tie.a) || isOps(tie.b)) {
    const r = (await get(ref(db, roomPath('football', room)))).val()
    if (r?.status === 'waiting' && r.hostId === pid) await startCupMatch(room, final)
  }
  return room
}

/** The final's always at the big stadium; any other match is somewhere different each time. */
export const startCupMatch = (room: string, final: boolean) => startMatch('football', room, { ...initialFootballState(undefined, undefined, final ? FINAL_GROUND : undefined), cup: true, match: Math.random() < 0.5 ? 1 : 2 })

/** The other one never came: I go through. */
export const claimWalkover = (code: string, id: string) => settleTie(code, id, { w: playerId(), s: [0, 0], how: 'walk' })

export type CupState = { status: 'loading' } | { status: 'ready'; cup: Cup } | { status: 'gone' } | { status: 'error' }

/** The cup, live. */
export function useCup(code: string | null): CupState {
  const [state, setState] = useState<CupState>({ status: 'loading' })
  useEffect(() => {
    if (!code) return
    setState({ status: 'loading' })
    return onValue(
      at(code),
      (s) => setState(s.exists() ? { status: 'ready', cup: s.val() as Cup } : { status: 'gone' }),
      () => setState({ status: 'error' }),
    )
  }, [code])
  return state
}

const PARTS = ['status', 'createdAt', 'leftBy', 'seats', 'players', 'state/live/scores', 'state/live/result'] as const

/** What the bracket needs from each match being played, live: only those parts, never the voice notes. null: the room has gone. */
export function usePitches(rooms: string[]): Record<string, Pitch | null> {
  const [raw, setRaw] = useState<Record<string, Record<string, unknown>>>({})
  const key = [...rooms].sort().join(',')
  useEffect(() => {
    const list = key ? key.split(',') : []
    setRaw((r) => Object.fromEntries(Object.entries(r).filter(([k]) => list.includes(k))))
    const stops = list.flatMap((room) =>
      PARTS.map((part) =>
        onValue(ref(db, `${roomPath('football', room)}/${part}`), (s) => setRaw((r) => ({ ...r, [room]: { ...r[room], [part]: s.val() } })), () => {}),
      ),
    )
    return () => stops.forEach((f) => f())
  }, [key])
  return Object.fromEntries(
    Object.entries(raw).flatMap(([room, v]): [string, Pitch | null][] => {
      // not all of it is here yet
      if (PARTS.some((p) => !(p in v))) return []
      if (!v.status) return [[room, null]]
      const seats = (v.seats ?? {}) as { s0?: string; s1?: string }
      const players = (v.players ?? {}) as Record<string, { online?: boolean }>
      const result = v['state/live/result'] as { winner: 0 | 1 } | null
      const pitch: Pitch = {
        status: v.status as string,
        createdAt: v.createdAt as number,
        leftBy: (v.leftBy as string | null) ?? undefined,
        seats: [seats.s0, seats.s1],
        online: Object.fromEntries(Object.entries(players).map(([id, p]) => [id, !!p.online])),
        scores: (v['state/live/scores'] as Pitch['scores'] | null) ?? undefined,
        winner: result?.winner,
      }
      return [[room, pitch]]
    }),
  )
}
