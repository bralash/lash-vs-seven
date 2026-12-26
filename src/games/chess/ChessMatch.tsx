import { useEffect, useRef, useState } from 'react'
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
import { useSession } from '../../match/session'
import { shareLink, shareMessage } from '../../match/share'
import type { CardInput } from '../../match/shareCard'
import type { Seated } from '../../match/types'
import { useHold } from '../../match/useHold'
import { useOpponentAway } from '../../match/useOpponentAway'
import { chessMoments } from '../../match/moments'
import { useRivalry } from '../../match/useRivalry'
import { ChessBoard } from './Board'
import { FALL_MS, HOW_LINE, QUIET_LIMIT, RESULT_MS, agreeDraw, checkOn, declineDraw, freshLive, movesPlayed, offerDraw, play, pointsOf, resign, takenBy, type Live, type Promo } from './engine'
import { chessFeats } from './feats'
import { PieceArt } from './pieces'
import '../../styles/chess.css'

const GAME = 'chess'
/** whoever starts has the white pieces */
const colourOf = (live: Live, s: Seat) => (s === live.starter ? 'White' : 'Black')

export interface ChessState {
  match: number
  live: Live
  ready?: Record<string, boolean>
}

export function initialChessState(match = 1): ChessState {
  // whoever moves first alternates between matches
  return { match, live: freshLive((match % 2 === 1 ? 0 : 1) as Seat) }
}

