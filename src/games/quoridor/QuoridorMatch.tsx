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
import type { CardInput } from '../../match/shareCard'
import { EndScene } from '../../match/EndScene'
import { MatchEnded } from '../../match/MatchEnded'
import { ScoreCard } from '../../match/ScoreCard'
import { useSession } from '../../match/session'
import type { Seated } from '../../match/types'
import { useHold } from '../../match/useHold'
import { useOpponentAway } from '../../match/useOpponentAway'
import { QuoridorBoard, offerWall, problemText, type Preview } from './Board'
import { quoridorFeats } from './feats'
import { RESULT_MS, freshLive, move, other, pathLeft, placeWall, sideOf, sizeOf, wallCode, wallProblem, wallsUsed, type Live, type Size } from './engine'
import '../../styles/quoridor.css'

const GAME = 'quoridor'
/** a goat that never reports arriving (the page was asleep) stops being waited for */
const LAND_MS = 1600
const sizeName: Record<Size, string> = { quick: 'Quick board', full: 'Full board' }

export interface QuoridorState {
  match: number
  live: Live
  ready?: Record<string, boolean>
}

export function initialQuoridorState(size: Size = 'quick', match = 1): QuoridorState {
  // whoever moves first alternates between matches
  return { match, live: freshLive((match % 2 === 1 ? 0 : 1) as Seat, size) }
}

