import { goOffline } from 'firebase/database'
import { useLayoutEffect, useMemo, useRef, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { TopBar } from '../components/TopBar'
import type { OpsStyle } from '../components/OpsFace'
import { db } from '../lib/firebase'
import type { Me } from '../lobby/Lobby'
import type { Room } from '../lobby/rooms'
import { RingMatch, initialRingState, type RingState } from '../games/ring/RingMatch'
import { FlatRing, Wheel } from '../games/ring/Wheel'
import { lapStart, opsTaps, simulate } from '../games/ring/engine'
import { useServerOffset } from '../lib/serverTime'
import { LooksProvider } from '../match/looks'
import { LocalSessionProvider, type Session } from '../match/session'

// Dev-only: a Ring Dash match against Ops that lives in this page and touches no database (route: /dev/ring).
// ?auto taps for you; ?lap=12 shows only the wheel, that far into a run; ?flat the flat ring.

// a match won against Ops pays chips in the live database: this page never reaches it (and startedAt, years from now,
// makes every match here too short to pay)
goOffline(db)

const LOOKS: Record<string, OpsStyle> = { p0: 'anansi', p1: 'queen' }

export default function RingLab() {
  const [params] = useSearchParams()
  const lap = Number(params.get('lap') ?? 0)
  const [state, setState] = useState<RingState>(() => {
    const st = initialRingState(Number(params.get('need') ?? 2))
    return { ...st, live: { ...st.live, seed: Number(params.get('seed') ?? 5) } }
  })
  const cur = useRef(state)
  const put = (s: RingState) => setState((cur.current = s))
  const session = useMemo<Session>(() => ({
    local: false,
    bot: true,
    level: (params.get('level') as Session['level']) ?? 'medium',
    move: async (mutate) => {
      const next = mutate(cur.current.live as never) as RingState['live'] | undefined
      if (next) put({ ...cur.current, live: next })
      return !!next
    },
    ready: () => put(initialRingState(cur.current.need, cur.current.match + 1)),
    start: (s) => put(s as unknown as RingState),
  }), [params])
  useLayoutEffect(() => document.documentElement.style.setProperty('--ground', '#b9a5ff'), [])
  const players = Object.fromEntries(['You', 'Ops'].map((name, i) => [`p${i}`, { id: `p${i}`, name, seat: i, online: true, joinedAt: 0 }]))
  const room = { game: 'ring', code: 'LAB1', status: 'playing', hostId: 'p0', createdAt: 0, startedAt: 4e12, seatCount: 2, players, state } as unknown as Room
  const me: Me = { id: 'p0', seat: 0, seatN: 0, isHost: true }

  // a run that never misses, tapped for real through the page
  const seed = state.live.seed
  const start = state.live.start
  const offset = useServerOffset()
  useLayoutEffect(() => {
    if (!start || !params.has('auto')) return
    const taps = opsTaps(seed, 'hard', () => 0.5)
    const ids = taps.filter((t) => start + t > Date.now() + offset).slice(0, 400).map((t) => setTimeout(() => window.dispatchEvent(new KeyboardEvent('keydown', { key: ' ' })), start + t - Date.now() - offset))
    return () => ids.forEach(clearTimeout)
  }, [seed, start, params, offset])

  // ?lap: the wheel by itself, that far into a run that never misses
  const demo = useMemo(() => {
    const taps = opsTaps(seed, 'hard', () => 0.5)
    const go = Date.now() + 2500 // time for the wheel to take over
    return () => {
      const t = Date.now() < go ? Date.now() - go - 500 : Date.now() - go + lapStart(lap)
      return { g: 1, seat: 0 as const, seed, taps, run: simulate(seed, taps, t), t }
    }
  }, [seed, lap])
  return (
    <div className="page lobby home play">
      <TopBar left={<span className="topbar__title">Ring Dash</span>} />
      <LooksProvider value={LOOKS}>
        {params.has('flat') || lap ? (
          <main className="ring">
            <div style={{ height: 130 }} />
            {params.has('flat') ? <div className="ring-board ring-board--flat"><div className="ring-fair" /><FlatRing read={demo} p={players.p0 as never} /></div> : <Wheel read={demo} players={[players.p0, players.p1] as never} mine={0} />}
          </main>
        ) : (
          <LocalSessionProvider value={session}><RingMatch room={room} me={me} exit={{ request: () => {}, now: () => {} }} /></LocalSessionProvider>
        )}
      </LooksProvider>
    </div>
  )
}
