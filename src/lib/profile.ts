import { ref, runTransaction } from 'firebase/database'
import { auth, db, signIn } from './firebase'
import { KEYS, load } from './storage'

/*
 * Who a wallet belongs to, for the admin page: wallets/{uid}/name (the name you play under),
 * seen (when you last opened the app) and first (when we first saw you). Written when the app
 * opens and when you change your name; `google` once you've signed in (just that you have: never which account). Nothing in the game reads them.
 */

/**
 * Is this a test, and not a player? The app served from a developer's own computer (or from it to a phone
 * on the same wifi), or a browser being run by a script. Those used to fill the admin page with "Player XXXXX".
 */
export const isTest = (host: string, scripted: boolean) =>
  scripted || /^(localhost|.+\.localhost|\[::1\]|127\..+|10\..+|192\.168\..+|172\.(1[6-9]|2\d|3[01])\..+)$/.test(host)

let last: string | null = null

export function touchProfile() {
  if (isTest(location.hostname, !!navigator.webdriver)) return
  const name = load(KEYS.name)?.trim().slice(0, 24) || ''
  // once per page load, plus again whenever the name changes
  const google = !!auth.currentUser && !auth.currentUser.isAnonymous
  const what = `${google}${auth.currentUser?.uid ?? ''}${name}`
  if (last === what) return
  last = what
  signIn()
    .then((uid) =>
      runTransaction(
        ref(db, `wallets/${uid}`),
        (cur: Record<string, unknown> | null) => {
          // a wallet starts at 0 chips, as payOut would make it; the server retries this with the
          // real wallet if one exists, so nothing in it is lost
          const w = cur ?? { chips: 0 }
          const now = Date.now()
          return { ...w, chips: w.chips ?? 0, ...(name ? { name } : {}), ...(auth.currentUser && !auth.currentUser.isAnonymous ? { google: true } : {}), seen: now, first: (w.first as number | undefined) ?? now }
        },
        { applyLocally: false },
      ),
    )
    .catch(() => {})
}
