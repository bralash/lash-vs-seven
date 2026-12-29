import { useCallback, useEffect, useRef, useState } from 'react'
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
import { OthelloBoard } from './Board'
import { RESULT_MS, count, flips, freshLive, play, type Live } from './engine'
import { othelloFeats } from './feats'
import '../../styles/othello.css'

const GAME = 'othello'
/** the longest the last turns and the count can take */
const LATEST_MS = 6000
const COLOUR = ['Orange', 'Blue'] as const

export interface OthelloState {
  /** show legal moves on the board */
  hints: boolean
  match: number
  live: Live
  ready?: Record<string, boolean>
}

export function initialOthelloState(hints = true, match = 1): OthelloState {
  // whoever moves first alternates between matches
  const starter = (match % 2 === 1 ? 0 : 1) as Seat
  return { hints, match, live: freshLive(starter) }
}

/** "7 discs" between the two counts, or "Level" */
export const margin = (a: number, b: number) => (a === b ? 'Level' : `${Math.abs(a - b)} disc${Math.abs(a - b) === 1 ? '' : 's'}`)

export function OthelloMatch({ room, me, exit }: { room: Room; me: Me; exit: MatchExit }) {
  const st = room.state as unknown as OthelloState
  const live = st.live
  const { play: sound } = useSound()
  const session = useSession(GAME, room.code)
  // "you" only means something online; on a shared device the cards follow whose turn it is, and a watcher has no side
  const watching = !!session.watching
  const mine = (s: Seat) => !session.local && !watching && s === me.seat
  const seats = playersBySeat(room)
  const opp = seats[me.seat === 0 ? 1 : 0]

  const over = !!live.result
  // the discs slide together and are counted, then who won is said, then the results take over
  const [tally, setTally] = useState<{ n: [number, number]; all: boolean } | null>(over ? { n: [0, 0], all: true } : null)
  const counted = useCallback((n: [number, number], all: boolean) => setTally({ n: [...n], all }), [])
  useEffect(() => {
    if (!over) return setTally(null)
    // (whatever happens to the board, the results come)
    const t = setTimeout(() => setTally((x) => (x?.all ? x : { n: [0, 0], all: true })), LATEST_MS)
    return () => clearTimeout(t)
  }, [over])
  const settled = over && !!tally?.all
  const showResults = useHold(settled, RESULT_MS)
  const score = (s: Seat) => (tally && !tally.all ? tally.n[s] : count(live.board, s))
  const abandoned = room.status === 'abandoned'
  const inMatch = !abandoned && !over

  useBeforeUnload(inMatch)
  // (held through the count, or the table would jump up the page)
  useScrollLock(!abandoned && !showResults)
  const awaySecs = useOpponentAway(GAME, room.code, opp, inMatch)

  const myTurn = inMatch && !watching && live.turn === me.seat

  const place = (cell: number) => {
    if (!myTurn || !flips(live.board, me.seat, cell).length) return
    session.move<Live>((cur) => play(cur, me.seat, cell)).catch(() => {})
  }

  // sounds (the discs make their own as they land): a big capture, and who won once it's been counted
  const seenRef = useRef({ last: live.last, settled })
  useEffect(() => {
    const seen = seenRef.current
    if (live.last !== seen.last && live.last >= 0) {
      const byMe = watching || session.local || live.board[live.last] === String(me.seat)
      // 5 or more gets a little fanfare for whoever made it
      if (byMe && (live.flipped?.length ?? 0) >= 5) sound('find')
    }
    if (live.result && settled && !seen.settled) {
      const w = live.result.winner
      sound((session.local || watching ? w !== -1 : w === me.seat) ? 'findBig' : w === -1 ? 'join' : 'end')
    }
    seenRef.current = { last: live.last, settled }
  }, [live.last, live.board, live.flipped, live.result, settled, me.seat, sound, session.local, watching])

  const scoreboard = (
    <>
      <ScoreCard p={seats[0]} you={mine(0)} active={session.local && !live.result && live.turn === 0} turn={!live.result && live.turn === 0} value={score(0)} meta={`${COLOUR[0]} · discs`} />
      <span className="mt-ended__vs" aria-hidden="true">vs</span>
      <ScoreCard p={seats[1]} you={mine(1)} active={session.local && !live.result && live.turn === 1} turn={!live.result && live.turn === 1} value={score(1)} meta={`${COLOUR[1]} · discs`} />
    </>
  )

  if (abandoned && !over) {
    return <MatchEnded room={room} me={me} seats={seats} exit={exit} scoreboard={scoreboard} />
  }
  if (showResults) {
    return <Results room={room} me={me} st={st} seats={seats} exit={exit} />
  }

  const mover = seats[live.turn]
  const skipped = live.passed !== undefined ? seats[live.passed] : null
  const status = live.result
    ? !settled
      ? 'Count them up…'
      : live.result.winner === -1
      ? 'It’s a draw'
      : mine(live.result.winner)
        ? 'You win the match'
        : `${seats[live.result.winner]?.name ?? 'They'} wins the match`
    : skipped
      ? session.local || watching
        ? `${skipped.name} can’t move — ${mover?.name ?? 'next player'} again`
        : myTurn
        ? `${skipped.name} can’t move — go again`
        : `No move for you — ${mover?.name ?? 'they'} goes again`
      : myTurn && !session.local
        ? 'Your turn'
        : `${mover?.name ?? 'Opponent'}’s turn`

  const strip = (s: Seat) => {
    const turn = inMatch && live.turn === s
    return (
      <div className={`ch-strip${turn ? ' ch-strip--turn' : ''}`}>
        <ScoreCard p={seats[s]} you={mine(s)} active={session.local && turn} turn={turn} value={score(s)} meta={COLOUR[s]} />
      </div>
    )
  }

  return (
    <main className="chm chm--room chm--day duo ot-hall">
      <div className="duo-cards">
        {strip(0)}
        {strip(1)}
      </div>

      <p className={`ch-status duo-say${myTurn ? ' ch-status--you' : ''}`} role="status">
        <span key={status}>{status}</span>
      </p>

      <div className="ch-stage">
        <OthelloBoard live={live} mySeat={me.seat} myTurn={myTurn} hints={st.hints} onPlay={place} onCount={counted} />
      </div>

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
  st: OthelloState
  seats: [Seated | null, Seated | null]
  exit: MatchExit
}) {
  const { play: sound } = useSound()
  const session = useSession(GAME, room.code)
  const s = [count(st.live.board, 0), count(st.live.board, 1)]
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

  // host deals a fresh board once both are ready (same hints setting, the other player starts)
  const dealt = useRef(false)
  useEffect(() => {
    if (!me.isHost || dealt.current || !imReady || !oppReady) return
    dealt.current = true
    session.start({ ...initialOthelloState(st.hints, st.match + 1) })
  }, [session, me.isHost, imReady, oppReady, st.hints, st.match])

  const names: [string, string] = [seats[0]?.name ?? 'Player 1', seats[1]?.name ?? 'Player 2']
  const rivalry = useRivalry(GAME, room, me, seats, winner, st.match, othelloFeats(st.live))
  const scoreLine = `${s[0]} — ${s[1]}`
  const card: CardInput = {
    game: 'Othello',
    winner,
    scoreLine,
    link: shareLink(GAME),
    rivalry: rivalry?.card,
    players: [0, 1].map((k) => ({ name: names[k], seat: k as 0 | 1, score: String(s[k]), meta: `${COLOUR[k]} · discs` })) as CardInput['players'],
    detail: {
      kind: 'othello',
      board: st.live.board,
      last: st.live.last,
      stats: [['Margin', margin(s[0], s[1])], ['Squares filled', `${64 - st.live.board.split('').filter((v) => v === '.').length} / 64`]],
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
      note={<>Match {st.match} · Othello</>}
      title={winner === -1 ? 'Draw' : iWon && !noYou ? 'You win' : `${seats[winner]?.name ?? 'They'} wins`}
      cast={
          <>
            <ScoreCard p={seats[0]} you={!noYou && me.seat === 0} value={s[0]} meta={`${COLOUR[0]} · discs`} />
            <ScoreCard p={seats[1]} you={!noYou && me.seat === 1} value={s[1]} meta={`${COLOUR[1]} · discs`} />
          </>
        }
      rivalry={rivalry}
      actions={
        <ResultActions
          card={card}
          message={shareMessage('Othello', GAME, names, winner, scoreLine)}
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
