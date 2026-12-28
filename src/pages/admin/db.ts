import { getApps, initializeApp } from 'firebase/app'
import { getAuth } from 'firebase/auth'
import { get, getDatabase, goOffline, goOnline, onValue, ref, remove, runTransaction } from 'firebase/database'
import { db } from '../../lib/firebase'
import type { Raw, Wallet } from './data'
import { oldRooms } from './oldRooms'

/*
 * The admin signs in with Google on a second Firebase app, so the player signed in on this device
 * (and their wallet) is left alone. The database rules hold the real lock: only this address may read
 * the wallets and the rooms, or give anything.
 */
export const ADMIN_EMAIL = 'emmanuelasaber@gmail.com'
const adminApp = getApps().find((a) => a.name === 'admin') ?? initializeApp(db.app.options, 'admin')
export const adminAuth = getAuth(adminApp)
const adminDb = getDatabase(adminApp)

export const say = (e: unknown) => {
  const s = String((e as Error)?.message ?? e)
  return /permission/i.test(s) ? 'The database said no. Sign out and in again, and check the newest rules are deployed.' : s
}

/** A tab left in the background lets go of the line after this long. */
const REST_MS = 5 * 60_000

/**
 * Clears away old rooms. Players' own browsers only do it when they next open a room (lobby/rooms.ts),
 * so rooms of people who never came back would otherwise pile up. One that fails waits for next time.
 */
function clearOldRooms(matches: Raw['matches']) {
  for (const path of oldRooms(matches, Date.now())) remove(ref(adminDb, `matches/${path}`)).catch((e) => console.warn('Old room not cleared', path, e))
}

/** Everything, now and whenever it changes (at most once a second). */
export function listen(got: (raw: Raw) => void, line: (on: boolean) => void, failed: (e: string) => void) {
  let wallets: Raw['wallets'] | null = null
  let matches: Raw['matches'] | null = null
  let joined: Raw['joined'] | null = null
  let timer = 0
  let rest = 0
  const later = () => {
    if (!wallets || !matches || !joined || timer) return
    timer = window.setTimeout(() => {
      timer = 0
      got({ wallets: wallets!, matches: matches!, joined: joined! })
    }, 1000)
  }
  let first = true
  let cleared = false
  const tell = () => {
    if (first && wallets && matches && joined) {
      first = false
      got({ wallets, matches, joined })
    } else later()
  }
  const no = (e: Error) => failed(say(e))
  const stops = [
    onValue(ref(adminDb, 'wallets'), (s) => { wallets = s.val() ?? {}; tell() }, no),
    // which devices have become one player. Everything else still works without it
    onValue(ref(adminDb, 'joined'), (s) => { joined = s.val() ?? {}; tell() }, () => { joined = {}; tell() }),
    onValue(ref(adminDb, 'matches'), (s) => {
      matches = s.val() ?? {}
      tell()
      if (cleared) return
      cleared = true // once each time the page opens
      clearOldRooms(matches!)
    }, no),
    onValue(ref(adminDb, '.info/connected'), (s) => line(!!s.val())),
  ]
  const seen = () => {
    clearTimeout(rest)
    if (document.hidden) rest = window.setTimeout(() => goOffline(adminDb), REST_MS)
    else goOnline(adminDb)
  }
  document.addEventListener('visibilitychange', seen)
  return () => {
    stops.forEach((stop) => stop())
    clearTimeout(timer)
    clearTimeout(rest)
    document.removeEventListener('visibilitychange', seen)
    goOnline(adminDb)
  }
}

export interface Present { n: number; msg: string; item?: string }

/**
 * Chips, and maybe something from the shop, with a message they see on their homepage. One transaction,
 * so it all lands together; the rules let only the admin add a gift. The item's id rides in the gift's
 * id (GiftSheet reads it back), since a gift itself is only chips, a message and a time.
 */
export async function give(uid: string, { n, msg, item }: Present) {
  const at = ref(adminDb, `wallets/${uid}`)
  await get(at) // so the transaction starts from the real wallet
  const id = item ? `i-${item}-${Date.now().toString(36)}` : `g${Date.now().toString(36)}`
  const res = await runTransaction(
    at,
    (cur: Wallet | null) => {
      if (!cur) return cur // an empty first pass: the server retries with the real wallet
      return { ...cur, chips: (cur.chips ?? 0) + n, ...(item ? { owned: { ...cur.owned, [item]: true } } : {}), gifts: { ...cur.gifts, [id]: { n, msg, at: Date.now() } } }
    },
    { applyLocally: false },
  )
  if (!res.snapshot.child(`gifts/${id}`).exists()) throw new Error('That player has no wallet yet.')
}
