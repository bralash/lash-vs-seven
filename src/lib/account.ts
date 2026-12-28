import { deleteApp, initializeApp } from 'firebase/app'
import { connectAuthEmulator, GoogleAuthProvider, inMemoryPersistence, initializeAuth, linkWithCredential, linkWithPopup, onAuthStateChanged, signInWithCredential, signOut, type AuthCredential, type User } from 'firebase/auth'
import { connectDatabaseEmulator, get, getDatabase, goOffline, onValue, ref, serverTimestamp, set, update } from 'firebase/database'
import { useSyncExternalStore } from 'react'
import { auth, db, signIn } from './firebase'
import { touchProfile } from './profile'
import { joinWallets, type AnyWallet } from './joinWallets'
import { forgetKept, keptChanged, learnSame, setParts, type Part } from './kept'
import { KEYS, load, onSave, save } from './storage'
import { knownIds, thisIsMe } from '../match/rivalry'

/*
 * "Keep my stuff": signing in with Google, so the same player can be on every phone and tablet they use, and gets
 * everything back if one is lost. Nobody has to. Without it a player is a silent account that lives in one browser.
 *
 * The first device: Google is added to the player who's already there; their id doesn't change.
 * Every one after: that Google account already has a player, so this device's player joins them. While both are signed in
 * (the account on a second Firebase app), this device's says who they're joining (joined/{old id}/to), and the account
 * takes everything in one write that all goes through or none of it: wallets added up, stakes carried over, the old wallet
 * gone and its id closed for good. Only then does this device become that player.
 *
 * What was only on the device is kept from then on at kept/{uid}: d/{device} each device's part of the records (kept.ts),
 * `me` your name and what you wear (the last change wins), `was` the wallets of the ids you've had, in case they're needed.
 */

const DEVICE = 'lvs_device'
const RECORDS = 'lvs_rivals'
const CARDS = 'lvs_cards'
/** your name, character, clothes, flair, winning show and throw */
const MINE = [KEYS.name, KEYS.opsLook, 'lvs_wear', 'lvs_flair', 'lvs_win', 'lvs_throw']
const MINE_AT = 'lvs_mine_at'

type Mine = Partial<Record<string, string>>
interface Kept {
  d?: Record<string, Part & { at?: number }>
  me?: { v: string; at: number }
  was?: Record<string, string>
}

const device = () => {
  let id = load(DEVICE)
  if (!id) save(DEVICE, (id = crypto.randomUUID().replaceAll('-', '').slice(0, 12)))
  return id
}
const mineNow = (): Mine => Object.fromEntries(MINE.flatMap((k) => (load(k) ? [[k, load(k)!]] : [])))
const readMine = (v: unknown): Mine | null => {
  try {
    const m = JSON.parse(String(v)) as Mine
    return m && typeof m === 'object' ? m : null
  } catch {
    return null
  }
}
/** wears what another device last chose */
let taking = false
function wearMine(m: Mine, at: number) {
  taking = true
  for (const k of MINE) if ((load(k) ?? '') !== (m[k] ?? '')) save(k, m[k] || null)
  save(MINE_AT, String(at))
  taking = false
  window.dispatchEvent(new StorageEvent('storage'))
}

/* ── who's signed in ── */

export type Account = { kind: 'loading' | 'device' } | { kind: 'google'; email: string }
let account: Account = { kind: 'loading' }
const watchers = new Set<() => void>()
const became = (u: User | null) => {
  const next: Account = !u ? { kind: 'loading' } : u.isAnonymous ? { kind: 'device' } : { kind: 'google', email: u.email ?? u.providerData[0]?.email ?? '' }
  if (JSON.stringify(next) === JSON.stringify(account)) return
  account = next
  watchers.forEach((f) => f())
}
export const useAccount = () =>
  useSyncExternalStore(
    (f) => {
      watchers.add(f)
      return () => void watchers.delete(f)
    },
    () => account,
  )

/* ── keeping in step ── */

let stopKeeping: (() => void) | null = null
let keepingFor: string | null = null
/** the account's copy, as it last came in */
let there: Kept | null = null
let due: ReturnType<typeof setTimeout> | undefined

const soon = () => {
  if (!keepingFor) return
  clearTimeout(due)
  due = setTimeout(() => push().catch(() => {}), 1200)
}

