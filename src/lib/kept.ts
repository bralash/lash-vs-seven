import { useSyncExternalStore } from 'react'
import { load, save } from './storage'

/*
 * One player on several devices (lib/account.ts signs them in and does the talking to the database).
 *
 * The rivals record and the cards are counts, and two devices can be counting at once, so nothing is ever copied
 * over anything: each device keeps only what was played on it, and what's shown is every device's part added up.
 * This holds the other devices' parts as they last came in, and who turned out to be the same person as whom.
 */

export interface Part {
  /** that device's rivals record and card counts, as they're stored there */
  r?: string
  c?: string
}
const PARTS = 'lvs_kept_parts'
const SAME = 'lvs_same'

const listeners = new Set<() => void>()
let version = 0
/** something came in from another device */
export function keptChanged() {
  version++
  listeners.forEach((f) => f())
}
export const onKept = (f: () => void) => {
  listeners.add(f)
  return () => void listeners.delete(f)
}
/** Goes up whenever something comes in, for anything worked out from the records. */
export const useKept = () => useSyncExternalStore(onKept, () => version, () => 0)

const parse = <T,>(raw: string | null | undefined, none: T): T => {
  try {
    return raw ? (JSON.parse(raw) as T) : none
  } catch {
    return none
  }
}

/* ── the other devices' parts ── */

/** the other devices' parts, as stored (cheap to compare) */
export const rawParts = () => load(PARTS) ?? ''
/** what the others hold of one of them */
export function otherParts<T>(which: keyof Part): Partial<T>[] {
  return Object.values(parse<Record<string, Part>>(rawParts(), {}))
    .map((p) => parse<Partial<T> | null>(p?.[which], null))
    .filter((p): p is Partial<T> => !!p && typeof p === 'object')
}
export function setParts(parts: Record<string, Part>) {
  const raw = Object.keys(parts).length ? JSON.stringify(parts) : ''
  if (raw === rawParts()) return
  save(PARTS, raw || null)
  keptChanged()
}

/* ── who is the same person: the id they had on a device before it joined → the one they have now ── */

export const rawSame = () => load(SAME) ?? ''
let table: { raw: string; ids: Record<string, string> } = { raw: '', ids: {} }
const same = () => {
  const raw = rawSame()
  if (raw !== table.raw) table = { raw, ids: parse(raw, {}) }
  return table.ids
}
/** A player's id today. */
export function nowId(id: string): string {
  const ids = same()
  for (let k = 0; k < 5 && ids[id]; k++) id = ids[id]
  return id
}
export function learnSame(more: Record<string, string>) {
  const ids = same()
  if (Object.entries(more).every(([a, b]) => a === b || ids[a] === b)) return
  save(SAME, JSON.stringify({ ...ids, ...Object.fromEntries(Object.entries(more).filter(([a, b]) => a !== b)) }))
  keptChanged()
}

/** Everything about the player who was here, for signing out. */
export function forgetKept() {
  for (const k of [PARTS, SAME]) save(k, null)
}
