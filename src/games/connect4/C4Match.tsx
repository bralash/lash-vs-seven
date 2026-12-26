import { useEffect, useRef, useState } from 'react'
import { useSound } from '../../lib/sound'
import { useBeforeUnload } from '../../lib/useBeforeUnload'
import { useScrollLock } from '../../lib/useScrollLock'
import type { MatchExit, Me } from '../../lobby/Lobby'
import { playersBySeat, type Room, type Seat } from '../../lobby/rooms'
import { AwayNote } from '../../match/AwayNote'
import { shareLink, shareMessage } from '../../match/share'
import { ResultActions } from '../../match/ResultActions'
import { useRivalry } from '../../match/useRivalry'
import { c4Moments } from '../../match/moments'
import type { CardInput } from '../../match/shareCard'
import { EndScene } from '../../match/EndScene'
import { MatchEnded } from '../../match/MatchEnded'
import { ScoreCard } from '../../match/ScoreCard'
import { useSession } from '../../match/session'
import type { Seated } from '../../match/types'
import { useHold } from '../../match/useHold'
import { useOpponentAway } from '../../match/useOpponentAway'
import { C4Board } from './Board'
import { RESULT_MS, dropRow, freshLive, next, play, type Live } from './engine'
import { connect4Feats } from './feats'
import '../../styles/connect4.css'

const GAME = 'connect4'
/** a disc that never reports landing (the page was asleep) stops being waited for */
const LAND_MS = 1600
const COLOUR = ['Orange', 'Blue'] as const
/** "Single game" / "Best of 3" from the number of wins needed */
export const seriesLabel = (target: number) => (target === 1 ? 'Single game' : `Best of ${target * 2 - 1}`)

export interface C4State {
  /** games needed to win the series (single game → 1, best of 3 → 2) */
  target: number
  match: number
  live: Live
  ready?: Record<string, boolean>
}

export function initialC4State(target = 2, match = 1): C4State {
  // the opener of game 1 alternates between matches
  const starter = (match % 2 === 1 ? 0 : 1) as Seat
  return { target, match, live: freshLive(starter, 1) }
}

export function C4Match({ room, me, exit }: { room: Room; me: Me; exit: MatchExit }) {
  const st = room.state as unknown as C4State
  const live = st.live
  const { play: sound } = useSound()
  const session = useSession(GAME, room.code)
  // "you" only means something online; on a shared device the cards follow whose turn it is, and a watcher has no side
  const watching = !!session.watching
  const mine = (s: Seat) => !session.local && !watching && s === me.seat
  const seats = playersBySeat(room)
  const opp = seats[me.seat === 0 ? 1 : 0]
  // the disc is still falling when its result is already known: nobody's told until it lands
  const newest = `${st.match}:${live.game}:${live.last}`
  const [landed, setLanded] = useState(newest)
  useEffect(() => {
    if (landed === newest) return
    const t = setTimeout(() => setLanded(newest), LAND_MS)
    return () => clearTimeout(t)
  }, [landed, newest])
  const result = landed === newest ? live.result : undefined
  const score = (s: Seat) => live.scores[`s${s}`] - (live.result && !result && live.result.winner === s ? 1 : 0)

  const seriesOver = live.scores.s0 >= st.target || live.scores.s1 >= st.target
  // the deciding board (and its strike) stays up for a beat before the results take over
  const showResults = useHold(seriesOver, RESULT_MS)
  const abandoned = room.status === 'abandoned'
  const inMatch = !abandoned && !seriesOver

  useBeforeUnload(inMatch)
  useScrollLock(seriesOver ? !showResults : !abandoned)
  const awaySecs = useOpponentAway(GAME, room.code, opp, inMatch)

  const myTurn = inMatch && !watching && !live.result && live.turn === me.seat

  const drop = (col: number) => {
    if (!myTurn || dropRow(live.board, col) < 0) return
    session.move<Live>((cur) => play(cur, me.seat, col)).catch(() => {})
  }

  // a finished game: pause, then either player deals the next board (the transaction makes it happen once)
  useEffect(() => {
    if (!live.result || seriesOver || abandoned) return
    const finished = live.game
    const t = setTimeout(() => {
      session.move<Live>((cur) => next(cur, finished)).catch(() => {})
    }, RESULT_MS)
    return () => clearTimeout(t)
  }, [session, live.result, live.game, seriesOver, abandoned])

  // how each game ends (the discs make their own noise)
  const seenRef = useRef(!!result)
  useEffect(() => {
    if (result && !seenRef.current) {
      const w = result.winner
      sound((session.local || watching ? w !== -1 : w === me.seat) ? 'findBig' : w === -1 ? 'join' : 'end')
    }
    seenRef.current = !!result
  }, [result, me.seat, sound, session.local, watching])

  const scoreboard = (
    <>
      <ScoreCard p={seats[0]} you={mine(0)} active={session.local && !live.result && live.turn === 0} turn={!live.result && live.turn === 0} value={score(0)} meta={`${COLOUR[0]} · first to ${st.target}`} />
      <span className="mt-ended__vs" aria-hidden="true">vs</span>
      <ScoreCard p={seats[1]} you={mine(1)} active={session.local && !live.result && live.turn === 1} turn={!live.result && live.turn === 1} value={score(1)} meta={`${COLOUR[1]} · first to ${st.target}`} />
    </>
  )

  if (abandoned && !seriesOver) {
    return <MatchEnded room={room} me={me} seats={seats} exit={exit} scoreboard={scoreboard} />
  }
  if (showResults) {
    return <Results room={room} me={me} st={st} seats={seats} exit={exit} />
  }

  const mover = seats[live.turn]
  const who = (w: Seat) => seats[w]?.name ?? 'They'
  const status = result
    ? result.winner === -1
      ? `Draw · game ${live.game + 1} next`
      : `${mine(result.winner) ? 'You' : who(result.winner)} ${mine(result.winner) ? 'win' : 'wins'} ${seriesOver ? 'the match' : `game ${live.game}`}`
    : live.result
      ? ' '
      : myTurn && !session.local
        ? 'Your turn'
        : `${mover?.name ?? 'Opponent'}’s turn`

  const strip = (s: Seat) => {
    const turn = inMatch && !live.result && live.turn === s
    return (
      <div className={`ch-strip${turn ? ' ch-strip--turn' : ''}`}>
        <ScoreCard p={seats[s]} you={mine(s)} active={session.local && turn} turn={turn} value={score(s)} meta={st.target === 1 ? COLOUR[s] : `first to ${st.target}`} />
      </div>
    )
  }

  return (
    <main className="chm chm--room chm--day duo c4-shop">
      <div className="duo-cards">
        {strip(0)}
        {st.target > 1 && <span className="duo-game">Game {live.game}</span>}
        {strip(1)}
      </div>

      <p className={`ch-status duo-say${myTurn ? ' ch-status--you' : ''}${result && result.winner !== -1 ? ` c4-say--${result.winner}` : ''}`} role="status">
        {status.trim() && <span key={status}>{status}</span>}
      </p>

      <div className="ch-stage">
        <C4Board live={live} match={st.match} mySeat={me.seat} myTurn={myTurn} onDrop={drop} onLand={() => setLanded(newest)} />
      </div>

      {awaySecs !== null && opp && (
        <AwayNote game={GAME} code={room.code} who={opp} secs={awaySecs} />
      )}
    </main>
  )
}

