import { useEffect, useRef } from 'react'
import { useSound } from '../../lib/sound'
import { useBeforeUnload } from '../../lib/useBeforeUnload'
import { useScrollLock } from '../../lib/useScrollLock'
import type { MatchExit, Me } from '../../lobby/Lobby'
import { playersBySeat, type Room, type Seat } from '../../lobby/rooms'
import { AwayNote } from '../../match/AwayNote'
import { shareLink, shareMessage } from '../../match/share'
import { ResultActions } from '../../match/ResultActions'
import { useRivalry } from '../../match/useRivalry'
import type { CardInput } from '../../match/shareCard'
import { EndScene } from '../../match/EndScene'
import { MatchEnded } from '../../match/MatchEnded'
import { ScoreCard } from '../../match/ScoreCard'
import { useSession } from '../../match/session'
import type { Seated } from '../../match/types'
import { useHold } from '../../match/useHold'
import { useOpponentAway } from '../../match/useOpponentAway'
import { CheckersBoard } from './Board'
import { checkersFeats } from './feats'
import { QUIET_LIMIT, RESULT_MS, count, freshLive, kings, legalSteps, play, type Live } from './engine'
import '../../styles/checkers.css'

const GAME = 'checkers'
const COLOUR = ['Orange', 'Blue'] as const

export interface CheckersState {
  match: number
  live: Live
  ready?: Record<string, boolean>
}

export function initialCheckersState(match = 1): CheckersState {
  // whoever moves first alternates between matches
  const starter = (match % 2 === 1 ? 0 : 1) as Seat
  return { match, live: freshLive(starter) }
}

/** what a seat has left, e.g. "9 · 2 kings" */
const left = (board: string, s: Seat) => {
  const k = kings(board, s)
  return k ? `${COLOUR[s]} · ${k} king${k === 1 ? '' : 's'}` : `${COLOUR[s]} · pieces`
}

export function CheckersMatch({ room, me, exit }: { room: Room; me: Me; exit: MatchExit }) {
  const st = room.state as unknown as CheckersState
  const live = st.live
  const { play: sound } = useSound()
  const session = useSession(GAME, room.code)
  // "you" only means something online; on a shared device the cards follow whose turn it is, and a watcher has no side
  const watching = !!session.watching
  const mine = (s: Seat) => !session.local && !watching && s === me.seat
  const seats = playersBySeat(room)
  const opp = seats[me.seat === 0 ? 1 : 0]
  const score = (s: Seat) => count(live.board, s)

  const over = !!live.result
  // the final board stays up for a beat before the results take over
  const showResults = useHold(over, RESULT_MS)
  const abandoned = room.status === 'abandoned'
  const inMatch = !abandoned && !over

  useBeforeUnload(inMatch)
  // until the results: the board mustn't shift while its last move plays out
  useScrollLock(over ? !showResults : !abandoned)
  const awaySecs = useOpponentAway(GAME, room.code, opp, inMatch)

  const myTurn = inMatch && !watching && live.turn === me.seat

  const step = (from: number, to: number) => {
    if (!myTurn) return
    session.move<Live>((cur) => play(cur, me.seat, from, to)).catch(() => {})
  }

  // how the game ends (the board does the pieces' own sounds)
  const seenRef = useRef(over)
  useEffect(() => {
    if (live.result && !seenRef.current) {
      const w = live.result.winner
      sound((session.local || watching ? w !== -1 : w === me.seat) ? 'findBig' : w === -1 ? 'join' : 'end')
    }
    seenRef.current = !!live.result
  }, [live.result, me.seat, sound, session.local, watching])

  const scoreboard = (
    <>
      <ScoreCard p={seats[0]} you={mine(0)} active={session.local && !live.result && live.turn === 0} turn={!live.result && live.turn === 0} value={score(0)} meta={left(live.board, 0)} />
      <span className="mt-ended__vs" aria-hidden="true">vs</span>
      <ScoreCard p={seats[1]} you={mine(1)} active={session.local && !live.result && live.turn === 1} turn={!live.result && live.turn === 1} value={score(1)} meta={left(live.board, 1)} />
    </>
  )

  if (abandoned && !over) {
    return <MatchEnded room={room} me={me} seats={seats} exit={exit} scoreboard={scoreboard} />
  }
  if (showResults) {
    return <Results room={room} me={me} st={st} seats={seats} exit={exit} />
  }

  const mover = seats[live.turn]
  const who = myTurn && !session.local ? 'You' : (mover?.name ?? 'Opponent')
  const mustCapture = !live.result && legalSteps(live).some((s) => s.captured !== undefined)
  const status = live.result
    ? live.result.winner === -1
      ? 'Draw — no captures in 25 moves each'
      : mine(live.result.winner)
        ? 'You win the match'
        : `${seats[live.result.winner]?.name ?? 'They'} wins the match`
    : live.chain !== undefined
      ? `${who === 'You' ? 'Keep' : `${who}: keep`} jumping!`
      : mustCapture
        ? `${who} must capture`
        : myTurn && !session.local
          ? 'Your turn'
          : `${mover?.name ?? 'Opponent'}’s turn`

  // the draw count only matters once it's getting close
  const quietLeft = QUIET_LIMIT - live.quiet

  const flipped = !session.local && !watching && me.seat === 1
  /** a player's strip, on their own side of the board */
  const strip = (s: Seat, side: 'top' | 'bottom') => {
    const turn = !live.result && live.turn === s
    return (
      <div className={`ch-strip ch-strip--${side}${turn ? ' ch-strip--turn' : ''}`}>
        <ScoreCard p={seats[s]} you={mine(s)} active={session.local && turn} turn={turn} value={score(s)} meta={left(live.board, s)} />
      </div>
    )
  }

  return (
    <main className="chm chm--room chm--day ck-street">
      {strip(flipped ? 0 : 1, 'top')}

      <p className={`ch-status${myTurn ? ' ch-status--you' : ''}`} role="status">
        <span>
          {status}
          {!over && quietLeft <= 20 && ` · draw in ${Math.ceil(quietLeft / 2)}`}
        </span>
      </p>

      <div className="ch-stage">
        <CheckersBoard live={live} myTurn={myTurn} mySeat={me.seat} flipped={flipped} onStep={step} />
      </div>

      {strip(flipped ? 1 : 0, 'bottom')}

      {awaySecs !== null && opp && (
        <AwayNote game={GAME} code={room.code} who={opp} secs={awaySecs} />
      )}
    </main>
  )
}

