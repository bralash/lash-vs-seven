import { ref as dbRef, set } from 'firebase/database'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { db } from '../../lib/firebase'
import { useServerOffset } from '../../lib/serverTime'
import { useSound } from '../../lib/sound'
import { useBeforeUnload } from '../../lib/useBeforeUnload'
import { useScrollLock } from '../../lib/useScrollLock'
import type { MatchExit, Me } from '../../lobby/Lobby'
import { playersBySeat, roomPath, type Room } from '../../lobby/rooms'
import { EndScene } from '../../match/EndScene'
import { MatchEnded } from '../../match/MatchEnded'
import { ResultActions } from '../../match/ResultActions'
import { ScoreCard } from '../../match/ScoreCard'
import { useSession } from '../../match/session'
import { shareLink, shareMessage } from '../../match/share'
import type { CardInput } from '../../match/shareCard'
import type { Seated } from '../../match/types'
import { useHold } from '../../match/useHold'
import { useOpponentAway } from '../../match/useOpponentAway'
import { useRivalry } from '../../match/useRivalry'
import { FIRST_MS, decide, freshLive, opsTaps, settle, simulate, tapsOf, type RingLive, type Run, type Seat } from './engine'
import { ringFeats } from './feats'
import type { View } from './ways'
import { FlatRing, Wheel } from './Wheel'
import '../../styles/ring.css'

const GAME = 'ring'

/** online, the other run is judged this far behind (ms), so a tap still on its way isn't taken for a crash */
const GRACE = 1800
/** and shown this far behind */
const SHOWN_LAG = 300

export interface RingState {
  /** games to win the match */
  need: number
  match: number
  live: RingLive
  ready?: Record<string, boolean>
}

export function initialRingState(need = 2, match = 1): RingState {
  return { need, match, live: freshLive() }
}

/** once you're out and they're still going, the wheel shows their run after this long (ms) */
const WATCH_AFTER = 1300

const runTime = (live: RingLive, now: () => number) => (live.start ? Math.round(now() - live.start) : -FIRST_MS)

/* ── the match ── */

