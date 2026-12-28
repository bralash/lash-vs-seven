import { useEffect, useRef, useState, type PointerEvent as ReactPointerEvent } from 'react'
import { useSound } from '../../lib/sound'
import { useBeforeUnload } from '../../lib/useBeforeUnload'
import { useScrollLock } from '../../lib/useScrollLock'
import type { MatchExit, Me } from '../../lobby/Lobby'
import { playersBySeat, type Room, type Seat } from '../../lobby/rooms'
import { AwayNote } from '../../match/AwayNote'
import { EndScene } from '../../match/EndScene'
import { MatchEnded } from '../../match/MatchEnded'
import { ResultActions } from '../../match/ResultActions'
import { ScoreCard } from '../../match/ScoreCard'
import { useLying } from '../../match/useLying'
import { useCupMatch } from '../../match/cup'
import { useSession } from '../../match/session'
import { useServerOffset } from '../../lib/serverTime'
import { GOLDEN_MS } from '../../cup/logic'
import { shareLink, shareMessage } from '../../match/share'
import type { CardInput } from '../../match/shareCard'
import type { Seated } from '../../match/types'
import { useHold } from '../../match/useHold'
import { useOpponentAway } from '../../match/useOpponentAway'
import { useRivalry } from '../../match/useRivalry'
import { OPS_THINK, opsFlick } from './bot'
import { footballFeats } from './feats'
import { FRAME_DT, R, simulate, teamOf } from './physics'
import { PitchBoard, type BoardHandle } from './Board'
import { GOAL_MS, SHOT_MS, freshLive, loseTurn, playFlick, type Live } from './rules'
import '../../styles/football.css'

const GAME = 'football'
export const seriesLabel = (target: number) => `First to ${target}`

export interface FootballState {
  /** goals needed to win */
  target: number
  match: number
  live: Live
  ready?: Record<string, boolean>
  /** a Peka Cup match: a clock on every shot, and the next goal wins once it's gone on too long */
  cup?: boolean
}

export function initialFootballState(target = 3, match = 1): FootballState {
  return { target, match, live: freshLive((match % 2 === 1 ? 0 : 1) as Seat) }
}

/** how far back a full-power pull goes (pitch widths), beyond the disc's own edge */
const PULL = 0.3
/** let go this close to the disc's middle and nothing happens: the pull is called off */
const CANCEL = R
const COLOUR = ['Orange', 'Blue']

