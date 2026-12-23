import { load, save } from './storage'

/** The last games played on this device, newest first, for the homepage's "Play again" row. */
export interface Recent {
  slug: string
  /** the last match was against Ops, so Play again goes straight to that setup */
  ops?: boolean
}

const KEY = 'lvs_recent'
const KEEP = 3

export function recentGames(): Recent[] {
  try {
    const list: unknown = JSON.parse(load(KEY) ?? '[]')
    return Array.isArray(list) ? list.filter((r): r is Recent => typeof r?.slug === 'string').slice(0, KEEP) : []
  } catch {
    return []
  }
}

export function playedGame(slug: string, ops: boolean) {
  save(KEY, JSON.stringify([ops ? { slug, ops } : { slug }, ...recentGames().filter((r) => r.slug !== slug)].slice(0, KEEP)))
}
