import { goOffline } from 'firebase/database'
import { useEffect, useLayoutEffect, useMemo, useRef, useState, type ComponentType } from 'react'
import { useSearchParams } from 'react-router-dom'
import type { OpsStyle } from '../components/OpsFace'
import { TopBar } from '../components/TopBar'
import { AmpeMatch, initialAmpeState } from '../games/ampe/AmpeMatch'
import { commitOf, lockIn as ampeLock, key as ampeKey, revealIn as ampeReveal, beatOf, newSalt, type AmpeLive } from '../games/ampe/engine'
import { HoopsMatch, initialHoopsState } from '../games/hoops/HoopsMatch'
import { LEN, bestHold, goldTimes, opsShots, pack, simulate, type HoopsLive, type Shot } from '../games/hoops/engine'
import { FootballMatch, initialFootballState } from '../games/football/FootballMatch'
import { opsFlick } from '../games/football/bot'
import { playFlick, type Live as FootballLive } from '../games/football/rules'
import { ShootoutMatch, initialShootoutState } from '../games/shootout/ShootoutMatch'
import { RUN_MS, diveCommit, lockIn as dive, opsDive, opsShot, revealIn, shoot, shooterOf, shotCommit, type ShootoutLive } from '../games/shootout/engine'
import { gameBySlug } from '../games/registry'
import { db } from '../lib/firebase'
import type { MatchExit, Me } from '../lobby/Lobby'
import type { Room } from '../lobby/rooms'
import { LooksProvider } from '../match/looks'
import { VoiceNotes } from '../match/Voice'
import { LocalSessionProvider, type Session } from '../match/session'

// Dev-only: a whole Football, Shootout, Ampe or Hoops match that lives in this page and touches no database
// (route: /dev/sport?game=football|shootout|ampe|hoops).
// ?mode=ops (default), local (football), or online (?seat=1 the other phone; its rival plays by itself), ?level=hard,
// ?place=0–5 which football ground, ?to= points or goals to win, ?me= and ?them= who plays,
// ?voice adds the mic for voice notes (nothing's sent), ?auto plays your side too, ?flat what a phone without 3D gets.

// nothing here may reach the live database, and startedAt, years from now, keeps matches too short to pay chips
goOffline(db)
if (new URLSearchParams(location.search).has('flat')) Object.defineProperty(navigator, 'connection', { value: { saveData: true }, configurable: true })

type AnyState = { match: number; live: unknown }
type Match = ComponentType<{ room: Room; me: Me; exit: MatchExit }>
const MATCH: Record<string, Match> = { football: FootballMatch, shootout: ShootoutMatch, ampe: AmpeMatch, hoops: HoopsMatch }
const wait = (ms: number) => new Promise((r) => setTimeout(r, ms))
const press = (key: string) => window.dispatchEvent(new KeyboardEvent('keydown', { key }))