/* ── Results ─────────────────────────────────────────────────────────── */

function Results({
  room,
  me,
  st,
  seats,
  exit,
}: {
  room: Room
  me: Me
  st: CheckersState
  seats: [Seated | null, Seated | null]
  exit: MatchExit
}) {
  const { play: sound } = useSound()
  const session = useSession(GAME, room.code)
  const board = st.live.board
  const s = [count(board, 0), count(board, 1)]
  const winner = (st.live.result?.winner ?? -1) as Seat | -1
  // on one device (or watching) the winner is whoever won — there's no "you" to compare against
  const noYou = session.local || !!session.watching
  const iWon = noYou ? winner !== -1 : winner === me.seat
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

  // host deals a fresh board once both are ready (the other player moves first)
  const dealt = useRef(false)
  useEffect(() => {
    if (!me.isHost || dealt.current || !imReady || !oppReady) return
    dealt.current = true
    session.start({ ...initialCheckersState(st.match + 1) })
  }, [session, me.isHost, imReady, oppReady, st.match])

  const names: [string, string] = [seats[0]?.name ?? 'Player 1', seats[1]?.name ?? 'Player 2']
  const rivalry = useRivalry(GAME, room, me, seats, winner, st.match, checkersFeats(st.live))
  const scoreLine = `${s[0]} — ${s[1]}`
  const wonBy = winner === -1 ? '' : s[(1 - winner) as Seat] === 0 ? 'Took every piece' : 'Left them no moves'
  const card: CardInput = {
    game: 'Checkers',
    winner,
    scoreLine,
    headline: winner === -1 ? 'A DRAW' : wonBy.toUpperCase(),
    link: shareLink(GAME),
    rivalry: rivalry?.card,
    players: [0, 1].map((k) => ({ name: names[k], seat: k as 0 | 1, score: String(s[k]), meta: `${COLOUR[k]} · pieces left` })) as CardInput['players'],
    detail: {
      kind: 'checkers',
      board,
      last: st.live.last?.to,
      stats: [
        ['Pieces left', scoreLine],
        ['Kings', `${kings(board, 0)} — ${kings(board, 1)}`],
      ],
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
      note={<>Match {st.match} · Checkers</>}
      title={winner === -1 ? 'Draw' : iWon && !noYou ? 'You win' : `${seats[winner]?.name ?? 'They'} wins`}
      line={winner === -1 ? 'No captures in 25 moves each' : wonBy}
      cast={
          <>
            <ScoreCard p={seats[0]} you={!noYou && me.seat === 0} value={s[0]} meta={`${COLOUR[0]} · pieces left`} />
            <ScoreCard p={seats[1]} you={!noYou && me.seat === 1} value={s[1]} meta={`${COLOUR[1]} · pieces left`} />
          </>
        }
      rivalry={rivalry}
      actions={
        <ResultActions
          card={card}
          message={shareMessage('Checkers', GAME, names, winner, scoreLine)}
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
