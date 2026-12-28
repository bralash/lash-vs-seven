import { get, onValue, ref, runTransaction, serverTimestamp, update } from 'firebase/database'
import { db, playerId } from '../lib/firebase'
import { roomPath, type Player } from './rooms'

/*
 * One player can be signed in on several devices, but a seat is played from one page at a time: players/{id}/dev says
 * which (OneDevice.tsx asks before moving it).
 *
 * What a game keeps secret (the key to your cards, your fleet, your word) lives in this page's sessionStorage, so it has
 * to move too. The page with the seat keeps a copy at kept/{id}/live/{code}, which only that player can read, and
 * when it's moved from, says its last word there (`to` + `end`). The homepage reads the same list for "Carry on".
 */

export interface LiveMatch {
  /** the game's slug, and for a cup match the cup's code */
  g: string
  c?: string
  at: number
  /** the secrets, as JSON */
  s?: string
  to?: string
  end?: string
}

/** this page, for as long as its tab is open */
export const PAGE = (() => {
  const fresh = crypto.randomUUID().replaceAll('-', '').slice(0, 12)
  try {
    const had = sessionStorage.getItem('lvs_page')
    if (!had) sessionStorage.setItem('lvs_page', fresh)
    return had ?? fresh
  } catch {
    return fresh
  }
})()
/** the seat is this page's to speak for (or nobody's said) */
export const isHere = (p: Player) => !p.dev || p.dev === PAGE

const liveAt = (code: string) => ref(db, `kept/${playerId()}/live/${code}`)
const MOST = 200_000

function pack(code: string): string {
  const out: Record<string, string> = {}
  try {
    for (const k of Object.keys(sessionStorage).sort()) if (k.startsWith('lvs_') && k.includes(`${code}:`)) out[k] = sessionStorage.getItem(k)!
  } catch {
    /* storage blocked: there's nothing to take along */
  }
  const s = JSON.stringify(out)
  return s.length > MOST ? '{}' : s
}
function unpack(code: string, s?: string) {
  try {
    for (const [k, v] of Object.entries(JSON.parse(s ?? '{}') as Record<string, string>)) if (k.startsWith('lvs_') && k.includes(`${code}:`)) sessionStorage.setItem(k, v)
  } catch {
    /* the game says what it can't show */
  }
}

/** Keeps the copy up to date while this page has the seat. Returns the stop. */
export function keepLive(game: string, code: string, cup?: string) {
  let sent: string | null = null
  const look = () => {
    const s = pack(code)
    if (s === sent) return
    sent = s
    update(liveAt(code), { g: game, ...(cup ? { c: cup } : {}), at: serverTimestamp(), s, to: null, end: null }).catch(() => {})
  }
  look()
  const t = setInterval(look, 700)
  return () => clearInterval(t)
}

/** This page's last word, to the page that's taken the seat. */
export const handOver = (code: string, to: string) => update(liveAt(code), { to, end: pack(code) }).catch(() => {})

/** Moves the seat to this page, bringing the secrets along. `from`: how the seat stood. */
export async function takeSeat(game: string, code: string, from: Player) {
  const other = !!from.dev && from.dev !== PAGE
  await runTransaction(ref(db, `${roomPath(game, code)}/players/${playerId()}`), (p: Player | null) => (p ? { ...p, online: true, dev: PAGE } : null))
  if (!other) return
  // it answers at once if it's awake; if not, its last copy will do
  const last = from.online ? await lastWord(code) : null
  unpack(code, last ?? ((await get(liveAt(code))).val() as LiveMatch | null)?.s)
}

const lastWord = (code: string) =>
  new Promise<string | null>((done) => {
    const finish = (s: string | null) => {
      clearTimeout(t)
      setTimeout(() => stop())
      done(s)
    }
    const t = setTimeout(() => finish(null), 2500)
    const stop = onValue(liveAt(code), (snap) => {
      const v = snap.val() as LiveMatch | null
      if (v?.to === PAGE && v.end) finish(v.end)
    }, () => finish(null))
  })
