import { goOffline } from 'firebase/database'
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { TopBar } from '../components/TopBar'
import type { OpsStyle } from '../components/OpsFace'
import { ludoBrain, ludoSense } from '../games/ludo/bot'
import type { Live } from '../games/ludo/engine'
import { LudoMatch, initialLudoState, type LudoState } from '../games/ludo/LudoMatch'
import { db } from '../lib/firebase'
import type { Me } from '../lobby/Lobby'
import type { Room } from '../lobby/rooms'
import { LooksProvider } from '../match/looks'
import { TauntLayer, visit } from '../match/Taunts'
import { launch, ownThrow, ThrowLayer } from '../match/Throws'
import { UltEarn, UltLayer, unleash } from '../match/Ultimates'
import { LocalSessionProvider, WATCH_SESSION, type Session } from '../match/session'

// Dev-only: Ludo matches that live in this page and touch no database (route: /dev/ludo).
// ?mode=local (default, ?n=2–4), ops (?level=) or online (this page is seat 0, ?seat=1 another phone, ?watch a watcher).
// ?at=<one of SPOTS> starts from a set position; reloading comes back to it, as a refresh online would.
// window.ludo.state() reads the match, window.ludo.set(live) changes it.

// ?me=goat dresses the first player; moves.ult(at?), moves.taunt(from?, to?, line?, at?) and moves.hurl() in the console play a
// character's moves, and `at` (ms) freezes them there to look at (reload to go on).

// nothing here may reach the live database, and startedAt, years from now, keeps matches too short to pay chips
goOffline(db)

const LOOKS: Record<string, OpsStyle> = { p0: 'anansi', p1: 'queen', p2: 'trotro', p3: 'bat' }

/** stops everything on the page `at` ms from now: every animation held, every timer dropped */
const freeze = (at?: number) => {
  if (at === undefined) return
  setTimeout(() => {
    document.getAnimations().forEach((a) => a.pause())
    for (let id = Number(setTimeout(() => {}, 0)); id > 0; id--) clearTimeout(id)
  }, at)
}
;(window as { moves?: unknown }).moves = {
  ult: (at?: number, from = 'p0') => (unleash(from, true), freeze(at)),
  /** the second one, whatever's next */
  ult2: (at?: number, from = 'p0') => (unleash(from, true, true), freeze(at)),
  taunt: (from = 'p0', to = 'p1', line = 0, at?: number) => (visit(from, to, line, true), freeze(at)),
  hurl: (from = 'p0', to = 'p1', at?: number) => (launch(from, to, ownThrow(LOOKS[from]) ?? 'tomato', true), freeze(at)),
}

// two players: seat 0 is yellow, seat 1 is blue. Yellow's square p faces blue's p + 26 on the same spot
const SPOTS: Record<string, Partial<Live>> = {
  /** a six just rolled, a token out */
  six: { tokens: { yellow: [10, 0, 0, 0], blue: [40, 0, 0, 0] }, rolled: true, hand: [6], again: true, die: { v: 6, s: 0, n: 1 } },
  /** 6 and 4 in hand: ten back from 20 is blue's token */
  back: { tokens: { yellow: [20, 0, 0, 0], blue: [36, 0, 0, 0] }, rolled: true, hand: [6, 4], again: false, die: { v: 4, s: 0, n: 2 } },
  /** just out, blue one behind on the square yellow never visits, and a 1 */
  exit: { tokens: { yellow: [1, 0, 0, 0], blue: [26, 0, 0, 0] }, rolled: true, hand: [1], again: false, die: { v: 1, s: 0, n: 2 } },
  /** the turn after: one square on, and a 2 */
  exit2: { tokens: { yellow: [2, 0, 0, 0], blue: [26, 0, 0, 0] }, rolled: true, hand: [2], again: false, die: { v: 2, s: 0, n: 2 } },
  /** 6 and 1 in hand, blue five ahead: six past it and one back is not allowed */
  past: { tokens: { yellow: [10, 20, 0, 0], blue: [41, 0, 0, 0] }, rolled: true, hand: [6, 1], again: false, die: { v: 1, s: 0, n: 2 } },
  /** 6 and 2 in hand: the 2 kicks, and the 6 still brings one out (before or after) */
  both: { tokens: { yellow: [10, 0, 0, 0], blue: [38, 0, 0, 0] }, rolled: true, hand: [6, 2], again: false, die: { v: 2, s: 0, n: 2 } },
  /** nearly home; a 3 lands across from blue (a line kick back round the lap) */
  line: { tokens: { yellow: [45, 0, 0, 0], blue: [28, 0, 0, 0] }, rolled: true, hand: [3], again: false, die: { v: 3, s: 0, n: 2 } },
  /** a 3 counts straight on to blue: kicked without asking */
  hit: { tokens: { yellow: [10, 0, 0, 0], blue: [39, 0, 0, 0] }, rolled: true, hand: [3], again: false, die: { v: 3, s: 0, n: 2 } },
  /** four dice */
  many: { tokens: { yellow: [10, 3, 0, 0], blue: [40, 0, 0, 0] }, rolled: true, hand: [6, 6, 6, 4], again: false, die: { v: 4, s: 0, n: 4 } },
}