export function ChessMatch({ room, me, exit }: { room: Room; me: Me; exit: MatchExit }) {
  const st = room.state as unknown as ChessState
  const live = st.live
  const { play: sound, ambience } = useSound()
  const session = useSession(GAME, room.code)
  // "you" only means something online; on a shared device the cards follow whose turn it is, and a watcher has no side
  const watching = !!session.watching
  const mine = (s: Seat) => !session.local && !watching && s === me.seat
  const seats = playersBySeat(room)
  const opp = seats[me.seat === 0 ? 1 : 0]

  const over = !!live.result
  // the final board stays up for a beat before the results take over
  const showResults = useHold(over, live.result && live.result.winner !== -1 ? FALL_MS : RESULT_MS)
  const abandoned = room.status === 'abandoned'
  const inMatch = !abandoned && !over

  useBeforeUnload(inMatch)
  // the board is up (the results and an ended match go back to the site's own look)
  const seated = over ? !showResults : !abandoned
  useScrollLock(seated)
  useEffect(() => {
    if (!seated) return
    ambience(true)
    // a phone's own bars go dark with the room
    const bar = document.querySelector('meta[name="theme-color"]')
    const was = bar?.getAttribute('content')
    bar?.setAttribute('content', '#120b07')
    return () => {
      ambience(false)
      if (was) bar?.setAttribute('content', was)
    }
  }, [seated, ambience])
  const awaySecs = useOpponentAway(GAME, room.code, opp, inMatch)

  const myTurn = inMatch && !watching && live.turn === me.seat
  const check = !live.result && checkOn(live)

  const move = (from: number, to: number, promo?: Promo) => {
    if (!myTurn) return
    session.move<Live>((cur) => play(cur, me.seat, from, to, promo)).catch(() => {})
  }
  const change = (mutate: (cur: Live) => Live | undefined) => {
    sound('tap')
    session.move<Live>(mutate).catch(() => {})
  }

  // sounds: check, a new piece, a draw offer, and how the game ends (the board does the pieces' own)
  const seenRef = useRef({ turns: live.turns, over, offer: live.offer })
  useEffect(() => {
    const seen = seenRef.current
    if (live.turns !== seen.turns && live.last && !live.result) {
      if (checkOn(live)) sound('toll')
      else if (live.last.promo) sound('join')
    }
    if (live.offer !== undefined && live.offer !== seen.offer && live.offer !== me.seat && !watching) sound('join')
    if (live.result && !seen.over) {
      const w = live.result.winner
      // a win is cheered on the results; here the king falls in a quiet room
      sound(w === -1 ? 'join' : 'toll')
    }
    seenRef.current = { turns: live.turns, over: !!live.result, offer: live.offer }
  }, [live, me.seat, sound, watching])

  const cards = [0, 1].map((k) => {
    const s = k as Seat
    const turn = !live.result && live.turn === s
    return <ScoreCard key={s} p={seats[s]} you={mine(s)} active={session.local && turn} turn={turn} value={pointsOf(live, s)} meta={<Caption colour={colourOf(live, s)} />} />
  })

  if (abandoned && !over) {
    return (
      <MatchEnded
        room={room}
        me={me}
        seats={seats}
        exit={exit}
        scoreboard={
          <>
            {cards[0]}
            <span className="mt-ended__vs" aria-hidden="true">vs</span>
            {cards[1]}
          </>
        }
      />
    )
  }
  if (showResults) return <Results room={room} me={me} st={st} seats={seats} exit={exit} />

  const mover = seats[live.turn]
  const nameOf = (s: Seat) => seats[s]?.name ?? 'Opponent'
  const yours = myTurn && !session.local
  // a check from a piece that didn't itself move: another one stepped out of its way
  const discovered = !!check && !!live.last && check.by.some((s) => s !== live.last!.to && s !== live.last!.rook?.[1])
  // a draw offer takes over the status bar until it's answered
  const offered = !live.result && !watching && live.offer !== undefined && live.offer !== me.seat
  const status = live.result
    ? live.result.winner === -1
      ? 'Draw'
      : live.result.how === 'checkmate'
        ? 'Checkmate!'
        : `${nameOf((1 - live.result.winner) as Seat)} resigned`
    : offered
      ? `${opp?.name ?? 'Opponent'} offers a draw`
    : check
      ? `${check.by.length > 1 ? 'Double check' : discovered ? 'Discovered check' : 'Check'}${yours ? ': save your king' : `: ${mover?.name ?? 'Opponent'}’s move`}`
      : yours
        ? 'Your turn'
        : `${mover?.name ?? 'Opponent'}’s turn`

  // the draw count only matters once it's getting close
  const quietLeft = QUIET_LIMIT - live.quiet
  const drawNear = !live.result && !offered && !check && quietLeft <= 20 ? ` · draw in ${Math.ceil(quietLeft / 2)}` : ''
  const flipped = !session.local && !watching && me.seat !== live.starter
  // each player's taken pieces sit on their own side of the board
  const bottom = (flipped ? 1 - live.starter : live.starter) as Seat
  const top = (1 - bottom) as Seat

  /** a player's strip, on their own side of the board; it glows while it's their move */
  const strip = (s: Seat, side: 'top' | 'bottom') => (
    <div className={`ch-strip ch-strip--${side}${!live.result && live.turn === s ? ' ch-strip--turn' : ''}`}>{cards[s]}</div>
  )

  return (
    <main className="chm chm--room">
      {strip(top, 'top')}

      <p className={`ch-status${myTurn ? ' ch-status--you' : ''}${check && !offered ? ' ch-status--check' : ''}${live.result ? ' ch-status--result' : ''}`} role="status">
        {status}
        {drawNear}
      </p>

      <div className="ch-stage">
        <Taken live={live} seat={top} />
        <ChessBoard live={live} myTurn={myTurn} flipped={flipped} onMove={move} />
        <Taken live={live} seat={bottom} />
      </div>

      {strip(bottom, 'bottom')}

      {/* the row stays when the game's over, so the board doesn't shift */}
      {over && !watching && <div className="ch-ends" />}
      {!watching && !over && (
        <Endings
          live={live}
          seat={me.seat}
          local={session.local}
          bot={!!session.bot}
          onResign={() => change((cur) => resign(cur, me.seat))}
          onOffer={() => change((cur) => (session.local ? agreeDraw(cur) : offerDraw(cur, me.seat)))}
          onDecline={() => change((cur) => declineDraw(cur, me.seat))}
        />
      )}

      {awaySecs !== null && opp && <AwayNote game={GAME} code={room.code} who={opp} secs={awaySecs} />}
    </main>
  )
}

/** Which pieces are theirs, and what the number above counts. */
function Caption({ colour }: { colour: string }) {
  return (
    <>
      <i className={`ch-side ch-side--${colour === 'White' ? 'w' : 'b'}`} aria-hidden="true" />
      {colour}
      <span className="ch-cap"> · taken</span>
    </>
  )
}

/** The pieces a player has taken, in a thin row on their side of the board. */
function Taken({ live, seat }: { live: Live; seat: Seat }) {
  const kinds = takenBy(live, seat)
  const lead = pointsOf(live, seat) - pointsOf(live, (1 - seat) as Seat)
  return (
    <div className="ch-taken" aria-label={`${colourOf(live, seat)} has taken ${kinds.length} piece${kinds.length === 1 ? '' : 's'}`} role="img">
      {kinds.map((k, i) => (
        <PieceArt key={i} kind={k} white={seat !== live.starter} />
      ))}
      {lead > 0 && <span className="ch-taken__lead">+{lead}</span>}
    </div>
  )
}

