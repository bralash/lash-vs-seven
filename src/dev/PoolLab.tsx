import { goOffline } from 'firebase/database'
import { useLayoutEffect, useMemo, useRef, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { TopBar } from '../components/TopBar'
import type { OpsStyle } from '../components/OpsFace'
import { db } from '../lib/firebase'
import type { Me } from '../lobby/Lobby'
import type { Room, Seat } from '../lobby/rooms'
import { PoolMatch, initialPoolState, type PoolState } from '../games/pool/PoolMatch'
import { OFF, R, rack } from '../games/pool/physics'
import { freshLive, playShot, type Live } from '../games/pool/rules'
import { LooksProvider } from '../match/looks'
import { LocalSessionProvider, type Session } from '../match/session'

// Dev-only: a Pool match that lives in this page and touches no database (route: /dev/pool).
// ?at=break|open|mid|hand|eight|win where the frame has got to; ?online a two-phone match seen from seat 0;
// ?theirs the other player's shot; ?need=1 frames to win.

// a finished match pays chips and clears its voice notes in the live database: this page never reaches it
goOffline(db)
// ?flat: as on a phone that's saving data, which gets the flat table
if (new URLSearchParams(location.search).has('flat')) Object.defineProperty(navigator, 'connection', { value: { saveData: true }, configurable: true })

const LOOKS: Record<string, OpsStyle> = { p0: 'anansi', p1: 'queen' }
const seeded = (s: number) => () => ((s = (s * 16807) % 2147483647) / 2147483647)

function begin(at: string, turn: Seat): Live {
  const l = freshLive(turn, 1, undefined, undefined, seeded(11))
  if (at === 'break') return l
  const open = playShot(l, turn, { angle: -Math.PI / 2 + 0.012, power: 1, spin: 0 }, () => 'Ama')!
  const base: Live = { ...open, result: null, turn, broken: true, shot: null, says: null, foul: null, inHand: null }
  if (at === 'open') return base
  const pos = rack(seeded(3)).map(() => OFF)
  const lay = (n: number, x: number, y: number) => ((pos[n * 2] = x), (pos[n * 2 + 1] = y))
  lay(0, 0.42, 1.45)
  lay(8, 0.62, 0.34)
  if (at !== 'eight' && at !== 'win') {
    lay(3, 0.24, 0.3), lay(6, 0.78, 0.86), lay(2, 0.35, 1.02), lay(5, R + 0.004, 1.35)
    lay(11, 0.6, 1.2), lay(14, 0.86, 0.22), lay(9, 0.3, 0.62), lay(12, 0.7, 1.72), lay(15, 0.5, R + 0.003)
  } else {
    lay(8, 0.2, 0.22), lay(0, 0.42, 0.5), lay(11, 0.7, 1.2)
  }
  return { ...base, pos, groups: turn === 0 ? ['solid', 'stripe'] : ['stripe', 'solid'], ...(at === 'hand' ? { inHand: 'anywhere', foul: true, says: 'Kofi hits stripes first · ball in hand' } : {}) }
}

export default function PoolLab() {
  const [params] = useSearchParams()
  const turn: Seat = params.has('theirs') ? 1 : 0
  const [state, setState] = useState<PoolState>(() => ({ ...initialPoolState(Number(params.get('need') ?? 2)), live: begin(params.get('at') ?? 'break', turn) }))
  const cur = useRef(state)
  const put = (s: PoolState) => setState((cur.current = s))
  const session = useMemo<Session>(() => ({
    local: !params.has('online'),
    move: async (mutate) => {
      const next = mutate(cur.current.live as never) as Live | undefined
      if (next) put({ ...cur.current, live: next })
      return !!next
    },
    ready: () => put(initialPoolState(cur.current.target, cur.current.match + 1)),
    start: (s) => put(s as unknown as PoolState),
  }) as Session, [params])
  if (import.meta.env.DEV) (window as { poolLab?: unknown }).poolLab = { state: () => cur.current, session }
  useLayoutEffect(() => {
    document.documentElement.style.setProperty('--ground', '#8fd4ff')
  }, [])
  const players = Object.fromEntries(['Ama', 'Kofi'].map((name, i) => [`p${i}`, { id: `p${i}`, name, seat: i, online: true, joinedAt: 0 }]))
  const room = { game: 'pool', code: 'LAB1', status: 'playing', hostId: 'p0', createdAt: 0, startedAt: Date.now() + 1e12, seatCount: 2, players, state } as unknown as Room
  const me: Me = { id: 'p0', seat: 0, seatN: 0, isHost: true }
  return (
    <div className="page lobby home play">
      <TopBar left={<span className="topbar__title">Pool</span>} />
      <LooksProvider value={LOOKS}>
        <LocalSessionProvider value={session}><PoolMatch room={room} me={me} exit={{ request: () => {}, now: () => {} }} /></LocalSessionProvider>
      </LooksProvider>
    </div>
  )
}
