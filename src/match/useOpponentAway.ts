import { useEffect, useRef, useState } from 'react'
import { abandonRoom, dropPlayer, isOnline, watchConnected } from '../lobby/rooms'
import { useWatching } from './session'
import type { Seated } from './types'

/** In a race or a real-time game, a player who drops has this long to come back: nobody can play on without them. */
export const RECONNECT_MS = 20_000
/**
 * In a turn-based game nothing is lost by waiting, and switching to WhatsApp for a moment is enough for
 * an iPhone to drop the connection. After the first RECONNECT_MS whoever's waiting can end it (AwayNote).
 */
const TURNS_RECONNECT_MS = 180_000
const TURN_GAMES = new Set(['tictactoe', 'connect4', 'dots', 'othello', 'oware', 'checkers', 'chess', 'quoridor', 'battleship', 'hangman', 'battleword', 'memory', 'pool', 'football', 'golf', 'ludo', 'spar', 'uno'])

/** How long a player of this game has to come back after dropping offline. */
export const reconnectMs = (game: string) => (TURN_GAMES.has(game) ? TURNS_RECONNECT_MS : RECONNECT_MS)

/** no tick for this long and this phone was asleep (or its tab hidden), not waiting */
const ASLEEP_MS = 5_000

/**
 * A clock for each player who's away (`ids`): `over` is called for anyone still gone when it runs out.
 * Time only counts while this phone is awake and connected itself. If both players look at something
 * else and one comes back first, the other gets the full wait from then, not an instant end.
 * Returns the seconds a player has left, or null while they're here.
 */
function useAwayClocks(ids: string[], ms: number, over: (id: string) => void): (id: string) => number | null {
  const since = useRef<Record<string, number>>({})
  const overRef = useRef(over)
  overRef.current = over
  const [, tick] = useState(0)
  const key = ids.join(',')

  useEffect(() => {
    const now = Date.now()
    const away = key ? key.split(',') : []
    // keep the clock running for anyone still away, start it for the newly away, forget the rest
    since.current = Object.fromEntries(away.map((id) => [id, since.current[id] ?? now]))
    if (!away.length) return
    tick((n) => n + 1)
    const restart = () => {
      for (const id of Object.keys(since.current)) since.current[id] = Date.now()
    }
    let up = true
    const stop = watchConnected((on) => {
      if (on && !up) restart()
      up = on
    })
    let last = now
    const t = setInterval(() => {
      const at = Date.now()
      if (at - last > ASLEEP_MS) restart()
      last = at
      if (up)
        for (const [id, from] of Object.entries(since.current)) {
          if (at - from < ms) continue
          since.current[id] = at
          overRef.current(id)
        }
      // most match screens only re-render when the room changes, which it doesn't with someone gone
      tick((n) => n + 1)
    }, 500)
    return () => {
      clearInterval(t)
      stop()
    }
  }, [key, ms])

  return (id) => (since.current[id] === undefined ? null : Math.max(0, Math.ceil((since.current[id] + ms - Date.now()) / 1000)))
}

/** Ends the match (or carries on without them, with two or more left), unless they've just come back. */
export async function giveUpOn(game: string, code: string, id: string) {
  if (await isOnline(game, code, id)) return
  await dropPlayer(game, code, id, 'disconnected')
}

/**
 * While `active` (a round is in progress) and the opponent is offline, counts down reconnectMs(game)
 * and then ends the match for both. Returns the seconds left, or null while they're connected.
 */
export function useOpponentAway(game: string, code: string, opp: Seated | null, active: boolean): number | null {
  // a watcher never ends anyone's match: the players' own phones do that
  // (the hook is called every render, before the &&, so React's hook order never shifts)
  const watching = useWatching()
  const away = active && !watching && !!opp && !opp.online
  const left = useAwayClocks(away ? [opp.id] : [], reconnectMs(game), (id) => {
    isOnline(game, code, id)
      .then((back) => (back ? undefined : abandonRoom(game, code, id, 'disconnected')))
      .catch(() => {})
  })
  return away ? left(opp.id) : null
}

/**
 * useOpponentAway for games for up to four. Every other player still in who drops offline mid-round
 * gets reconnectMs(game) to come back; then they're dropped (dropPlayer): the match carries on without
 * them if two or more are left, otherwise it's over. Returns who's away and the seconds each has left.
 */
export function useAwayPlayers(game: string, code: string, others: Seated[], active: boolean): { id: string; name: string; secs: number }[] {
  const watching = useWatching()
  const away = active && !watching ? others.filter((p) => !p.online) : []
  const left = useAwayClocks(away.map((p) => p.id), reconnectMs(game), (id) => void giveUpOn(game, code, id).catch(() => {}))
  return away.flatMap((p) => {
    const secs = left(p.id)
    return secs === null ? [] : [{ id: p.id, name: p.name, secs }]
  })
}
