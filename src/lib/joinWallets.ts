/*
 * Two wallets into one, when a device joins a player who already has one. No database here, so it can be tried on its
 * own. The rules hold it to this: the chips must come to exactly both together, and nothing is owned that neither had.
 */

type Marks = Record<string, true>
interface Climb { s: number; at: number; hearts: number; best: number; got?: Marks; k?: string; champ?: boolean }
interface Missions { w: number; n?: Record<string, number>; s?: Record<string, Marks>; got?: Marks }
export interface AnyWallet {
  chips?: number
  owned?: Marks
  paid?: Record<string, { d: string; t: number; r?: string; w?: boolean }>
  missions?: Missions
  tower?: Climb
  gifts?: Record<string, unknown>
  name?: string
  took?: string
  /** when each was first seen: the player has been here since the earlier */
  first?: number
  [k: string]: unknown
}

/** leaves out what's empty: the database keeps nothing for it */
const some = <T extends object>(o: T): T | undefined => (Object.keys(o).length ? o : undefined)
const tidy = <T extends object>(o: T): T => Object.fromEntries(Object.entries(o).filter(([, v]) => v !== undefined)) as T

function joinMissions(a?: Missions, b?: Missions): Missions | undefined {
  if (!a || !b || a.w !== b.w) return !b || (a && a.w > b.w) ? a : b
  const n = { ...b.n }
  for (const [id, v] of Object.entries(a.n ?? {})) n[id] = Math.max(v, n[id] ?? 0)
  const s = { ...b.s }
  for (const [id, v] of Object.entries(a.s ?? {})) s[id] = { ...s[id], ...v }
  return tidy({ w: a.w, n: some(n), s: some(s), got: some({ ...a.got, ...b.got }) })
}

/** the further climb, with every hill either has been paid for */
function joinClimb(a?: Climb, b?: Climb): Climb | undefined {
  if (!a || !b || a.s !== b.s) return !b || (a && a.s > b.s) ? a : b
  const far = a.best > b.best || (a.best === b.best && (a.at > b.at || (a.at === b.at && a.hearts > b.hearts))) ? a : b
  return tidy({ ...far, got: some({ ...a.got, ...b.got }), champ: a.champ || b.champ || undefined })
}

/** `mine` (this device's, `from` its old id) goes into `theirs` (the account's). */
export function joinWallets(theirs: AnyWallet | null, mine: AnyWallet | null, from: string): AnyWallet {
  const [t, m] = [theirs ?? {}, mine ?? {}]
  return tidy({
    ...t,
    chips: (t.chips ?? 0) + (m.chips ?? 0),
    owned: some({ ...m.owned, ...t.owned }),
    paid: some({ ...m.paid, ...t.paid }),
    gifts: some({ ...m.gifts, ...t.gifts }),
    missions: joinMissions(m.missions, t.missions),
    tower: joinClimb(m.tower, t.tower),
    name: t.name ?? m.name,
    first: t.first && m.first ? Math.min(t.first, m.first) : (t.first ?? m.first),
    took: from,
  })
}