/* ── Series results ──────────────────────────────────────────────────── */

function Results({
  room,
  me,
  st,
  seats,
  exit,
}: {
  room: Room
  me: Me
  st: C4State
  seats: [Seated | null, Seated | null]
  exit: MatchExit
}) {
  const { play: sound } = useSound()
  const session = useSession(GAME, room.code)
  const s = [st.live.scores.s0, st.live.scores.s1]
  const winner = (s[0] >= st.target ? 0 : 1) as Seat
  // on one device (or watching) the winner is whoever won — there's no "you" to compare against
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
  const over = room.status === 'abandoned'
  const oppGone = over || !opp?.online

  // host resets the series once both are ready (same length, next match number)
  const dealt = useRef(false)
  useEffect(() => {
    if (!me.isHost || dealt.current || !imReady || !oppReady) return
    dealt.current = true
    session.start({ ...initialC4State(st.target, st.match + 1) })
  }, [session, me.isHost, imReady, oppReady, st.target, st.match])

  const names: [string, string] = [seats[0]?.name ?? 'Player 1', seats[1]?.name ?? 'Player 2']
  const rivalry = useRivalry(GAME, room, me, seats, winner, st.match, connect4Feats(st.live), c4Moments(st.live))
  const scoreLine = `${s[0]} — ${s[1]}`
  const card: CardInput = {
    game: 'Connect Four',
    winner,
    scoreLine,
    link: shareLink(GAME),
    rivalry: rivalry?.card,
    players: [0, 1].map((k) => ({ name: names[k], seat: k as 0 | 1, score: String(s[k]), meta: `${COLOUR[k]} · games won` })) as CardInput['players'],
    detail: {
      kind: 'c4',
      board: st.live.board,
      line: st.live.result?.line,
      stats: [['Series', seriesLabel(st.target)], ['Games played', String(st.live.game)]],
    },
  }

  const readyUp = () => {
    sound('tap')
    session.ready(me.id)
  }

  return (
    <EndScene
      game={GAME}
      winner={winner}
      party={iWon}
      note={<>Match {st.match} · {seriesLabel(st.target).toLowerCase()}</>}
      title={iWon && !noYou ? 'You win' : `${seats[winner]?.name ?? 'They'} wins`}
      cast={
          <>
            <ScoreCard p={seats[0]} you={!noYou && me.seat === 0} value={s[0]} meta={COLOUR[0]} />
            <ScoreCard p={seats[1]} you={!noYou && me.seat === 1} value={s[1]} meta={COLOUR[1]} />
          </>
        }
      rivalry={rivalry}
      actions={
        <ResultActions
          card={card}
          message={shareMessage('Connect Four', GAME, names, winner, scoreLine)}
          oppName={opp?.name}
          imReady={imReady}
          oppReady={oppReady}
          oppGone={oppGone}
          onReady={readyUp}
          onLeave={exit.now}
          watching={session.watching}
        />
      }
    />
  )
}
