import { useEffect, useRef, useState } from 'react'
import { useSound } from '../../lib/sound'
import { useBeforeUnload } from '../../lib/useBeforeUnload'
import { useScrollLock } from '../../lib/useScrollLock'
import type { MatchExit, Me } from '../../lobby/Lobby'
import { playersBySeat, type Room, type Seat } from '../../lobby/rooms'
import { AwayNote } from '../../match/AwayNote'
import { shareLink, shareMessage } from '../../match/share'
import { ResultActions } from '../../match/ResultActions'
import { owareMoments } from '../../match/moments'
import { useRivalry } from '../../match/useRivalry'
import type { CardInput } from '../../match/shareCard'
import { EndScene } from '../../match/EndScene'
import { MatchEnded } from '../../match/MatchEnded'
import { ScoreCard } from '../../match/ScoreCard'
import { useSession } from '../../match/session'
import type { Seated } from '../../match/types'
import { useHold } from '../../match/useHold'
import { useOpponentAway } from '../../match/useOpponentAway'
import { useSowing } from './Board'
import { OwareTable } from './Table'
import { owareFeats } from './feats'
import { TO_WIN, freshLive, play, sideOf, tookNone, whyNot, type Live } from './engine'
import '../../styles/oware.css'

const GAME = 'oware'
const COLOUR = ['Orange', 'Blue'] as const
/** Beat on the final board after the last sowing, before the results. */
const RESULT_MS = 1600

export interface OwareState {
  match: number
  live: Live
  ready?: Record<string, boolean>
}

export function initialOwareState(match = 1): OwareState {
  // whoever sows first alternates between matches
  return { match, live: freshLive((match % 2 === 1 ? 0 : 1) as Seat) }
}

const seedsLabel = (n: number) => `${n} seed${n === 1 ? '' : 's'}`
const onSide = (live: Live, s: Seat) => sideOf(s).reduce((n, i) => n + live.pits[i], 0)

export function OwareMatch({ room, me, exit }: { room: Room; me: Me; exit: MatchExit }) {
  const st = room.state as unknown as OwareState
  const live = st.live
  const { play: sound } = useSound()
  const session = useSession(GAME, room.code)
  // "you" only means something online; a watcher has no side
  const watching = !!session.watching
  const mine = (s: Seat) => !session.local && !watching && s === me.seat
  const seats = playersBySeat(room)
  const opp = seats[me.seat === 0 ? 1 : 0]

  const view = useSowing(
    live,
    () => sound('seed'),
    () => sound('find'),
  )
  const over = !!live.result
  // let the last sowing play out, then hold the final board for a beat
  const showResults = useHold(over && !view.busy, RESULT_MS)
  const abandoned = room.status === 'abandoned'
  const inMatch = !abandoned && !over

  useBeforeUnload(inMatch)
  // until the results: the board mustn't shift while its last move plays out
  useScrollLock(over ? !showResults : !abandoned)
  const awaySecs = useOpponentAway(GAME, room.code, opp, inMatch)

  // online you sow on your turn; on one device whoever's turn it is; a watcher never sows
  const mover: Seat | null = inMatch && !watching && (session.local || live.turn === me.seat) ? live.turn : null
  const myTurn = mover !== null && !session.local

  const sow = (pit: number) => {
    if (mover === null || view.busy) return
    sound('tap')
    session.move<Live>((cur) => play(cur, mover, pit)).catch(() => {})
  }

  // a pit that can't be sown was tapped: say why for a moment
  const [no, setNo] = useState<{ text: string; n: number } | null>(null)
  useEffect(() => setNo(null), [live.moves])
  useEffect(() => {
    if (!no) return
    const t = setTimeout(() => setNo(null), 2800)
    return () => clearTimeout(t)
  }, [no])

  // a cheer (or not) when the game ends, once the last seed is down
  const ended = useRef(over)
  useEffect(() => {
    if (!live.result || view.busy || ended.current) return
    ended.current = true
    const w = live.result.winner
    sound((session.local || watching ? w !== -1 : w === me.seat) ? 'findBig' : w === -1 ? 'join' : 'end')
  }, [live.result, view.busy, me.seat, sound, session.local, watching])

  const card = (s: Seat, active: boolean, turn = false) => (
    <ScoreCard p={seats[s]} you={mine(s)} active={active} turn={turn} value={view.stores[s]} meta={`${COLOUR[s]} · captured`} />
  )
  const scoreboard = (
    <>
      {card(0, false)}
      <span className="mt-ended__vs" aria-hidden="true">vs</span>
      {card(1, false)}
    </>
  )

  if (abandoned && !over) {
    return <MatchEnded room={room} me={me} seats={seats} exit={exit} scoreboard={scoreboard} />
  }
  if (showResults) {
    return <Results room={room} me={me} st={st} seats={seats} exit={exit} />
  }

  const name = (s: Seat) => seats[s]?.name ?? (s === me.seat ? 'You' : 'They')
  const turnName = name(live.turn)
  const last = view.last
  const starving = inMatch && onSide(live, (1 - live.turn) as Seat) === 0

  const status = live.result && !view.busy
    ? live.result.winner === -1
      ? 'It’s a draw'
      : mine(live.result.winner)
        ? 'You win'
        : `${name(live.result.winner)} wins`
    : view.busy
      ? `${last ? name(last.seat) : turnName} is sowing…`
      : starving
        ? myTurn
          ? `${name((1 - live.turn) as Seat)} has no seeds — give them some`
          : `${turnName} must give ${session.local || watching ? name((1 - live.turn) as Seat) : 'you'} seeds`
        : myTurn
          ? 'Your turn'
          : `${turnName}’s turn`

  // online your row sits along the bottom; on one device (or watching) seat 0 sits at the bottom, seat 1 across the table
  const bottom: Seat = session.local || watching ? 0 : me.seat

  const refuse = (pit: number) => {
    if (!inMatch || watching || view.busy) return
    const them = name((1 - live.turn) as Seat)
    const why = mover === null ? null : whyNot(live.pits, mover, pit)
    const text =
      mover === null
        ? `Wait for ${turnName} to play`
        : why === 'theirs'
          ? `Your row is the ${mover === bottom ? 'bottom' : 'top'} one`
          : why === 'empty'
            ? 'That pit is empty. Tap one with seeds'
            : why === 'feed'
              ? `That one can’t reach ${them}’s row`
              : null
    if (!text) return
    sound('tick')
    setNo({ text, n: Date.now() })
  }

  /** a player's strip, on their own side of the board */
  const strip = (s: Seat, side: 'top' | 'bottom') => {
    const turn = inMatch && (view.busy && last ? last.seat : live.turn) === s
    return <div className={`ch-strip ch-strip--${side}${turn ? ' ch-strip--turn' : ''}`}>{card(s, session.local && turn, turn)}</div>
  }

  return (
    <main className="chm chm--room chm--day ow-yard">
      {strip((1 - bottom) as Seat, 'top')}

      <p className={`ch-status${mover !== null && !view.busy ? ' ch-status--you' : ''}`} role="status">
        <span>{status}</span>
      </p>

      <div className="ch-stage">
        <OwareTable live={live} view={view} bottom={bottom} active={mover} onSow={sow} onNo={refuse} />
      </div>

      {strip(bottom, 'bottom')}

      <p className="ch-ends ow-hint">
        <span key={no?.n} className={no ? 'ow-no' : undefined}>
          {live.result && !view.busy
            ? reasonLine(live, name)
            : no
              ? no.text
              : !view.busy && tookNone(live)
                ? 'Taking every seed isn’t allowed'
                : mover !== null && !view.busy && live.moves < 4
                  ? 'Tap a pit on your side to sow it'
                  : `First to ${TO_WIN} seeds`}
        </span>
      </p>

      {awaySecs !== null && opp && (
        <AwayNote game={GAME} code={room.code} who={opp} secs={awaySecs} />
      )}
    </main>
  )
}