/** Sends this device's part, and what you wear if it changed here last. */
async function push() {
  clearTimeout(due)
  const uid = keepingFor
  if (!uid || !there) return
  const id = device()
  const part: Part = { ...(load(RECORDS) ? { r: load(RECORDS)! } : {}), ...(load(CARDS) ? { c: load(CARDS)! } : {}) }
  const old = there.d?.[id]
  const what: Record<string, unknown> = {}
  if ((part.r || part.c) && (old?.r !== part.r || old?.c !== part.c)) what[`d/${id}`] = { ...part, at: serverTimestamp() }
  const at = Number(load(MINE_AT)) || 0
  if (at > (there.me?.at ?? 0)) what.me = { v: JSON.stringify(mineNow()), at }
  if (Object.keys(what).length) await update(ref(db, `kept/${uid}`), what)
}

function keepFor(uid: string) {
  if (keepingFor === uid) return
  stopKeeping?.()
  keepingFor = uid
  touchProfile() // the admin page shows who's signed in
  there = null
  stopKeeping = onValue(
    ref(db, `kept/${uid}`),
    (s) => {
      there = (s.val() as Kept | null) ?? {}
      learnSame(Object.fromEntries(Object.keys(there.was ?? {}).map((old) => [old, uid])))
      setParts(Object.fromEntries(Object.entries(there.d ?? {}).filter(([id]) => id !== device()).map(([id, p]) => [id, { r: p.r, c: p.c }])))
      const m = there.me && there.me.at > (Number(load(MINE_AT)) || 0) ? readMine(there.me.v) : null
      if (m) wearMine(m, there.me!.at)
      soon()
    },
    () => {},
  )
}

const SAME_AT = 'lvs_same_at'
/** Friends may have joined their devices up too: their old ids lead to the new one, so their records become one. */
async function meetAgain() {
  if (Date.now() - (Number(load(SAME_AT)) || 0) < 10 * 60_000) return
  const found: Record<string, string> = {}
  await Promise.all(
    knownIds().map(async (id) => {
      const j = (await get(ref(db, `joined/${id}`))).val() as { to?: string; done?: boolean } | null
      if (j?.done && j.to) found[id] = j.to
    }),
  )
  save(SAME_AT, String(Date.now()))
  learnSame(found)
}

/** Called once, when the app opens. */
export function startAccount() {
  onSave((key) => {
    if (key === RECORDS || key === CARDS) return soon()
    if (taking || !MINE.includes(key)) return
    save(MINE_AT, String(Date.now()))
    soon()
  })
  onAuthStateChanged(auth, (u) => {
    became(u)
    if (u) (thisIsMe(u.uid), keptChanged())
    if (u && !u.isAnonymous) keepFor(u.uid)
  })
  // a match that's just finished shouldn't be lost because the app was closed
  document.addEventListener('visibilitychange', () => document.visibilityState === 'hidden' && push().catch(() => {}))
  setTimeout(() => signIn().then(meetAgain).catch(() => {}), 2500)
}

/* ── signing in ── */

const google = () => {
  const p = new GoogleAuthProvider()
  p.setCustomParameters({ prompt: 'select_account' })
  return p
}
/** with the test database there's no Google: lvs_test_google stands in for whoever would be picked */
const LOCAL = import.meta.env.VITE_LOCAL_DB ? Number(import.meta.env.VITE_LOCAL_DB) : null

export interface Choice {
  /** what the account goes by and wears, and what this device does */
  theirs: Mine
  mine: Mine
  join: (keep: 'theirs' | 'mine') => Promise<Result>
}
export type Result = { kind: 'kept' } | { kind: 'joined' } | { kind: 'choose'; choice: Choice } | { kind: 'closed' } | { kind: 'error'; say: string }

const sayFor = (e: unknown): Result => {
  const code = (e as { code?: string })?.code ?? ''
  if (/popup-closed|cancelled-popup|user-cancelled/.test(code)) return { kind: 'closed' }
  if (/popup-blocked|operation-not-supported|web-storage-unsupported/.test(code)) return { kind: 'error', say: 'Google’s window couldn’t open here. Open Lash vs Seven in Safari or Chrome and try again.' }
  if (/network/.test(code)) return { kind: 'error', say: 'No connection. Try again when you’re back online.' }
  console.warn('Sign-in failed', e)
  return { kind: 'error', say: 'That didn’t work, and nothing has changed. Try again in a moment.' }
}

