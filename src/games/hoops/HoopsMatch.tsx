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
import { Court, type Pop } from './Court'
import { FIRE, FIRST_MS, FLIGHT, LEN, MIN_HOLD, OVER, bestHold, freshLive, opsShots, pack, settle, shotsOf, simulate, went, type HoopsLive, type Run, type Seat, type Shot, type Took } from './engine'
import { hoopsFeats } from './feats'
import type { View } from './ways'
import '../../styles/hoops.css'

const GAME = 'hoops'

/** online, a game's settled this long after the last ball could land (ms), so a shot still on its way counts */
const GRACE = 2200
/** and theirs is shown this far behind: a shot's only sent once it's left the hands, and you see the whole jump */
const SHOWN_LAG = 1300

export interface HoopsState {
  /** games to win the match */
  need: number
  match: number
  live: HoopsLive
  ready?: Record<string, boolean>
}

export function initialHoopsState(need = 2, match = 1): HoopsState {
  return { need, match, live: freshLive() }
}

const word = (k: Took) => (k.out === 'clean' ? `Swish +${k.pts}` : k.out === 'in' ? `+${k.pts}` : k.out === 'rim' ? 'So close' : k.off < 0 ? 'Too early' : 'Too late')

/* ── the match ── */

export function HoopsMatch({ room, me, exit }: { room: Room; me: Me; exit: MatchExit }) {
  const st = room.state as unknown as HoopsState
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
  const showResults = useHold(over, 3400)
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
  /** your shots this game, kept here as you make them (and picked up again if the page was opened afresh) */
  const myShots = useRef<{ g: number; shots: Shot[] } | null>(null)
  if (myShots.current?.g !== live.g) myShots.current = { g: live.g, shots: online ? shotsOf(live, live.g, mine) : [] }
  /** when you pressed, on the game's clock, while you're still holding */
  const down = useRef<number | null>(null)
  /** Ops' shots for this game, worked out when it starts */
  const ops = useMemo(() => (vsOps ? opsShots(live.seed, level) : []), [vsOps, live.seed, level])
  const [, setTick] = useState(0)
  const [banner, setBanner] = useState<{ text: string; mine: boolean; n: number } | null>(null)
  const [pops, setPops] = useState<Pop[]>([])

  // the first game: the host (or this phone, against Ops) sets it going
  useEffect(() => {
    if (live.start || over || !(me.isHost || vsOps)) return
    session.move<HoopsLive>((cur) => (cur.start || cur.result ? undefined : { ...cur, start: now() + FIRST_MS })).catch(() => {})
  }, [live.start, over, me.isHost, vsOps, session, now])

  const clock = useCallback(() => (liveRef.current.start ? Math.round(now() - liveRef.current.start) : -FIRST_MS), [now])
  /** your run to the moment, with the shot still in your hands */
  const myRun = useCallback((t: number): Run => {
    const { seed } = liveRef.current
    const { shots } = myShots.current!
    const run = simulate(seed, shots, t)
    if (down.current === null) return run
    const d = Math.max(down.current, run.free, 0)
    return d > t || d >= LEN ? run : simulate(seed, [...shots, { d, u: Infinity }], t)
  }, [])
  const theirRun = useCallback(
    (t: number): Run => {
      const l = liveRef.current
      return simulate(l.seed, vsOps ? ops : shotsOf(l, l.g, theirs), t)
    },
    [vsOps, ops, theirs],
  )

  const lag = online ? SHOWN_LAG : 0
  const read = useCallback((): View => {
    const l = liveRef.current
    const t = clock()
    const both = [myRun(t), theirRun(t - lag)] as const
    const mt = [t, t < 0 ? t : Math.max(0, t - lag)] as const
    return {
      seed: l.seed,
      mine,
      t: mine ? [mt[1], mt[0]] : [mt[0], mt[1]],
      runs: mine ? [both[1], both[0]] : [both[0], both[1]],
      cheer: l.last && (l.result || t < -1300) ? l.last.winner : null,
    }
  }, [clock, myRun, theirRun, lag, mine])

  /* ── hold, and let go ── */
  const letGo = useCallback(() => {
    if (down.current === null) return
    const l = liveRef.current
    const t = clock()
    const list = myShots.current!.shots
    const free = simulate(l.seed, list, t).free
    const d = Math.max(down.current, free, 0)
    down.current = null
    // let go before the ball was ready, or only a tap: nothing's lost
    if (l.result || !l.start || d >= LEN || t > LEN || t - d < MIN_HOLD) return
    const shot = { d, u: t }
    list.push(shot)
    sound('whoosh')
    if (online) set(dbRef(db, `${roomPath(GAME, room.code)}/state/live/runs/g${l.g}/s${mine}/k${list.length - 1}`), pack(shot)).catch(() => {})
  }, [clock, online, room.code, mine, sound])
  const press = useCallback(() => {
    const l = liveRef.current
    if (l.result || !l.start || down.current !== null) return
    const t = clock()
    if (t < LEN) down.current = t
  }, [clock])

  // a finger lifted anywhere lets go; on a computer, space (or the up arrow) does the same as the finger
  useEffect(() => {
    const isKey = (e: KeyboardEvent) => e.key === ' ' || e.key === 'ArrowUp' || e.key === 'Enter'
    const onDown = (e: KeyboardEvent) => {
      if (!isKey(e)) return
      e.preventDefault()
      if (!e.repeat) press()
    }
    const onUp = (e: KeyboardEvent) => isKey(e) && letGo()
    const forget = () => void (down.current = null)
    window.addEventListener('keydown', onDown)
    window.addEventListener('keyup', onUp)
    window.addEventListener('pointerup', letGo)
    window.addEventListener('pointercancel', letGo)
    window.addEventListener('blur', forget)
    return () => {
      window.removeEventListener('keydown', onDown)
      window.removeEventListener('keyup', onUp)
      window.removeEventListener('pointerup', letGo)
      window.removeEventListener('pointercancel', letGo)
      window.removeEventListener('blur', forget)
    }
  }, [press, letGo])

  // the frame loop: sounds, what each shot came to, and settling the game once the last ball's down
  const sent = useRef(0)
  const heard = useRef({ g: 0, landed: 0, secs: 0, theirs: 0 })
  useEffect(() => {
    if (showResults) return
    let raf = 0
    const add = (p: Omit<Pop, 'n'>) => {
      const n = Date.now() + Math.random()
      setPops((all) => [...all.slice(-3), { ...p, n }])
      setTimeout(() => setPops((all) => all.filter((x) => x.n !== n)), 1000)
    }
    const frame = () => {
      raf = requestAnimationFrame(frame)
      const l = liveRef.current
      if (!l.start || l.result) return
      const t = clock()
      if (heard.current.g !== l.g) {
        // (a page opened in the middle of a game says nothing about what's already happened)
        const done = (r: Run, at: number) => r.took.filter((k) => k.u + FLIGHT <= at).length
        heard.current = { g: l.g, landed: done(myRun(t), t), secs: Math.ceil((LEN - t) / 1000), theirs: done(theirRun(t - lag), t - lag) }
      }
      if (t < 0) return
      const mineNow = myRun(t)
      // held far too long: it goes anyway
      if (mineNow.hold === null && down.current !== null) {
        const free = simulate(l.seed, myShots.current!.shots, t)
        const d = Math.max(down.current, free.free, 0)
        if (d <= t && t - d >= bestHold(free.spot, free.row) + OVER) letGo()
      }
      const h = heard.current
      const landed = mineNow.took.filter((k) => k.u + FLIGHT <= t)
      for (const k of landed.slice(h.landed)) {
        const ok = went(k.out)
        sound(ok ? 'net' : k.out === 'short' ? 'tick' : 'post')
        if (k.out === 'clean') sound('ping')
        if (ok && k.row === FIRE) sound('findBig')
        if (ok) navigator.vibrate?.(k.out === 'clean' ? 25 : 12)
        add({ seat: mine, text: word(k), kind: ok ? (k.out as 'clean' | 'in') : 'miss' })
      }
      h.landed = landed.length
      const theirLanded = theirRun(t - lag).took.filter((k) => k.u + FLIGHT <= t - lag)
      for (const k of theirLanded.slice(h.theirs)) if (went(k.out)) add({ seat: theirs, text: `+${k.pts}`, kind: 'in' })
      h.theirs = theirLanded.length
      // the last five seconds, and the buzzer
      const secs = Math.ceil((LEN - t) / 1000)
      if (secs !== h.secs) {
        h.secs = secs
        if (secs > 0 && secs <= 5) sound('tick')
        if (secs === 0) sound('horn')
      }
      if (t > LEN + FLIGHT + (online ? GRACE : 500) && sent.current !== l.g) {
        sent.current = l.g
        const g = l.g
        session
          .move<HoopsLive>((cur) => {
            // (worked out from what's in the room, so both phones settle on the same thing)
            const a = simulate(cur.seed, myShots.current!.shots, Infinity)
            const b = simulate(cur.seed, vsOps ? ops : shotsOf(cur, g, theirs), Infinity)
            return cur.g === g ? settle(cur, g, mine ? [b, a] : [a, b], st.need, now()) : undefined
          })
          .catch(() => void (sent.current = 0))
      }
    }
    raf = requestAnimationFrame(frame)
    return () => cancelAnimationFrame(raf)
  }, [showResults, clock, now, myRun, theirRun, lag, letGo, mine, theirs, online, vsOps, ops, session, st.need, sound])

  // the clock and the scores keep up ten times a second; the court draws every frame
  useEffect(() => {
    if (showResults) return
    const id = setInterval(() => setTick((n) => n + 1), 100)
    return () => clearInterval(id)
  }, [showResults])

  // a game settled: the banner
  const seen = useRef(live.last?.g ?? 0)
  useEffect(() => {
    const last = live.last
    if (!last || last.g === seen.current) return
    seen.current = last.g
    down.current = null
    const [a, b] = [last.scores[mine], last.scores[theirs]]
    const iWon = last.winner === mine
    if (!live.result) sound(last.winner === -1 ? 'tick' : iWon ? 'find' : 'error')
    const text = last.winner === -1 ? `Level on ${a} · again` : a === b ? `${iWon ? 'You take' : `${oppName} takes`} it · more swishes` : iWon ? `You take it · ${a} to ${b}` : `${oppName} takes it · ${b} to ${a}`
    const n = Date.now()
    setBanner({ text, mine: iWon, n })
    setTimeout(() => setBanner((x) => (x?.n === n ? null : x)), 3000)
  }, [live.last, live.result, mine, theirs, oppName, sound])

  /* ── screens ── */

  const t = clock()
  const mineNow = myRun(t)
  const theirsNow = theirRun(t - lag)
  // in the break, what the game just gone came to
  const rest = live.last && (over || t < 0)
  const scoreOf = (s: Seat) => (rest ? live.last!.scores[s] : s === mine ? mineNow.score : theirsNow.score)
  const card = (s: Seat) => <ScoreCard p={seats[s]} you={s === mine} value={scoreOf(s)} meta={st.need > 1 ? `${live.wins[s]} of ${st.need} games` : 'Points'} />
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

  const secs = over ? 0 : Math.max(0, Math.min(LEN / 1000, Math.ceil((LEN - t) / 1000)))
  const hot = mineNow.row >= FIRE && t < LEN
  // (one short line, always: a status that wrapped onto two would nudge the court)
  let status: string
  if (over) status = ''
  else if (t < 0) status = t > -3000 && live.start ? `Ready… ${Math.ceil(-t / 1000)}` : live.g === 1 ? 'Get ready' : `Game ${live.g} next`
  else if (t >= LEN) status = 'That’s the buzzer'
  else if (hot) status = `On fire · ${mineNow.row} in a row`
  else if (mineNow.row > 0) status = `${mineNow.row} in a row`
  else status = 'Let go in the green'

  return (
    <main className="hoops">
      <div className="mt-hud">
        {card(0)}
        <div className={`hoops-to${t >= 0 && secs <= 5 && !over ? ' hoops-to--last' : ''}`}>
          <b role="timer" aria-label={`${secs} seconds left`}>{secs}</b>
          <span className="label">{st.need > 1 ? `Game ${over ? live.last!.g : live.g}` : 'One game'}</span>
        </div>
        {card(1)}
      </div>
      <p className={`hoops-status${hot ? ' hoops-status--hot' : ''}`} role="status">{status}</p>

      <Court read={read} players={seats} pops={pops} />
      {/* the whole page is the button (the court is behind it, the scores in front) */}
      <div
        className="hoops-stage"
        onPointerDown={(e) => {
          e.preventDefault()
          press()
        }}
        onContextMenu={(e) => e.preventDefault()}
      >
        <div className="hoops-pad" aria-hidden="true">
          <span className="hoops-pad__word">Hold</span>
          {live.g === 1 && t < 9000 && !over && <p className="hoops-hint">Hold to jump, let go in the green</p>}
        </div>
      </div>
      {banner && (
        <div key={banner.n} className={`hoops-banner${banner.mine ? ' hoops-banner--mine' : ''}`} aria-hidden="true">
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

function Results({ room, me, st, seats, exit }: { room: Room; me: Me; st: HoopsState; seats: [Seated | null, Seated | null]; exit: MatchExit }) {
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
    session.start({ ...initialHoopsState(st.need, st.match + 1) })
  }, [session, me.isHost, imReady, oppReady, st.need, st.match])

  const names: [string, string] = [seats[0]?.name ?? 'You', seats[1]?.name ?? 'Ops']
  const rivalry = useRivalry(GAME, room, me, seats, winner, st.match, hoopsFeats(l))
  // one game: the points; a series: the games
  const one = st.need === 1
  const shownScore: [number, number] = one && l.last ? l.last.scores : l.wins
  const scoreLine = `${shownScore[0]} — ${shownScore[1]}`
  const top = l.top ?? [0, 0]
  const chain = l.chain ?? [0, 0]
  const nets = l.nets ?? [0, 0]
  const card: CardInput = {
    game: 'Hoops',
    winner,
    scoreLine,
    link: shareLink(GAME),
    rivalry: rivalry?.card,
    players: [0, 1].map((k) => ({ name: names[k], seat: k as 0 | 1, score: String(shownScore[k]), meta: one ? 'points' : 'games' })) as CardInput['players'],
    detail: { kind: 'rounds', rows: [0, 1].map((k) => ({ word: names[k], seat: k as Seat, note: `best ${top[k]} · ${nets[k]} swishes · ${chain[k]} in a row` })) },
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
            <ScoreCard p={seats[0]} you={me.seat === 0} value={shownScore[0]} meta={`${nets[0]} ${nets[0] === 1 ? 'swish' : 'swishes'}`} />
            <ScoreCard p={seats[1]} you={me.seat === 1} value={shownScore[1]} meta={`${nets[1]} ${nets[1] === 1 ? 'swish' : 'swishes'}`} />
          </>
        }
      rivalry={rivalry}
      actions={
        <ResultActions
          card={card}
          message={shareMessage('Hoops', GAME, names, winner, scoreLine)}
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