export function QuoridorMatch({ room, me, exit }: { room: Room; me: Me; exit: MatchExit }) {
  const st = room.state as unknown as QuoridorState
  const live = st.live
  const { play: sound } = useSound()
  const session = useSession(GAME, room.code)
  // "you" only means something online; a watcher has no side
  const watching = !!session.watching
  const mine = (s: Seat) => !session.local && !watching && s === me.seat
  const seats = playersBySeat(room)
  const opp = seats[me.seat === 0 ? 1 : 0]
  const name = (s: Seat) => seats[s]?.name ?? `Player ${s + 1}`

  const over = !!live.result
  const showResults = useHold(over, RESULT_MS)
  const abandoned = room.status === 'abandoned'
  const inMatch = !abandoned && !over
  useBeforeUnload(inMatch)
  useScrollLock(inMatch)
  const awaySecs = useOpponentAway(GAME, room.code, opp, inMatch)

  // on one device the board is in the hands of whoever's turn it is
  const seat: Seat = session.local ? live.turn : me.seat
  const myTurn = inMatch && !watching && live.turn === seat

  const [preview, setPreview] = useState<Preview | null>(null)
  /** a mouse passing over a place for one */
  const [hover, setHover] = useState<Preview | null>(null)
  useEffect(() => (setPreview(null), setHover(null)), [live.turn, live.result])

  // the goat is still on its way when the result is already known: nobody's told until it gets there
  const [landed, setLanded] = useState(over ? st.match : 0)
  const home = over && landed === st.match
  useEffect(() => {
    if (!over || home) return
    const t = setTimeout(() => setLanded(st.match), LAND_MS)
    return () => clearTimeout(t)
  }, [over, home, st.match])

  const stepTo = (to: number) => {
    if (!myTurn) return
    session.move<Live>((cur) => move(cur, seat, to)).catch(() => {})
  }
  const wallAt = (p: Preview) => {
    if (!myTurn) return
    session.move<Live>((cur) => placeWall(cur, seat, p.down, p.at)).catch(() => {})
  }

  // how it ends (steps and walls make their own noise)
  const seenRef = useRef(home)
  useEffect(() => {
    if (home && live.result && !seenRef.current) sound(session.local || watching || live.result.winner === me.seat ? 'findBig' : 'end')
    seenRef.current = home
  }, [home, live.result, me.seat, sound, session.local, watching])

  const card = (s: Seat, active: boolean, turn = false) => (
    <ScoreCard p={seats[s]} you={mine(s)} active={active} turn={turn} score={-pathLeft(live, s)} value={pathLeft(live, s)} meta={<><span className="qr-steps">{pathLeft(live, s) === 1 ? 'step' : 'steps'} </span>to go<span className="qr-left">{live.left[s]} {live.left[s] === 1 ? 'wall' : 'walls'}</span></>} />
  )
  const scoreboard = (
    <>
      {card(0, false)}
      <span className="mt-ended__vs" aria-hidden="true">vs</span>
      {card(1, false)}
    </>
  )

  if (abandoned && !over) return <MatchEnded room={room} me={me} seats={seats} exit={exit} scoreboard={scoreboard} />
  if (showResults) return <Results room={room} me={me} st={st} seats={seats} exit={exit} />

  // the wall being tried, and what it would do to each side's way home
  const trying = myTurn ? (preview ?? hover) : null
  const problem = trying && wallProblem(live, seat, trying.down, trying.at)
  const would = trying && !problem ? { ...live, walls: [...(live.walls ?? []), wallCode({ seat, ...trying })] } : null
  const more = (s: Seat) => (would ? pathLeft(would, s) - pathLeft(live, s) : 0)
  const cost = (s: Seat, unit = '') => `${mine(s) ? 'You' : name(s)} ${more(s) ? `+${more(s)}` : '0'}${unit && (more(s) === 1 ? ' step' : ' steps')}`

  const status = live.result
    ? !home
      ? ''
      : mine(live.result.winner)
        ? 'You got the vegetables!'
        : `${name(live.result.winner)} got the vegetables`
    : trying
      ? problem
        ? problemText[problem]
        : more(0) || more(1)
          ? `${cost(other(seat), 'steps')} · ${cost(seat)}`
          : 'Slows nobody down'
      : myTurn && !session.local
        ? 'Your turn'
        : `${name(live.turn)}’s turn`

  const strip = (s: Seat) => {
    const turn = inMatch && live.turn === s
    return <div className={`ch-strip${turn ? ' ch-strip--turn' : ''}`}>{card(s, session.local && turn, turn)}</div>
  }

  return (
    <main className="chm chm--room chm--day duo qr-plot">
      <div className="duo-cards">
        {strip(0)}
        {strip(1)}
      </div>

      <p className={`ch-status duo-say${myTurn ? ' ch-status--you' : ''}${problem ? ' qr-say--no' : ''}`} role="status">
        {status && <span key={trying ? 'wall' : status}>{status}</span>}
      </p>

      <div className="ch-stage">
        <QuoridorBoard
          // another size is another plot
          key={sideOf(live)}
          live={live}
          match={st.match}
          seat={seat}
          active={myTurn}
          flipped={!session.local && !watching && me.seat === 1}
          preview={preview}
          hover={hover}
          bad={!!problem}
          would={would}
          onPreview={setPreview}
          onHover={setHover}
          onMove={stepTo}
          onWall={wallAt}
          onHome={() => setLanded(st.match)}
        />
      </div>

      <div className="qr-acts">
        {preview && myTurn ? (
          <>
            <button type="button" className="btn qr-acts__no" onClick={() => setPreview(null)} aria-label="Cancel wall">
              ✕
            </button>
            <button type="button" className="btn" onClick={() => (sound('tap'), setPreview({ ...preview, down: !preview.down }))}>
              Turn
            </button>
            <button type="button" className="btn btn--primary" disabled={!!problem} onClick={() => wallAt(preview)}>
              Build it
            </button>
          </>
        ) : (
          myTurn &&
          live.left[seat] > 0 && (
            <button type="button" className="btn" onClick={() => (sound('tap'), setPreview(offerWall(live, seat)))}>
              Build a wall <small>{live.left[seat]} left</small>
            </button>
          )
        )}
      </div>

      {awaySecs !== null && opp && <AwayNote game={GAME} code={room.code} who={opp} secs={awaySecs} />}
    </main>
  )
}

