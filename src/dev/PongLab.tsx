import { goOffline } from 'firebase/database'
import { useEffect, useLayoutEffect, useMemo, useRef, useState, type ComponentProps } from 'react'
import { useSearchParams } from 'react-router-dom'
import type { OpsStyle } from '../components/OpsFace'
import { TopBar } from '../components/TopBar'
import { Court } from '../games/pong/Court'
import { PongMatch, initialPongState, type PongState } from '../games/pong/PongMatch'
import { plan, timing } from '../games/pong/engine'
import { pointKey, serverOf } from '../games/pingpong/engine'
import { db } from '../lib/firebase'
import type { Me } from '../lobby/Lobby'
import type { Room } from '../lobby/rooms'
import { LooksProvider } from '../match/looks'
import { LocalSessionProvider, type Session } from '../match/session'

// Dev-only: a Ping Pong match against Ops that lives in this page and touches no database (route: /dev/pong).
// ?place=0-3 picks where, ?level=easy|medium|hard, ?need= games to win, ?me= and ?them= who plays,
// ?last one point from winning, ?seat=1 the other phone of an online match (somebody serves, nobody answers you), ?flat the flat table phones without 3D get, ?auto=1 plays your side for you (&edge badly).

// a match won against Ops pays chips in the live database: this page never reaches it (and startedAt, years from now,
// makes every match here too short to pay)
goOffline(db)

const press = (key: string) => window.dispatchEvent(new KeyboardEvent('keydown', { key }))

/** the court, with your side played for you: in good time, now and then a smash */
function AutoCourt(props: ComponentProps<typeof Court>) {
  const read = useRef(props.read)
  read.current = props.read
  useEffect(() => {
    let raf = 0
    const edge = new URLSearchParams(location.search).has('edge') // snatched and scraped: plenty into the net and long
    let aim = edge ? -0.97 : -0.3
    let served = 0
    const go = () => {
      raf = requestAnimationFrame(go)
      const { t, phase, flight: f } = read.current()
      if (phase === 'serve-me' && Date.now() - served > 1500) {
        if (served) press(Math.random() < 0.5 ? 'ArrowLeft' : 'ArrowRight')
        served = Date.now()
      }
      if (phase !== 'rally' || !f || f.by !== 1 || f.fault) return
      const d = timing(f, t)
      if (d === null || d < aim) return
      press(f.to < 0 ? 'ArrowLeft' : 'ArrowRight')
      aim = edge ? [-0.97, 0.5][Math.floor(Math.random() * 2)] : [-0.35, 0.2, -0.05][Math.floor(Math.random() * 3)]
    }
    go()
    return () => cancelAnimationFrame(raf)
  }, [])
  return <Court {...props} />
}

export default function PongLab() {
  const [params] = useSearchParams()
  const looks: Record<string, OpsStyle> = { p0: (params.get('me') ?? 'anansi') as OpsStyle, p1: (params.get('them') ?? 'queen') as OpsStyle }
  const place = Number(params.get('place') ?? 0)
  const [state, setState] = useState<PongState>(() => {
    const st = initialPongState(Number(params.get('need') ?? 1), 1, place)
    return params.has('last') ? { ...st, live: { ...st.live, points: [10, 0] } } : st
  })
  const cur = useRef(state)
  const put = (s: PongState) => setState((cur.current = s))
  const away = params.get('seat') === '1'
  useEffect(() => {
    if (!away) return
    // the other phone serves a while after each point
    const id = setInterval(() => {
      const l = cur.current.live
      if (l.result || serverOf(l) !== 0 || l.shot?.pt === pointKey(l)) return
      put({ ...cur.current, live: { ...l, shot: { id: String(Date.now()), by: 0, at: Date.now(), pt: pointKey(l), f: plan(0, -1, 1, 0, 1, { serve: true }) } } })
    }, 2500)
    return () => clearInterval(id)
  }, [away])
  const session = useMemo<Session>(() => ({
    local: false,
    bot: !away,
    level: (params.get('level') as Session['level']) ?? 'medium',
    move: async (mutate) => {
      const next = mutate(cur.current.live as never) as PongState['live'] | undefined
      if (next) put({ ...cur.current, live: next })
      return !!next
    },
    ready: () => put(initialPongState(cur.current.target, cur.current.match + 1, place)),
    start: (s) => put(s as unknown as PongState),
  }), [params, place, away])
  useLayoutEffect(() => document.documentElement.style.setProperty('--ground', '#ff9a7c'), [])
  const players = Object.fromEntries(['You', 'Ops'].map((name, i) => [`p${i}`, { id: `p${i}`, name, seat: i, online: true, joinedAt: 0 }]))
  const room = { game: 'pong', code: 'LAB1', status: 'playing', hostId: 'p0', createdAt: 0, startedAt: 4e12, seatCount: 2, players, state } as unknown as Room
  const me: Me = away ? { id: 'p1', seat: 1, seatN: 1, isHost: false } : { id: 'p0', seat: 0, seatN: 0, isHost: true }
  return (
    <div className="page lobby home play">
      <TopBar left={<span className="topbar__title">Ping Pong</span>} />
      <LooksProvider value={looks}>
        <LocalSessionProvider value={session}><PongMatch room={room} me={me} exit={{ request: () => {}, now: () => {} }} court={params.has('flat') ? null : params.has('auto') ? AutoCourt : Court} /></LocalSessionProvider>
      </LooksProvider>
    </div>
  )
}