/** Resign and draw. Both ask once more before they end anything. */
function Endings({
  live,
  seat,
  local,
  bot,
  onResign,
  onOffer,
  onDecline,
}: {
  live: Live
  seat: Seat
  local: boolean
  bot: boolean
  onResign: () => void
  onOffer: () => void
  onDecline: () => void
}) {
  const [asking, setAsking] = useState<'resign' | 'draw' | null>(null)
  // a move goes by: whatever was being asked is stale
  useEffect(() => setAsking(null), [live.turns])

  // online, the watchers' button floats in the bottom left corner: keep clear of it
  const row = `ch-ends${!local && !bot ? ' ch-ends--online' : ''}`
  if (live.offer !== undefined && live.offer !== seat) {
    return (
      <div className={`${row} ch-ends--ask`}>
        <button type="button" className="btn btn--primary" onClick={onOffer}>Accept</button>
        <button type="button" className="btn" onClick={onDecline}>Play on</button>
      </div>
    )
  }
  if (asking) {
    return (
      <div className={`${row} ch-ends--ask`}>
        <span className="ch-ends__q">{asking === 'resign' ? (local ? `${colourOf(live, seat)} gives up?` : 'Give up?') : local ? 'Both agree to a draw?' : 'Offer a draw?'}</span>
        <button
          type="button"
          className="btn btn--primary"
          onClick={() => {
            setAsking(null)
            if (asking === 'resign') onResign()
            else onOffer()
          }}
        >
          Yes
        </button>
        <button type="button" className="btn" onClick={() => setAsking(null)}>No</button>
      </div>
    )
  }
  return (
    <div className={row}>
      <button type="button" className="link-btn" onClick={() => setAsking('resign')}>Resign</button>
      {!bot &&
        (live.offer === seat ? (
          <span className="ch-ends__note">Draw offered</span>
        ) : (
          <button type="button" className="link-btn" onClick={() => setAsking('draw')}>{local ? 'Agree a draw' : 'Offer a draw'}</button>
        ))}
    </div>
  )
}

/* ── Results ─────────────────────────────────────────────────────────── */

function Results({ room, me, st, seats, exit }: { room: Room; me: Me; st: ChessState; seats: [Seated | null, Seated | null]; exit: MatchExit }) {
  const { play: sound } = useSound()
  const session = useSession(GAME, room.code)
  const live = st.live
  const winner = (live.result?.winner ?? -1) as Seat | -1
  const how = live.result?.how ?? 'agreed'
  const s = [pointsOf(live, 0), pointsOf(live, 1)]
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
  const oppGone = room.status === 'abandoned' || !opp?.online

  // host sets up a fresh board once both are ready (the other player moves first)
  const dealt = useRef(false)
  useEffect(() => {
    if (!me.isHost || dealt.current || !imReady || !oppReady) return
    dealt.current = true
    session.start({ ...initialChessState(st.match + 1) })
  }, [session, me.isHost, imReady, oppReady, st.match])

  const names: [string, string] = [seats[0]?.name ?? 'Player 1', seats[1]?.name ?? 'Player 2']
  const rivalry = useRivalry(GAME, room, me, seats, winner, st.match, chessFeats(live), chessMoments(live))
  const moves = movesPlayed(live)
  const inMoves = `${moves} move${moves === 1 ? '' : 's'}`
  const line = how === 'checkmate' ? `Checkmate in ${inMoves}` : how === 'resign' ? `Resigned after ${inMoves}` : HOW_LINE[how]
  const scoreLine = `${s[0]} — ${s[1]}`
  const card: CardInput = {
    game: 'Chess',
    winner,
    scoreLine,
    headline: how === 'checkmate' ? 'CHECKMATE' : winner === -1 ? (how === 'stalemate' ? 'STALEMATE' : 'A DRAW') : 'RESIGNED',
    link: shareLink(GAME),
    rivalry: rivalry?.card,
    players: [0, 1].map((k) => ({ name: names[k], seat: k as 0 | 1, score: String(s[k]), meta: `${colourOf(live, k as Seat)} · points taken` })) as CardInput['players'],
    detail: {
      kind: 'chess',
      board: live.board,
      last: live.last ? [live.last.from, live.last.to] : undefined,
      stats: [
        ['Moves', String(moves)],
        ['Points taken', scoreLine],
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
      note={<>Match {st.match} · Chess</>}
      title={winner === -1 ? 'Draw' : iWon && !noYou ? 'You win' : `${seats[winner]?.name ?? 'They'} wins`}
      line={line}
      cast={
          <>
            <ScoreCard p={seats[0]} you={!noYou && me.seat === 0} value={s[0]} score={null} meta={<Caption colour={colourOf(live, 0)} />} />
            <ScoreCard p={seats[1]} you={!noYou && me.seat === 1} value={s[1]} score={null} meta={<Caption colour={colourOf(live, 1)} />} />
          </>
        }
      rivalry={rivalry}
      actions={
        <ResultActions
          card={card}
          message={shareMessage('Chess', GAME, names, winner, scoreLine)}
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