/** as the database hands things back: nothing empty in it, and undefined refused */
function stored<T>(v: T): T {
  if (Array.isArray(v)) return v.map(stored) as T
  if (!v || typeof v !== 'object') return v
  const out: Record<string, unknown> = {}
  for (const [k, x] of Object.entries(v)) {
    if (x === undefined) throw new Error(`the database refuses undefined: ${k}`)
    if (!(Array.isArray(x) && !x.length)) out[k] = stored(x)
  }
  return out as T
}

export default function LudoLab() {
  const [params] = useSearchParams()
  const mode = params.get('mode') ?? 'local'
  LOOKS.p0 = (params.get('me') as OpsStyle | null) ?? 'anansi'
  const n = mode === 'ops' ? 2 : Number(params.get('n') ?? 2)
  const level = (params.get('level') as Session['level']) ?? 'hard'
  const [state, setState] = useState<LudoState>(() => {
    const s = initialLudoState('quick', 'yellow', 1, [0, 1, 2, 3].slice(0, n))
    return { ...s, live: { ...s.live, ...SPOTS[params.get('at') ?? ''] } }
  })
  const cur = useRef(state)
  const session = useMemo<Session>(() => {
    const put = (s: LudoState) => setState((cur.current = s))
    ;(window as { ludo?: unknown }).ludo = { state: () => cur.current, set: (l: Partial<Live>) => put({ ...cur.current, live: { ...cur.current.live, ...l } }) }
    return {
      local: mode === 'local',
      bot: mode === 'ops',
      level,
      move: async (mutate) => {
        if (mode === 'online') await new Promise((r) => setTimeout(r, 90))
        const next = mutate(cur.current.live as never) as Live | undefined
        if (next) put({ ...cur.current, live: stored(next) })
        return !!next
      },
      ready: () => put(initialLudoState('quick', 'yellow', cur.current.match + 1, [0, 1, 2, 3].slice(0, n))),
      start: () => {},
    }
  }, [mode, n, level])

  useEffect(() => {
    const go = mode === 'ops' ? ludoBrain(state as never, level!) : null
    if (!go) return
    const t = setTimeout(() => session.move(go as never), 900)
    return () => clearTimeout(t)
  }, [state, mode, level, session])

  useLayoutEffect(() => document.documentElement.style.setProperty('--ground', '#ff9a7c'), [])
  const names = mode === 'ops' ? ['You', 'Ops'] : ['Emmanuel', 'Abena', 'Kwabena Mensah', 'Yaa'].slice(0, n)
  const players = Object.fromEntries(names.map((name, i) => ['p' + i, { id: 'p' + i, name, seat: i, online: true, joinedAt: 0 }]))
  const room = { game: 'ludo', code: 'LAB', status: 'playing', hostId: 'p0', createdAt: 1, startedAt: 4e12, seatCount: n, players, state } as unknown as Room
  const seat = Number(params.get('seat') ?? 0)
  return (
    <div className="page lobby home play">
      <TopBar left={<span className="topbar__title">Ludo</span>} />
      <LooksProvider value={LOOKS}>
        <LocalSessionProvider value={params.has('watch') ? WATCH_SESSION : session}>
          <LudoMatch room={room} me={{ id: 'p' + seat, seat, seatN: seat, isHost: !seat } as Me} exit={{ request: () => {}, now: () => {} }} />
        </LocalSessionProvider>
        <ThrowLayer me={null} />
        <TauntLayer me={null} />
        <UltLayer me={null} />
        <UltEarn room={room} sense={ludoSense} />
      </LooksProvider>
    </div>
  )
}