export function FootballMatch({ room, me, exit }: { room: Room; me: Me; exit: MatchExit }) {
  const st = room.state as unknown as FootballState
  const live = st.live
  const { play: sound } = useSound()
  const session = useSession(GAME, room.code)
  const watching = !!session.watching
  const vsOps = !!session.bot
  const mine = (s: Seat) => !session.local && !watching && s === me.seat
  const seats = playersBySeat(room)
  const name = (s: Seat) => (mine(s) ? 'You' : (seats[s]?.name ?? (s === 0 ? 'Player 1' : 'Player 2')))
  // online, the second player sees the pitch turned round, so they too attack up the screen
  const flip = !session.local && !watching && me.seat === 1
  const lying = useLying()

  /* ── the flick that just came in plays out on screen before anything else changes ── */
  const [settled, setSettled] = useState<number | undefined>(live.shot?.n)
  const [goalFlash, setGoalFlash] = useState<number | null>(null)
  const rolling = !!live.shot && live.shot.n !== settled
  const rollingNow = useRef(rolling)
  rollingNow.current = rolling
  /** the score, without a goal that's still on its way in */
  const scores = useRef(live.scores)
  if (!rolling || goalFlash !== null) scores.current = live.scores
  const seriesOver = !!live.result
  const showResults = useHold(seriesOver && !rolling, 600)
  const abandoned = room.status === 'abandoned'
  const inMatch = !abandoned && !seriesOver
  useBeforeUnload(inMatch)
  useScrollLock(inMatch)
  const opp = seats[me.seat === 0 ? 1 : 0]
  const awaySecs = useOpponentAway(GAME, room.code, opp, inMatch && !vsOps)

  /* ── in a cup the others are waiting: 30 seconds a shot, and after 8 minutes the next goal wins ── */
  const offset = useServerOffset()
  const overtime = () => !!st.cup && !!room.startedAt && Date.now() + offset - room.startedAt > GOLDEN_MS
  const [golden, setGolden] = useState(overtime)
  const [secs, setSecs] = useState(SHOT_MS / 1000)
  const shotN = live.shot?.n ?? 0
  const lost = live.lost ?? 0
  // nobody loses a shot while the other phone is away
  const clock = !!st.cup && inMatch && !rolling && awaySecs === null
  useEffect(() => {
    if (!st.cup) return
    const t = setInterval(() => setGolden(overtime()), 1000)
    return () => clearInterval(t)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [st.cup, room.startedAt, offset])
  useEffect(() => {
    setSecs(SHOT_MS / 1000)
    if (!clock) return
    const from = Date.now()
    const by = live.turn
    // the shooter's own phone calls it; if that phone is asleep the other one does, a little later
    const limit = SHOT_MS + (by === me.seat ? 0 : 4000)
    const t = setInterval(() => {
      const gone = Date.now() - from
      setSecs(Math.max(0, Math.ceil((SHOT_MS - gone) / 1000)))
      if (gone >= limit && !watching) session.move<Live>((cur) => loseTurn(cur, by, shotN, lost)).catch(() => {})
    }, 250)
    return () => clearInterval(t)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [clock, live.turn, shotN, lost, watching])
  const ticking = clock && secs <= 10
  useEffect(() => {
    if (ticking && secs > 0 && live.turn === me.seat && !watching) sound('tick')
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ticking, secs])

  const board = useRef<BoardHandle>(null)
  useEffect(() => {
    if (!rolling) board.current?.bodies(live.pos, false)
  })

  useEffect(() => {
    const shot = live.shot
    if (!shot || shot.n === settled) return
    const out = simulate(shot.from, shot)
    let raf = 0
    let hold = 0
    const t0 = performance.now()
    let e = 0
    let lastSound = 0
    sound('kick')
    const tick = (now: number) => {
      const t = Math.max(0, (now - t0) / 1000)
      const k = Math.min(out.frames.length - 1, Math.floor(t / FRAME_DT))
      const p = out.frames[k]
      board.current?.bodies(p, true)
      while (e < out.events.length && out.events[e].t <= t) {
        const ev = out.events[e++]
        if (ev.k === 'goal') {
          sound('net')
          sound('roar')
          board.current?.goal(ev.end, ev.end === 'top' ? 0 : 1, p[20])
          setGoalFlash(shot.n)
          continue
        }
        if (ev.k === 'hit') board.current?.knock(ev.x, ev.y, ev.speed)
        if (now - lastSound < 45) continue
        lastSound = now
        if (ev.k === 'post') sound('post')
        else if (ev.k === 'hit' && ev.speed > 0.08) sound(ev.ball ? 'kick' : 'clack')
        else if (ev.k === 'wall' && ev.speed > 0.4) sound('tick')
      }
      if (k >= out.frames.length - 1) {
        // a goal: let it sink in before everyone lines up again
        if (out.goal) hold = window.setTimeout(() => (setGoalFlash(null), setSettled(shot.n)), GOAL_MS)
        else setSettled(shot.n)
        return
      }
      raf = requestAnimationFrame(tick)
    }
    raf = requestAnimationFrame(tick)
    return () => (cancelAnimationFrame(raf), clearTimeout(hold))
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [live.shot?.n])

  useEffect(() => {
    if (seriesOver && !rolling) sound('fullTime')
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [seriesOver && !rolling])

  /* ── Ops lines up her flick once everything has stopped ── */
  const level = session.level ?? 'medium'
  useEffect(() => {
    if (!vsOps || !inMatch || rolling || live.turn !== 1) return
    const [lo, hi] = OPS_THINK[level]
    const n = live.shot?.n ?? 0
    const t = setTimeout(() => {
      const f = opsFlick(live.pos, 1, level)
      session.move<Live>((cur) => ((cur.shot?.n ?? 0) === n ? playFlick(cur, 1, f, st.target, overtime()) : undefined)).catch(() => {})
    }, lo + Math.random() * (hi - lo))
    return () => clearTimeout(t)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [vsOps, inMatch, rolling, live.turn, live.shot?.n, level])

  /* ── flicking: put a finger on one of your discs, pull back, let go ── */
  const myTurn = inMatch && !watching && !rolling && (session.local ? true : live.turn === me.seat) && !(vsOps && live.turn !== 0)
  const [aim, setAimState] = useState<{ disc: number; x: number; y: number } | null>(null)
  const aimRef = useRef(aim)
  const setAim = (a: typeof aim) => {
    aimRef.current = a
    setAimState(a)
  }
  useEffect(() => setAim(null), [myTurn])

  /** a finger on the pitch, in pitch units */
  const toPitch = (e: { clientX: number; clientY: number }) => board.current?.at(e.clientX, e.clientY) ?? null
  const onDown = (e: ReactPointerEvent) => {
    const t = toPitch(e)
    if (!myTurn || !t) return
    let best = -1
    let bestD = R * 1.6
    for (let i = 0; i < 10; i++) {
      if (teamOf(i) !== live.turn) continue
      const d = Math.hypot(live.pos[i * 2] - t.x, live.pos[i * 2 + 1] - t.y)
      if (d < bestD) (bestD = d), (best = i)
    }
    if (best < 0) return
    e.currentTarget.setPointerCapture?.(e.pointerId)
    setAim({ disc: best, ...t })
  }
  const onMove = (e: ReactPointerEvent) => {
    const a = aimRef.current
    const t = a && toPitch(e)
    if (a && t) setAim({ ...a, ...t })
  }
  const pullOf = (a: { disc: number; x: number; y: number }) => {
    const dx = live.pos[a.disc * 2] - a.x
    const dy = live.pos[a.disc * 2 + 1] - a.y
    const d = Math.hypot(dx, dy)
    // the finger back on the disc is a change of mind: the pull counts from its edge
    return { angle: Math.atan2(dy, dx), power: Math.max(0, Math.min(d - CANCEL, PULL)) / PULL, off: d < CANCEL }
  }
  const onUp = () => {
    const a = aimRef.current
    setAim(null)
    if (!a || !myTurn) return
    const { angle, power, off } = pullOf(a)
    if (off) return
    const by = live.turn
    session.move<Live>((cur) => playFlick(cur, by, { disc: a.disc, angle, power }, st.target, overtime())).catch(() => {})
  }

  /* ── screens ── */
  const card = (s: Seat) => (
    <ScoreCard p={seats[s]} you={mine(s)} active={session.local && inMatch && live.turn === s} turn={inMatch && !rolling && live.turn === s} value={scores.current[`s${s}`]} meta={COLOUR[s]} />
  )

  if (abandoned && !seriesOver) {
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

  const lastGoal = live.goals?.[live.goals.length - 1]
  const flash = goalFlash !== null && lastGoal ? (lastGoal.for !== lastGoal.by ? `Own goal! ${name(lastGoal.for)} score${mine(lastGoal.for) ? '' : 's'}` : `Goal! ${name(lastGoal.for)}`) : null
  const aiming = aim && pullOf(aim)
  const pull = aim && aiming ? { disc: aim.disc, ...aiming } : null
  const hint = rolling || !inMatch
    ? null
    : aiming
      ? aiming.off
        ? 'Let go here to cancel'
        : 'Back onto the disc to cancel'
      : myTurn
      ? session.local
        ? `${name(live.turn)}’s turn · ${COLOUR[live.turn].toLowerCase()}`
        : ticking
          ? 'Your turn, quick!'
          : 'Your turn · pull a disc back, let go'
      : watching
        ? `${name(live.turn)}’s shot`
        : `${name(live.turn)} ${vsOps ? 'is lining one up' : 'is lining up a shot'}`

  return (
    <main className="fbm">
      <div className="mt-hud">
        {card(0)}
        <div className="fbm-to">
          <span className="label">{golden ? 'Next goal' : 'Goals'}</span>
          <span>{golden ? 'wins' : seriesLabel(st.target)}</span>
        </div>
        {card(1)}
      </div>

      <div className="fbm-stage">
        <PitchBoard
          ref={board}
          way={{ lying, flip }}
          ready={myTurn ? live.turn : null}
          pull={pull}
          busy={() => aimRef.current !== null || rollingNow.current}
          onPointerDown={onDown}
          onPointerMove={onMove}
          onPointerUp={onUp}
          onPointerCancel={() => setAim(null)}
        />
        {flash && (
          <p key={goalFlash} className="fbm-goal" role="status">
            {flash}
          </p>
        )}
        {/* what to do now, under the near end of the pitch; while you pull, how to call it off */}
        {hint && (
          <p key={hint} className={`fbm-hint${ticking ? ' fbm-hint--late' : ''}`} role="status">
            {hint}
            {ticking && <b aria-hidden="true">{secs}</b>}
          </p>
        )}
      </div>
      {awaySecs !== null && opp && (
        <AwayNote game={GAME} code={room.code} who={opp} secs={awaySecs} />
      )}
    </main>
  )
}

/* ── Match results ──────────────────────────────────────────────────── */

function Results({ room, me, st, seats, exit }: { room: Room; me: Me; st: FootballState; seats: [Seated | null, Seated | null]; exit: MatchExit }) {
  const cup = useCupMatch()
  const { play: sound } = useSound()
  const session = useSession(GAME, room.code)
  const s = [st.live.scores.s0, st.live.scores.s1]
  const winner = (st.live.result?.winner ?? (s[0] > s[1] ? 0 : 1)) as Seat
  const noYou = session.local || !!session.watching
  const iWon = noYou || winner === me.seat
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
  const oppGone = !session.bot && (room.status === 'abandoned' || !opp?.online)
  const dealt = useRef(false)
  useEffect(() => {
    if (!me.isHost || dealt.current || !imReady || !oppReady) return
    dealt.current = true
    session.start({ ...initialFootballState(st.target, st.match + 1) })
  }, [session, me.isHost, imReady, oppReady, st.target, st.match])

  const names: [string, string] = [seats[0]?.name ?? 'Player 1', seats[1]?.name ?? 'Player 2']
  const rivalry = useRivalry(GAME, room, me, seats, winner, st.match, footballFeats(st.live, st.target))
  const scoreLine = `${s[0]} — ${s[1]}`
  const goals = st.live.goals ?? []
  const note = (g: (typeof goals)[number]) => (g.for !== g.by ? `own goal by ${names[g.by]}` : g.long ? `${names[g.for]}, from their own half` : names[g.for])
  const card: CardInput = {
    game: 'Football',
    winner,
    scoreLine,
    link: shareLink(GAME),
    rivalry: rivalry?.card,
    players: [0, 1].map((k) => ({ name: names[k], seat: k as 0 | 1, score: String(s[k]), meta: 'goals' })) as CardInput['players'],
    detail: { kind: 'rounds', rows: goals.map((g) => ({ word: `${g.score[0]}–${g.score[1]}`, seat: g.for, note: note(g) })) },
  }

  return (
    <EndScene
      game={GAME}
      winner={winner}
      note={cup && `Peka Cup · ${cup.round}`}
      line={cup && `${s[winner] < st.target ? 'Next goal won it. ' : ''}${iWon && !noYou ? 'You’re' : `${seats[winner]?.name ?? 'They'} is`} ${cup.prize}`}
      party={iWon}
      title={iWon && !noYou ? 'You win' : `${seats[winner]?.name ?? 'They'} wins`}
      cast={
          <>
            <ScoreCard p={seats[0]} you={!noYou && me.seat === 0} value={s[0]} meta="Goals" />
            <ScoreCard p={seats[1]} you={!noYou && me.seat === 1} value={s[1]} meta="Goals" />
          </>
        }
      rivalry={rivalry}
      actions={
        <ResultActions
          card={card}
          message={shareMessage('Football', GAME, names, winner, scoreLine)}
          oppName={opp?.name}
          imReady={imReady}
          oppReady={oppReady}
          oppGone={oppGone}
          onReady={() => {
            sound('tap')
            session.ready(me.id)
          }}
          onLeave={exit.now}
          watching={session.watching}
          cup={cup ?? undefined}
        />
      }
    />
  )
}

