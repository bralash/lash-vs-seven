import { goOffline, onValue, ref, set } from 'firebase/database'
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { TopBar } from '../components/TopBar'
import type { OpsStyle } from '../components/OpsFace'
import { db } from '../lib/firebase'
import type { Me } from '../lobby/Lobby'
import { roomPath, type Room } from '../lobby/rooms'
import { UnoMatch, initialUnoState, type UnoState, type Wrap } from '../games/uno/UnoMatch'
import { unoBrain } from '../games/uno/bot'
import { colourOf, draw, keep, play, playable, type Live } from '../games/uno/engine'
import { LooksProvider } from '../match/looks'
import { LocalSessionProvider, type Session } from '../match/session'

// Dev-only: an Uno match that lives in this page and touches no database (route: /dev/uno).
// ?n=2|3|4 players (the others play themselves), ?pass one device, ?slow the others wait for `uno.go()`.
// ?seat=0|1: the online game, for a test that swaps the database for a pretend one two tabs share.
// window.uno: { g, set(changes), go() } to put any cards on the table.

// a match won against Ops pays chips in the live database: this page never reaches it (and startedAt, years from now,
// makes every match here too short to pay)
goOffline(db)

const LOOKS: Record<string, OpsStyle> = { p0: 'anansi', p1: 'queen', p2: 'die', p3: 'brute' }
const NAMES = ['Emmanuel', 'Seven', 'Abena', 'Kwabena-Junior']

/** anyone but Ops: the first card that fits */
function plain(g: Live): Live | undefined {
  const s = g.turn
  const c = playable(g, s, g.hands?.[s] ?? [], g.drew === s ? (g.drawn as number) : null)[0]
  if (c !== undefined) return play(g, s, c, { col: colourOf(g.hands![s].find((x) => x < 100) ?? 0) })
  return g.drew === s ? keep(g, s) : draw(g, s)
}

export default function UnoLab() {
  const [params] = useSearchParams()
  const n = Number(params.get('n') ?? 2)
  const pass = params.has('pass')
  const seats = useMemo(() => Array.from({ length: n }, (_, i) => i), [n])
  const [state, setState] = useState<UnoState>(() => initialUnoState(1, seats))
  const cur = useRef(state)
  const put = (s: UnoState) => setState((cur.current = s))
  const session = useMemo<Session>(() => ({
    local: pass,
    bot: !pass,
    level: 'medium',
    move: async (mutate) => {
      const next = mutate(cur.current.live as never) as Wrap | undefined
      if (next) put({ ...cur.current, live: next })
      return !!next
    },
    ready: () => put(initialUnoState(cur.current.match + 1, seats)),
    start: (s) => put(s as unknown as UnoState),
  }), [pass, seats])
  const g = state.live.g
  const seat = params.get('seat')
  useEffect(() => {
    if (seat === null) return
    const at = ref(db, `${roomPath('uno', 'LAB1')}/state`)
    if (seat === '0') set(at, JSON.parse(JSON.stringify(initialUnoState(1, seats)))).catch(() => {})
    return onValue(at, (s) => s.val() && put(s.val() as UnoState))
  }, [seat, seats])
  const go = () => {
    const now = cur.current.live.g
    if (now.phase !== 'play' || now.turn === 0) return
    const next = n === 2 ? (unoBrain(cur.current as never, 'medium') as ((w: Wrap) => Wrap | undefined) | null)?.(cur.current.live)?.g : plain(now)
    if (next) put({ ...cur.current, live: { g: next } })
  }
  useEffect(() => {
    Object.assign(window, { uno: { get g() { return cur.current.live.g }, set: (x: Partial<Live>) => put({ ...cur.current, live: { g: { ...cur.current.live.g, ...x } } }), go } })
    if (pass || seat !== null || params.has('slow') || g.phase !== 'play' || g.turn === 0) return
    const t = setTimeout(go, 1300)
    return () => clearTimeout(t)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [state])
  useLayoutEffect(() => document.documentElement.style.setProperty('--ground', '#ff7a5c'), [])
  const players = Object.fromEntries(seats.map((i) => [`p${i}`, { id: `p${i}`, name: NAMES[i], seat: i, online: true, joinedAt: 0 }]))
  const room = { game: 'uno', code: 'LAB1', status: 'playing', hostId: 'p0', createdAt: 0, startedAt: 4e12, seatCount: n, players, state } as unknown as Room
  const mine = Number(seat ?? 0) as 0 | 1
  const me: Me = { id: `p${mine}`, seat: mine, seatN: mine, isHost: mine === 0 }
  const match = <UnoMatch room={room} me={me} exit={{ request: () => {}, now: () => {} }} />
  return (
    <div className="page lobby home play">
      <TopBar left={<span className="topbar__title">Uno</span>} />
      <LooksProvider value={LOOKS}>
        {seat !== null ? match : <LocalSessionProvider value={session}>{match}</LocalSessionProvider>}
      </LooksProvider>
    </div>
  )
}
