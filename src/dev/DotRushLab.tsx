import { goOffline } from 'firebase/database'
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import type { OpsStyle } from '../components/OpsFace'
import { TopBar } from '../components/TopBar'
import { opsLine } from '../games/dotrush/bot'
import { movesOf, replay, type DotLive } from '../games/dotrush/engine'
import { DotRushMatch, initialDotRushState, type DotRushState } from '../games/dotrush/DotRushMatch'
import { db } from '../lib/firebase'
import type { Me } from '../lobby/Lobby'
import type { Room } from '../lobby/rooms'
import { LooksProvider } from '../match/looks'
import { LocalSessionProvider, type Session } from '../match/session'

// Dev-only: Dot Rush games that live in this page and touch no database (route: /dev/dotrush).
// ?mode=ops (default) or online (?seat=1 for the other phone; its rival plays by itself, unseen). ?moves=20, ?level=hard,
// ?seed=7 for the same tray every time, ?auto drags lines across the real board for you (?auto=700: one every 700 ms).

// nothing here may reach the live database, and startedAt, years from now, keeps matches too short to pay chips
goOffline(db)

const LOOKS: Record<string, OpsStyle> = { p0: 'anansi', p1: 'queen' }
type Hook = { board3d?: { where(i: number): { x: number; y: number } } }

export default function DotRushLab() {
  const [params] = useSearchParams()
  const mode = params.get('mode') ?? 'ops'
  const moves = Number(params.get('moves') ?? 30)
  const level = (params.get('level') as Session['level']) ?? 'medium'
  const mine = params.get('seat') === '1' ? 1 : 0
  const fresh = (match = 1) => {
    const s = initialDotRushState(moves, match)
    return params.has('seed') ? { ...s, live: { ...s.live, seed: Number(params.get('seed')) } } : s
  }
  const [state, setState] = useState<DotRushState>(() => fresh())
  const cur = useRef(state)
  const session = useMemo<Session>(() => {
    const put = (s: DotRushState) => setState((cur.current = s))
    return {
      local: false,
      bot: mode === 'ops',
      level,
      move: async (mutate) => {
        // online, a change takes a moment to reach the other phone
        if (mode === 'online') await new Promise((r) => setTimeout(r, 90))
        const next = mutate(cur.current.live as never) as DotLive | undefined
        if (next) put({ ...cur.current, live: next })
        return !!next
      },
      ready: () => put(fresh(cur.current.match + 1)),
      start: () => {},
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mode, level])
  useEffect(() => {
    ;(window as { dotrush?: () => DotRushState }).dotrush = () => cur.current // for the browser tests
  }, [])

  // a finger, for ?auto: real pointer events along a line of the board
  useEffect(() => {
    if (!params.has('auto')) return
    let alive = true
    const every = Number(params.get('auto')) || 1500
    const go = async () => {
      while (alive) {
        await new Promise((r) => setTimeout(r, every))
        const el = document.querySelector('.dr-touch.ch-board--live')
        const beads = (window as Hook).board3d
        if (!el) continue
        const l = cur.current.live
        const line = opsLine(replay(l.seed, movesOf(l, mine)).board.dots, 'hard')
        const flat = el.querySelector('.dr-board')!.getBoundingClientRect()
        const spot = (i: number) => beads?.where(i) ?? { x: flat.left + ((i % 6) + 0.5) * (flat.width / 6), y: flat.top + (Math.floor(i / 6) + 0.5) * (flat.height / 6) }
        const send = (type: string, i: number) => el.dispatchEvent(new PointerEvent(type, { bubbles: true, cancelable: true, pointerId: 1, pointerType: 'touch', clientX: spot(i).x, clientY: spot(i).y }))
        send('pointerdown', line[0])
        for (const i of line.slice(1)) {
          await new Promise((r) => setTimeout(r, Math.min(60, every / 12)))
          send('pointermove', i)
        }
        await new Promise((r) => setTimeout(r, Math.min(150, every / 6)))
        send('pointerup', line[line.length - 1])
      }
    }
    go()
    return () => void (alive = false)
  }, [params, mine])

  // the rival on the other phone
  useEffect(() => {
    if (mode !== 'online') return
    const t = setInterval(() => {
      const l = cur.current.live
      const s = 1 - mine
      const list = movesOf(l, s as 0 | 1)
      if (!l.start || Date.now() < l.start + 3000 || l.result || list.length >= l.moves) return
      const line = opsLine(replay(l.seed, list).board.dots, 'medium')
      session.move<DotLive>((c) => (c.result ? undefined : { ...c, m: { ...c.m, ['s' + s]: [...list, line.join('.')] } }))
    }, Number(params.get('rival')) || 2300)
    return () => clearInterval(t)
  }, [mode, mine, session, params])

  useLayoutEffect(() => document.documentElement.style.setProperty('--ground', '#fff0c4'), [])
  const players = Object.fromEntries((mode === 'ops' ? ['You', 'Ops'] : ['Emmanuel', 'Abena']).map((name, i) => ['p' + i, { id: 'p' + i, name, seat: i, online: true, joinedAt: 0 }]))
  const room = { game: 'dotrush', code: 'LAB', status: 'playing', hostId: 'p' + mine, createdAt: 1, startedAt: 4e12, seatCount: 2, players, state } as unknown as Room
  return (
    <div className="page lobby home play">
      <TopBar left={<span className="topbar__title">Dot Rush</span>} />
      <LooksProvider value={LOOKS}>
        <LocalSessionProvider value={session}>
          <DotRushMatch room={room} me={{ id: 'p' + mine, seat: mine, seatN: mine, isHost: true } as Me} exit={{ request: () => {}, now: () => {} }} />
        </LocalSessionProvider>
      </LooksProvider>
    </div>
  )
}
