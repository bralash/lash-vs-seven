import { goOffline } from 'firebase/database'
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { TopBar } from '../components/TopBar'
import type { OpsStyle } from '../components/OpsFace'
import { choose, memoryBrain } from '../games/memory/bot'
import { ask, type Live, type Size } from '../games/memory/engine'
import { MemoryMatch, initialMemoryState, type MemoryState } from '../games/memory/MemoryMatch'
import { db } from '../lib/firebase'
import type { Me } from '../lobby/Lobby'
import type { Room } from '../lobby/rooms'
import { LooksProvider } from '../match/looks'
import { LocalSessionProvider, WATCH_SESSION, type Session } from '../match/session'

// Dev-only: Memory matches that live in this page and touch no database (route: /dev/memory).
// ?size=6; ?mode=ops (default), local (pass & play) or online (this page is seat 0, ?seat=1 the other phone, ?watch a
// watcher; the other phones are on this page too, unseen). ?auto plays your side too, ?auto=300 faster.

// nothing here may reach the live database, and startedAt, years from now, keeps matches too short to pay chips
goOffline(db)

const LOOKS: Record<string, OpsStyle> = { p0: 'anansi', p1: 'queen' }

export default function MemoryLab() {
  const [params] = useSearchParams()
  const mode = params.get('mode') ?? 'ops'
  const size = (params.get('size') === '6' ? 6 : 4) as Size
  const level = (params.get('level') as Session['level']) ?? 'medium'
  const [state, setState] = useState<MemoryState>(() => initialMemoryState(size))
  const cur = useRef(state)
  const session = useMemo<Session>(() => {
    const put = (s: MemoryState) => setState((cur.current = s))
    return {
      local: mode === 'local',
      bot: mode === 'ops',
      level,
      move: async (mutate) => {
        // online, a change takes a moment to reach the other phone
        if (mode === 'online') await new Promise((r) => setTimeout(r, 90))
        const next = mutate(cur.current.live as never) as Live | undefined
        if (next) put({ ...cur.current, live: next })
        return !!next
      },
      ready: () => put(initialMemoryState(size, cur.current.match + 1)),
      start: () => {},
    }
  }, [mode, size, level])
  useEffect(() => {
    ;(window as { memory?: () => MemoryState }).memory = () => cur.current // for the browser tests
  }, [])

  // Ops' go, and yours with ?auto
  const auto = params.has('auto')
  useEffect(() => {
    const { live } = state
    if (live.phase !== 'play') return
    const move = mode === 'ops' ? memoryBrain(state as never, level!) : null
    if (move) {
      const t = setTimeout(() => session.move(move as never), 550 + Math.random() * 650)
      return () => clearTimeout(t)
    }
    if (!auto || live.ask || live.part || (mode === 'ops' && live.turn === 1)) return
    const t = setTimeout(() => {
      const i = choose(cur.current.live, 'hard')
      if (mode === 'online') session.move<Live>((c) => ask(c, c.turn, i))
      else (document.querySelector(`[data-card="${i}"]`) as HTMLElement | null)?.click()
    }, Number(params.get('auto')) || 1500)
    return () => clearTimeout(t)
  }, [state, mode, level, auto, session, params])

  useLayoutEffect(() => document.documentElement.style.setProperty('--ground', '#ff9a7c'), [])
  const players = Object.fromEntries((mode === 'ops' ? ['You', 'Ops'] : ['Emmanuel', 'Abena']).map((name, i) => ['p' + i, { id: 'p' + i, name, seat: i, online: true, joinedAt: 0 }]))
  // each phone keeps its lock under its own room code here: one page has one sessionStorage
  const room = (seat: number) => ({ game: 'memory', code: `LAB${seat}`, status: 'playing', hostId: 'p0', createdAt: 1, startedAt: 4e12, seatCount: 2, players, state }) as unknown as Room
  const phone = (seat: 0 | 1) => <MemoryMatch room={room(seat)} me={{ id: 'p' + seat, seat, seatN: seat, isHost: !seat } as Me} exit={{ request: () => {}, now: () => {} }} />
  const mine = params.get('seat') === '1' ? 1 : 0
  return (
    <div className="page lobby home play">
      <TopBar left={<span className="topbar__title">Memory</span>} />
      <LooksProvider value={LOOKS}>
        {params.has('watch') ? (
          <LocalSessionProvider value={WATCH_SESSION}>{phone(0)}</LocalSessionProvider>
        ) : (
          <LocalSessionProvider value={session}>{phone(mine)}</LocalSessionProvider>
        )}
        {mode === 'online' && (
          <div style={{ display: 'none' }} data-other>
            <LocalSessionProvider value={session}>
              {phone(params.has('watch') ? 1 : ((1 - mine) as 0 | 1))}
              {params.has('watch') && phone(0)}
            </LocalSessionProvider>
          </div>
        )}
      </LooksProvider>
    </div>
  )
}