export default function SportLab() {
  const [params] = useSearchParams()
  const game = params.get('game') ?? 'football'
  const mode = params.get('mode') ?? 'ops'
  const mine = params.get('seat') === '1' ? 1 : 0
  const level = (params.get('level') as Session['level']) ?? 'medium'
  const to = Number(params.get('to')) || undefined
  const fresh = (match = 1): AnyState => {
    if (game === 'shootout') return initialShootoutState(match)
    if (game === 'ampe') return initialAmpeState(to, match)
    if (game === 'hoops') return initialHoopsState(to, match)
    return initialFootballState(to, match, params.has('place') ? Number(params.get('place')) : undefined)
  }
  const [state, setState] = useState<AnyState>(() => fresh())
  const cur = useRef(state)
  const session = useMemo<Session>(() => {
    const put = (s: AnyState) => setState((cur.current = s))
    return {
      local: mode === 'local',
      bot: mode === 'ops',
      level,
      move: async (mutate) => {
        // online, a change takes a moment to reach the other phone
        if (mode === 'online') await wait(90)
        const next = mutate(cur.current.live as never)
        if (next) put({ ...cur.current, live: next })
        return !!next
      },
      ready: () => put(fresh(cur.current.match + 1)),
      start: () => {},
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mode, level])
  useEffect(() => {
    ;(window as { sport?: () => AnyState }).sport = () => cur.current // for the browser tests
  }, [])

  // the rival on the other phone
  useEffect(() => {
    if (mode !== 'online') return
    const them = (1 - mine) as 0 | 1
    let done = ''
    const t = setInterval(async () => {
      if (game === 'football') {
        const l = cur.current.live as FootballLive
        const k = `${l.shot?.n ?? 0}`
        if (l.result || l.turn !== them || done === k) return
        done = k
        await wait(3500)
        session.move<FootballLive>((c) => playFlick(c, them, opsFlick(c.pos, them, 'medium'), 3))
      } else if (game === 'shootout') {
        const l = cur.current.live as ShootoutLive
        const n = l.n
        if (l.result || !l.start || Date.now() < l.start + 1200 || done === `${n}`) return
        done = `${n}`
        const salt = newSalt()
        const show = async (given: object) => {
          const c = cur.current.live as ShootoutLive
          await wait(Math.max(0, (c.strike ?? 0) - Date.now()) + 60)
          session.move<ShootoutLive>((x) => revealIn(x, n, { [them ? 's1' : 's0']: given }))
        }
        if (shooterOf(n, l.first) === them) {
          const s = opsShot('medium', [])
          const c = await shotCommit(n, s.x, s.y, salt)
          await session.move<ShootoutLive>((x) => shoot(x, n, Date.now() + RUN_MS, c))
          show({ ...s, salt })
        } else {
          const spot = opsDive('medium', [])
          const c = await diveCommit(n, spot, salt)
          await session.move<ShootoutLive>((x) => dive(x, n, them, c))
          while (!(cur.current.live as ShootoutLive).strike) await wait(50)
          show({ spot, salt })
        }
      } else if (game === 'ampe') {
        const l = cur.current.live as AmpeLive
        const n = l.n
        if (l.result || !l.start || Date.now() < l.start || done === `${n}`) return
        done = `${n}`
        const foot = Math.random() < 0.5 ? -1 : 1
        const salt = newSalt()
        const c = await commitOf(n, foot, salt)
        await session.move<AmpeLive>((x) => ampeLock(x, n, them, c))
        await wait(Math.max(0, l.start + beatOf(n) - Date.now()) + 120)
        session.move<AmpeLive>((x) => ampeReveal(x, n, { [ampeKey(them)]: { foot, salt } }, to ?? 10, Date.now()))
      } else if (game === 'hoops') {
        const l = cur.current.live as HoopsLive
        if (l.result || !l.start || done === `${l.g}`) return
        done = `${l.g}`
        for (const [i, shot] of opsShots(l.seed, 'medium').entries())
          setTimeout(() => {
            const c = cur.current.live as HoopsLive
            if (c.g !== l.g || c.result) return
            const all = c.runs?.[`g${l.g}`] ?? {}
            const s = them ? 's1' : 's0'
            setState((cur.current = { ...cur.current, live: { ...c, runs: { ...c.runs, [`g${l.g}`]: { ...all, [s]: { ...all[s], [`k${i}`]: pack(shot) } } } } }))
          }, Math.max(0, l.start + shot.u - Date.now()) + 120)
      }
    }, 100)
    return () => clearInterval(t)
  }, [mode, mine, game, session, to])

  // ?auto: your side, played with real keys and a real finger
  useEffect(() => {
    if (!params.has('auto')) return
    let alive = true
    const go = async () => {
      let done = ''
      while (alive) {
        await wait(60)
        if (game === 'football') {
          const l = cur.current.live as FootballLive
          const el = document.querySelector('.fbm-board')
          if (!el || !((window as { board3d?: unknown }).board3d || el.querySelector('svg')) || l.result || (mode !== 'local' && l.turn !== mine) || !document.querySelector('.fbm-hint') || document.querySelector('.fbm-goal') || done === `${l.shot?.n}`) continue
          await wait(700)
          done = `${l.shot?.n}`
          const f = opsFlick(l.pos, l.turn, 'hard')
          const b3 = (window as { board3d?: { where(x: number, y: number): { x: number; y: number } } }).board3d
          const svg = document.querySelector('.fbm-pitch')
          const r = svg?.getBoundingClientRect()
          const spot = (x: number, y: number) => {
            if (b3?.where) return b3.where(x, y)
            const m = (svg as SVGSVGElement).getScreenCTM()!
            const q = new DOMPoint(14 + (mine ? 1 - x : x) * 300, 14 + ((mine ? 1.55 - y : y) + 0.08) * 300).matrixTransform(m)
            return r ? { x: q.x, y: q.y } : { x: 0, y: 0 }
          }
          const [x, y] = [l.pos[f.disc * 2], l.pos[f.disc * 2 + 1]]
          const send = (type: string, u: number) => {
            const d = u * (0.062 + f.power * 0.3)
            const p = spot(x - Math.cos(f.angle) * d, y - Math.sin(f.angle) * d)
            el.dispatchEvent(new PointerEvent(type, { bubbles: true, cancelable: true, pointerId: 1, pointerType: 'touch', clientX: p.x, clientY: p.y }))
          }
          send('pointerdown', 0)
          for (let k = 1; k <= 14; k++) await wait(45).then(() => send('pointermove', k / 14))
          await wait(300)
          send('pointerup', 1)
        } else if (game === 'shootout') {
          const l = cur.current.live as ShootoutLive
          document.querySelector<HTMLElement>('.so-howto .btn')?.click()
          if (l.result || !l.start || Date.now() < l.start + 700 || l.strike || done === `${l.n}`) continue
          done = `${l.n}`
          if (shooterOf(l.n, l.first) !== mine) {
            press(['a', 'd', 'w', 'q', 'e', 's'][Math.floor(Math.random() * 6)])
            continue
          }
          const side = Math.random() < 0.5 ? 'ArrowLeft' : 'ArrowRight'
          const n = 4 + Math.floor(Math.random() * 3)
          for (let k = 0; k < n; k++) await wait(90).then(() => press(side))
          for (let k = 0; k < Math.random() * 5; k++) await wait(90).then(() => press('ArrowUp'))
          await wait(400)
          press(' ')
        } else if (game === 'ampe') {
          const l = cur.current.live as AmpeLive
          if (l.result || !l.start || Date.now() < l.start + 200 || done === `${l.n}`) continue
          done = `${l.n}`
          press(Math.random() < 0.5 ? 'ArrowLeft' : 'ArrowRight')
        } else if (game === 'hoops') {
          const l = cur.current.live as HoopsLive
          if (l.result || !l.start || done === `${l.g}`) continue
          done = `${l.g}`
          await wait(Math.max(0, l.start + 200 - Date.now()))
          // plays by ear: it knows the spots, not how each shot went, so it goes by the page's own reckoning of its shots
          const shots: Shot[] = []
          const tap = async (side: Shot['side'], ms: number) => {
            const key = side === 'near' ? 'ArrowLeft' : 'ArrowRight'
            const d = Date.now() - l.start
            press(key)
            await wait(ms)
            window.dispatchEvent(new KeyboardEvent('keyup', { key }))
            shots.push({ d, u: Date.now() - l.start, side })
          }
          while (alive && (cur.current.live as HoopsLive).g === l.g && Date.now() < l.start + LEN - 1100) {
            const r = simulate(l.seed, shots, Infinity)
            await wait(Math.max(0, l.start + r.free + 60 - Date.now()))
            if (r.guard && Math.random() < 0.8) {
              await wait(Math.max(0, l.start + r.guard.at + 350 - Date.now()))
              await tap('far', 90)
              await wait(120)
            }
            const t = Date.now() - l.start
            const side = r.pot >= 12 || (r.pot && t > LEN - 5000) || goldTimes(l.seed).some((g) => t > g && t < g + 2500) ? 'near' : 'far'
            await tap(side, bestHold(r.turn[side], r.ride) + (Math.random() - 0.5) * (Number(params.get('auto')) || 110))
          }
        }
      }
    }
    go()
    return () => void (alive = false)
  }, [params, game, mine, mode])

  const looks: Record<string, OpsStyle> = { ['p' + mine]: (params.get('me') ?? 'anansi') as OpsStyle, ['p' + (1 - mine)]: (params.get('them') ?? 'queen') as OpsStyle }
  useLayoutEffect(() => document.documentElement.style.setProperty('--ground', '#fff0c4'), [])
  const players = Object.fromEntries((mode === 'ops' ? ['You', 'Ops'] : ['Emmanuel', 'Abena']).map((name, i) => ['p' + i, { id: 'p' + i, name, seat: i, online: true, joinedAt: 0 }]))
  const room = { game, code: 'LAB', status: 'playing', hostId: 'p' + mine, createdAt: 1, startedAt: 4e12, seatCount: 2, players, state } as unknown as Room
  const Game = MATCH[game]
  return (
    <div className="page lobby home play">
      <TopBar left={<span className="topbar__title">{gameBySlug(game)?.name}</span>} />
      {params.has('voice') && <VoiceNotes game={game} code="LAB" pid={'p' + mine} />}
      <LooksProvider value={looks}>
        <LocalSessionProvider value={session}>
          <Game room={room} me={{ id: 'p' + mine, seat: mine, seatN: mine, isHost: true } as Me} exit={{ request: () => {}, now: () => {} }} />
        </LocalSessionProvider>
      </LooksProvider>
    </div>
  )
}