/* ── Results ─────────────────────────────────────────────────────────── */

function Results({ room, me, st, seats, exit }: { room: Room; me: Me; st: QuoridorState; seats: [Seated | null, Seated | null]; exit: MatchExit }) {
  const { play: sound } = useSound()
  const session = useSession(GAME, room.code)
  const live = st.live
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
  const oppGone = room.status === 'abandoned' || !opp?.online

  const dealt = useRef(false)
  useEffect(() => {
    if (!me.isHost || dealt.current || !imReady || !oppReady) return
    dealt.current = true
    session.start({ ...initialQuoridorState(sizeOf(live), st.match + 1) })
  }, [session, me.isHost, imReady, oppReady, live, st.match])

  const names: [string, string] = [seats[0]?.name ?? 'Player 1', seats[1]?.name ?? 'Player 2']
  const rivalry = useRivalry(GAME, room, me, seats, winner, st.match, quoridorFeats(live))
  const loser = winner === -1 ? 1 : ((1 - winner) as Seat)
  const short = winner === -1 ? 0 : pathLeft(live, loser)
  const moves = live.moves ?? [0, 0]
  const used: [number, number] = [wallsUsed(live, 0), wallsUsed(live, 1)]
  const stepsWord = (n: number) => `${n} step${n === 1 ? '' : 's'}`
  const scoreLine = `by ${stepsWord(short)}`
  const line = winner === -1 ? '' : `${names[loser]} was ${stepsWord(short)} short`
  const card: CardInput = {
    game: 'Quoridor',
    winner,
    scoreLine,
    headline: winner === -1 ? undefined : `${short} STEP${short === 1 ? '' : 'S'} AHEAD`,
    link: shareLink(GAME),
    rivalry: rivalry?.card,
    players: [0, 1].map((k) => ({ name: names[k], seat: k as 0 | 1, score: String(pathLeft(live, k as Seat)), meta: 'steps to go' })) as CardInput['players'],
    detail: {
      kind: 'quoridor',
      n: sideOf(live),
      pos: live.pos,
      walls: live.walls ?? [],
      stats: [
        ['Steps', `${moves[0]} · ${moves[1]}`],
        ['Walls placed', `${used[0]} · ${used[1]}`],
        ['Short by', String(short)],
      ],
    },
  }

  return (
    <EndScene
      game={GAME}
      winner={winner}
      party={iWon}
      note={<>Match {st.match} · {sizeName[sizeOf(live)].toLowerCase()}</>}
      title={winner === -1 ? 'Draw' : iWon && !noYou ? 'You win' : `${names[winner]} wins`}
      line={line}
      cast={([0, 1] as const).map((k) => <ScoreCard key={k} p={seats[k]} you={!noYou && me.seat === k} value={moves[k]} meta={moves[k] === 1 ? 'step' : 'steps'} />)}
      rivalry={rivalry}
      actions={
        <ResultActions
          card={card}
          message={shareMessage('Quoridor', GAME, names, winner, scoreLine)}
          oppName={opp?.name}
          imReady={imReady}
          oppReady={oppReady}
          oppGone={oppGone}
          onReady={() => (sound('tap'), session.ready(me.id))}
          onLeave={exit.now}
          watching={session.watching}
        />
      }
    >
      <table className="qr-stats">
        <thead>
          <tr>
            <th scope="col">
              <span className="visually-hidden">Stat</span>
            </th>
            <th scope="col">{names[0]}</th>
            <th scope="col">{names[1]}</th>
          </tr>
        </thead>
        <tbody>
          <tr>
            <th scope="row">Steps</th>
            <td>{moves[0]}</td>
            <td>{moves[1]}</td>
          </tr>
          <tr>
            <th scope="row">Walls placed</th>
            <td>{used[0]}</td>
            <td>{used[1]}</td>
          </tr>
        </tbody>
      </table>
    </EndScene>
  )
}