export function RingMatch({ room, me, exit }: { room: Room; me: Me; exit: MatchExit }) {
  const st = room.state as unknown as RingState
  const live = st.live
  const session = useSession(GAME, room.code)
  const vsOps = !!session.bot
  const online = !session.local && !vsOps
  const level = session.level ?? 'medium'
  const { play: sound } = useSound()
  const seats = playersBySeat(room)
  const mine = me.seat as Seat
  const theirs = (1 - mine) as Seat
  const opp = seats[theirs]
  const oppName = opp?.name ?? 'Ops'

  const over = !!live.result
  const showResults = useHold(over, 2600)
  const abandoned = room.status === 'abandoned'
  const inMatch = !abandoned && !over
  useBeforeUnload(inMatch)
  useScrollLock(inMatch)
  const awaySecs = useOpponentAway(GAME, room.code, online ? opp : null, inMatch)
  const offset = useServerOffset()
  const offsetRef = useRef(offset)
  offsetRef.current = offset
  const now = useCallback(() => Date.now() + offsetRef.current, [])

  const liveRef = useRef(live)
  liveRef.current = live
  /** your taps this game (ms into the run), kept here as you make them */
  const myTaps = useRef<{ g: number; taps: number[] }>({ g: live.g, taps: [] })
  if (myTaps.current.g !== live.g) myTaps.current = { g: live.g, taps: [] }
  /** Ops' taps for this game, worked out when it starts */
  const ops = useMemo(() => (vsOps ? opsTaps(live.seed, level) : []), [vsOps, live.seed, level])
  const [, setTick] = useState(0)
  const [banner, setBanner] = useState<{ text: string; mine: boolean; n: number } | null>(null)

  // the first game: the host (or this phone, against Ops) sets it going
  useEffect(() => {
    if (live.start || over || !(me.isHost || vsOps)) return
    session.move<RingLive>((cur) => (cur.start || cur.result ? undefined : { ...cur, start: now() + FIRST_MS })).catch(() => {})
  }, [live.start, over, me.isHost, vsOps, session, now])

  /** the two runs as this phone sees them: yours to the moment, theirs as far as their taps can be trusted */
  const runsAt = useCallback(
    (t: number) => {
      const l = liveRef.current
      const theirTaps = vsOps ? ops : tapsOf(l, l.g, theirs)
      const me_ = simulate(l.seed, myTaps.current.taps, t)
      const them = simulate(l.seed, theirTaps, online ? t - GRACE : t)
      const shown = online ? simulate(l.seed, theirTaps, t - SHOWN_LAG) : them
      return { me_, them, shown, theirTaps }
    },
    [vsOps, ops, theirs, online],
  )

  const lag = online ? SHOWN_LAG : 0
  /** their run, as the small ring shows it */
  const readTheirs = useCallback((): View => {
    const l = liveRef.current
    const t = runTime(l, now)
    const { shown, theirTaps } = runsAt(t)
    return { g: l.g, seat: theirs, seed: l.seed, taps: theirTaps, run: shown, t: t < 0 ? t : Math.max(0, t - lag) }
  }, [now, runsAt, theirs, lag])
  /** what's on the wheel: your run, and theirs once you're out, if they got further */
  const readWheel = useCallback((): View => {
    const l = liveRef.current
    const t = runTime(l, now)
    const { me_, shown } = runsAt(t)
    if (me_.crash !== null && t > me_.crash + WATCH_AFTER && (shown.crash === null || shown.crash > me_.crash)) return { ...readTheirs(), note: oppName }
    return { g: l.g, seat: mine, seed: l.seed, taps: myTaps.current.taps, run: me_, t }
  }, [now, runsAt, readTheirs, mine, oppName])

  /** a tap: dash across */
  const tap = useCallback(() => {
    const l = liveRef.current
    if (l.result || !l.start) return
    const t = Math.round(now() - l.start)
    if (t < 0) return
    const mineRun = simulate(l.seed, myTaps.current.taps, t)
    if (mineRun.crash !== null) return
    const list = myTaps.current.taps
    list.push(t)
    sound('tap')
    if (online) set(dbRef(db, `${roomPath(GAME, room.code)}/state/live/runs/g${l.g}/s${mine}/k${list.length - 1}`), t).catch(() => {})
  }, [now, online, room.code, mine, sound])

  // keys on a computer: space or any arrow
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.repeat) return
      if (e.key === ' ' || e.key.startsWith('Arrow') || e.key === 'Enter') {
        e.preventDefault()
        tap()
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [tap])

  // the frame loop: draw, sounds, and settling the game once it's decided
  const sent = useRef(0)
  const heard = useRef<{ g: number; id: string | null; out: boolean }>({ g: 0, id: null, out: false })
  useEffect(() => {
    if (showResults) return
    let raf = 0
    const frame = () => {
      raf = requestAnimationFrame(frame)
      const l = liveRef.current
      if (!l.start || l.result) return
      const t = now() - l.start
      if (t < 0) return
      const { me_, them } = runsAt(t)
      // your pick-ups and your crash
      if (heard.current.g !== l.g) heard.current = { g: l.g, id: null, out: false }
      if (me_.last && me_.last.id !== heard.current.id) {
        heard.current.id = me_.last.id
        sound(me_.last.bonus ? 'findBig' : 'ping')
      }
      if (me_.crash !== null && !heard.current.out) {
        heard.current.out = true
        sound('boom')
        navigator.vibrate?.(80)
      }
      const runs: [Run, Run] = mine === 0 ? [me_, them] : [them, me_]
      const w = decide(runs[0], runs[1])
      if (w !== null && sent.current !== l.g) {
        sent.current = l.g
        const g = l.g
        session.move<RingLive>((cur) => settle(cur, g, w, runs, st.need, now())).catch(() => {})
      }
    }
    raf = requestAnimationFrame(frame)
    return () => cancelAnimationFrame(raf)
  }, [showResults, now, runsAt, mine, session, st.need, sound])

  // the words round the rings (who's out, who needs what) keep up a few times a second; the rings draw every frame
  useEffect(() => {
    if (showResults) return
    const id = setInterval(() => setTick((n) => n + 1), 200)
    return () => clearInterval(id)
  }, [showResults])

  // a game settled: the banner
  const seen = useRef(live.last?.g ?? 0)
  useEffect(() => {
    const last = live.last
    if (!last || last.g === seen.current) return
    seen.current = last.g
    const [a, b] = [last.scores[mine], last.scores[theirs]]
    const iWon = last.winner === mine
    if (!live.result) sound(last.winner === -1 ? 'tick' : iWon ? 'find' : 'error')
    const text = last.winner === -1 ? `Level on ${a} · again` : iWon ? `You take it · ${a} to ${b}` : `${oppName} takes it · ${b} to ${a}`
    const n = Date.now()
    setBanner({ text, mine: iWon, n })
    setTimeout(() => setBanner((x) => (x?.n === n ? null : x)), 2800)
  }, [live.last, live.result, mine, theirs, oppName, sound])

  /* ── screens ── */

  const t = live.start ? now() - live.start : -FIRST_MS
  const { me_, shown, them } = runsAt(Math.round(t))
  const scoreOf = (s: Seat) => (st.need > 1 ? live.wins[s] : s === mine ? me_.score : shown.score)
  const card = (s: Seat) => (
    <ScoreCard p={seats[s]} you={s === mine} value={scoreOf(s)} meta={st.need > 1 ? `Games · first to ${st.need}` : 'Points'} />
  )
  if (abandoned && !over) {
    return (
      <MatchEnded
        room={room}
        me={me}
        seats={seats}
        exit={exit}
        scoreboard={
          <>
            {card(0)}
            <span className="mt-ended__vs" aria-hidden="true">vs</span>
            {card(1)}
          </>
        }
      />
    )
  }
  if (showResults) return <Results room={room} me={me} st={st} seats={seats} exit={exit} />

  const running = live.start > 0 && t >= 0 && !over
  const imOut = me_.crash !== null
  const theyreOut = them.crash !== null
  // (one short line, always: a status that wrapped onto two would nudge the ring)
  let status: string
  if (over) status = ''
  else if (!live.start || t < 0) status = live.g === 1 ? 'Get ready' : `Game ${live.g}`
  else if (imOut && theyreOut) status = 'Both out'
  else if (imOut) status = `You’re out · ${oppName} needs ${me_.score + 1}`
  else if (theyreOut) status = `${oppName}’s out · get ${them.score + 1}`
  else status = 'Dodge the barriers'

  return (
    <main className="ring">
      <div className="mt-hud">
        {card(0)}
        <div className="ring-to">
          <div className="ring-opp"><FlatRing read={readTheirs} p={opp} mini label={`${oppName}’s ring`} /></div>
          <span className="label">{st.need > 1 ? `Game ${live.g}` : 'One game'}</span>
        </div>
        {card(1)}
      </div>
      <p className={`ring-status${imOut && !theyreOut && running ? ' ring-status--out' : ''}`} role="status">
        {status}
      </p>

      <Wheel read={readWheel} players={seats} mine={mine} />
      {/* the whole page is the button (the wheel is behind it, the scores in front); the pad at the bottom keeps thumbs off the ring */}
      <div
        className="ring-stage"
        onPointerDown={(e) => {
          e.preventDefault()
          tap()
        }}
      >
        <div className="ring-pad" aria-hidden="true">
          <span className="ring-pad__word">Tap</span>
          {live.g === 1 && t < 6000 && !over && <p className="ring-hint">Tap to dash in and out · gold stars score</p>}
        </div>
      </div>
      {banner && (
        <div key={banner.n} className={`ring-banner${banner.mine ? ' ring-banner--mine' : ''}`} aria-hidden="true">
          {banner.text}
        </div>
      )}
      {awaySecs !== null && opp && (
        <p className="mt-banner" role="status">
          {opp.name} disconnected · ending the match in {awaySecs}s unless they’re back
        </p>
      )}
    </main>
  )
}