/** How the game ended, in one line. */
function reasonLine(live: Live, name: (s: Seat) => string) {
  const r = live.result!
  if (r.reason === 'score') return `${name(r.winner as Seat)} captured ${TO_WIN} or more`
  const kept = `${name(0)} kept ${seedsLabel(onSide(live, 0))}, ${name(1)} ${seedsLabel(onSide(live, 1))}`
  return r.reason === 'stall' ? `No captures in a long while — each side keeps its seeds · ${kept}` : `No seeds left to share — each side keeps its seeds · ${kept}`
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
  st: OwareState
  seats: [Seated | null, Seated | null]
  exit: MatchExit
}) {
  const { play: sound } = useSound()
  const session = useSession(GAME, room.code)
  const live = st.live
  const s = live.captured
  const winner = (live.result?.winner ?? -1) as Seat | -1
  // on one device (or watching) there’s no "you" to compare against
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

  // host sets up a fresh board once both are ready (the other player sows first)
  const dealt = useRef(false)
  useEffect(() => {
    if (!me.isHost || dealt.current || !imReady || !oppReady) return
    dealt.current = true
    session.start({ ...initialOwareState(st.match + 1) })
  }, [session, me.isHost, imReady, oppReady, st.match])

  const names: [string, string] = [seats[0]?.name ?? 'Player 1', seats[1]?.name ?? 'Player 2']
  const rivalry = useRivalry(GAME, room, me, seats, winner, st.match, owareFeats(live), owareMoments(live))
  const scoreLine = `${s[0]} — ${s[1]}`
  const name = (k: Seat) => names[k]
  const card: CardInput = {
    game: 'Oware',
    winner,
    scoreLine,
    link: shareLink(GAME),
    rivalry: rivalry?.card,
    players: [0, 1].map((k) => ({ name: names[k], seat: k as 0 | 1, score: String(s[k]), meta: `${COLOUR[k]} · seeds` })) as CardInput['players'],
    detail: {
      kind: 'oware',
      pits: live.pits,
      stats: [
        ['Moves', String(live.moves)],
        ['Margin', s[0] === s[1] ? 'Level' : seedsLabel(Math.abs(s[0] - s[1]))],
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
      note={<>Match {st.match} · Oware</>}
      title={winner === -1 ? 'Draw' : iWon && !noYou ? 'You win' : `${seats[winner]?.name ?? 'They'} wins`}
      line={reasonLine(live, name)}
      cast={
          <>
            <ScoreCard p={seats[0]} you={!noYou && me.seat === 0} value={s[0]} meta={`${COLOUR[0]} · seeds`} />
            <ScoreCard p={seats[1]} you={!noYou && me.seat === 1} value={s[1]} meta={`${COLOUR[1]} · seeds`} />
          </>
        }
      rivalry={rivalry}
      actions={
        <ResultActions
          card={card}
          message={shareMessage('Oware', GAME, names, winner, scoreLine)}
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