/** Opens Google's window. Must be called straight from a tap, or browsers block it. */
export async function keepMyStuff(): Promise<Result> {
  const user = auth.currentUser
  if (!user) return { kind: 'error', say: 'No connection. Try again when you’re back online.' }
  let theirs: AuthCredential | null
  try {
    const { user: linked } = await (LOCAL ? linkWithCredential(user, GoogleAuthProvider.credential(load('lvs_test_google'))) : linkWithPopup(user, google()))
    // the first device: the same player, now with a way back in
    save(MINE_AT, String(Date.now()))
    // if they once started joining another account and stopped, that's off
    set(ref(db, `joined/${linked.uid}`), null).catch(() => {})
    became(linked)
    keepFor(linked.uid)
    return { kind: 'kept' }
  } catch (e) {
    if (!/credential-already-in-use|email-already-in-use/.test((e as { code?: string })?.code ?? '')) return sayFor(e)
    theirs = GoogleAuthProvider.credentialFromError(e as Parameters<typeof GoogleAuthProvider.credentialFromError>[0])
    if (!theirs) return sayFor(e)
  }
  try {
    return await meet(user, theirs)
  } catch (e) {
    return sayFor(e)
  }
}

/** The account has a player already: sign them in beside this device's, and see whether there's anything to choose. */
async function meet(old: User, cred: AuthCredential): Promise<Result> {
  const app = initializeApp(auth.app.options, `join${Date.now()}`)
  const side = initializeAuth(app, { persistence: inMemoryPersistence })
  const sideDb = getDatabase(app)
  if (LOCAL) {
    connectAuthEmulator(side, `http://localhost:${LOCAL}`, { disableWarnings: true })
    connectDatabaseEmulator(sideDb, 'localhost', LOCAL)
  }
  const done = () => {
    goOffline(sideDb)
    deleteApp(app).catch(() => {})
  }
  try {
    const { user } = await signInWithCredential(side, cred)
    const kept = (await get(ref(sideDb, `kept/${user.uid}`))).val() as Kept | null
    const theirs = readMine(kept?.me?.v) ?? {}
    const mine = mineNow()
    const join = async (keep: 'theirs' | 'mine'): Promise<Result> => {
      try {
        await take(old.uid, user.uid)
        if (keep === 'theirs') wearMine(theirs, kept?.me?.at ?? 0)
        else save(MINE_AT, String(Date.now()))
        learnSame({ [old.uid]: user.uid })
        await auth.updateCurrentUser(user)
        done()
        return { kind: 'joined' }
      } catch (e) {
        return sayFor(e)
      }
    }
    /** everything over in one write */
    const take = async (from: string, to: string) => {
      const at = ref(db, `joined/${from}`)
      // cut off after the write went through but before this device changed over: nothing left to move
      if ((await get(at)).child('done').val()) return
      await set(at, { to, at: serverTimestamp() })
      for (let go = 0; ; go++) {
        const [a, b, owes] = await Promise.all([`wallets/${from}`, `wallets/${to}`, `owes/${from}`].map(async (p) => (await get(ref(sideDb, p))).val()))
        const all: Record<string, unknown> = {
          [`wallets/${to}`]: joinWallets(b as AnyWallet | null, a as AnyWallet | null, from),
          [`wallets/${from}`]: null,
          [`joined/${from}/done`]: true,
          [`kept/${to}/was/${from}`]: JSON.stringify(a ?? {}).slice(0, 60_000),
        }
        for (const id of Object.keys((owes as object | null) ?? {})) {
          all[`owes/${to}/${id}`] = true
          all[`owes/${from}/${id}`] = null
        }
        try {
          return await update(ref(sideDb), all)
        } catch (e) {
          // chips came in on another device in between: the rules refuse, so add up again
          if (go === 3) throw e
          await new Promise((r) => setTimeout(r, 250))
        }
      }
    }
    const differ = (theirs[KEYS.name] || theirs[KEYS.opsLook]) && (mine[KEYS.name] || mine[KEYS.opsLook]) && MINE.slice(0, 3).some((k) => (theirs[k] ?? '') !== (mine[k] ?? ''))
    if (differ) return { kind: 'choose', choice: { theirs, mine, join } }
    return await join(theirs[KEYS.name] || theirs[KEYS.opsLook] ? 'theirs' : 'mine')
  } catch (e) {
    done()
    throw e
  }
}

/** Leaves this device as if it were new; everything stays with the account. */
export async function signOutHere(): Promise<boolean> {
  try {
    await Promise.race([push(), new Promise((_, no) => setTimeout(() => no(new Error('offline')), 8000))])
  } catch {
    return false
  }
  stopKeeping?.()
  keepingFor = null
  taking = true
  for (const k of [...MINE, MINE_AT, RECORDS, CARDS, DEVICE, SAME_AT]) save(k, null)
  forgetKept()
  await signOut(auth)
  keptChanged()
  return true
}