/* ── Match results ──────────────────────────────────────────────────── */

function Results({ room, me, st, seats, exit }: { room: Room; me: Me; st: RingState; seats: [Seated | null, Seated | null]; exit: MatchExit }) {
  const { play: sound } = useSound()
  const session = useSession(GAME, room.code)
  const l = st.live
  const winner = (l.result?.winner ?? (l.wins[0] >= l.wins[1] ? 0 : 1)) as Seat
  const iWon = winner === me.seat
  const opp = seats[me.seat === 0 ? 1 : 0]

  const cheered = useRef(false)
  useEffect(() => {
    if (iWon && !cheered.current) {
      cheered.current = true
      sound('findBig')
    }
  }, [iWon, sound])

  const ready = st.ready ?? {}
  const imReady = !!ready[me.id]
  const oppReady = !!(opp && ready[opp.id])
  const dealt = useRef(false)
  useEffect(() => {
    if (!me.isHost || dealt.current || !imReady || !oppReady) return
    dealt.current = true
    session.start({ ...initialRingState(st.need, st.match + 1) })
  }, [session, me.isHost, imReady, oppReady, st.need, st.match])

  const names: [string, string] = [seats[0]?.name ?? 'You', seats[1]?.name ?? 'Ops']
  const rivalry = useRivalry(GAME, room, me, seats, winner, st.match, ringFeats(l))
  // one game: the points; a series: the games
  const one = st.need === 1
  const shownScore: [number, number] = one && l.last ? l.last.scores : l.wins
  const scoreLine = `${shownScore[0]} — ${shownScore[1]}`
  const top = l.top ?? [0, 0]
  const chain = l.chain ?? [0, 0]
  const card: CardInput = {
    game: 'Ring Dash',
    winner,
    scoreLine,
    link: shareLink(GAME),
    rivalry: rivalry?.card,
    players: [0, 1].map((k) => ({ name: names[k], seat: k as 0 | 1, score: String(shownScore[k]), meta: one ? 'points' : 'games' })) as CardInput['players'],
    detail: { kind: 'rounds', rows: [0, 1].map((k) => ({ word: names[k], seat: k as Seat, note: `best ${top[k]} · ${chain[k]} in a row` })) },
  }

  return (
    <EndScene
      game={GAME}
      winner={winner}
      party={iWon}
      note={<>Match {st.match} · {one ? 'one game' : `first to ${st.need}`}</>}
      title={iWon ? 'You win' : `${seats[winner]?.name ?? 'Ops'} wins`}
      cast={
          <>
            <ScoreCard p={seats[0]} you={me.seat === 0} value={shownScore[0]} meta={`Best ${top[0]}`} />
            <ScoreCard p={seats[1]} you={me.seat === 1} value={shownScore[1]} meta={`Best ${top[1]}`} />
          </>
        }
      rivalry={rivalry}
      actions={
        <ResultActions
          card={card}
          message={shareMessage('Ring Dash', GAME, names, winner, scoreLine)}
          oppName={opp?.name}
          imReady={imReady}
          oppReady={oppReady}
          oppGone={!session.bot && (room.status === 'abandoned' || !opp?.online)}
          onReady={() => {
            sound('tap')
            session.ready(me.id)
          }}
          onLeave={exit.now}
        />
      }
    />
  )
}
