import { useEffect, useRef, useState } from 'react'
import { useSound } from '../../lib/sound'
import { useBeforeUnload } from '../../lib/useBeforeUnload'
import { useScrollLock } from '../../lib/useScrollLock'
import type { MatchExit, Me } from '../../lobby/Lobby'
import { seatedPlayers, stillIn, type Room } from '../../lobby/rooms'
import { AwayNote } from '../../match/AwayNote'
import { shareLink, shareMessage } from '../../match/share'
import { ResultActions } from '../../match/ResultActions'
import { useRivalryMulti } from '../../match/useRivalry'
import { ludoMoments } from '../../match/moments'
import type { CardInput, SeatN } from '../../match/shareCard'
import { EndScene } from '../../match/EndScene'
import { MatchEnded } from '../../match/MatchEnded'
import { ScoreCard } from '../../match/ScoreCard'
import { useSession } from '../../match/session'
import type { Seated } from '../../match/types'
import { useHold } from '../../match/useHold'
import { useAwayPlayers } from '../../match/useOpponentAway'
import { COLOR_HEX, COLOR_NAME, spot } from './Board'
import { LudoTable } from './Table'
import { turnFor } from './ways'
import { ludoFeats } from './feats'
import {
  COLORS,
  HOME,
  YARD,
  allColors,
  colorsOf,
  drop,
  freshLive,
  homeCount,
  orderOf,
  progress,
  tokenTotal,
  type Color,
  type Live,
  type Seat,
} from './engine'
import '../../styles/ludo.css'

const GAME = 'ludo'
/** The winning move stays up this long before the results. */
const RESULT_MS = 2200
/** a winning move that never reports arriving (the page was asleep) stops being waited for */
const LAND_MS = 6000

export interface LudoState {
  mode: 'quick' | 'full'
  color: Color
  match: number
  live: Live
  ready?: Record<string, boolean>
}

/** `seats`: the seats taken (2–4 players). Whoever rolls first moves on one place each match. */
export function initialLudoState(mode: 'quick' | 'full' = 'quick', color: Color = 'yellow', match = 1, seats: Seat[] = [0, 1]): LudoState {
  return { mode, color, match, live: freshLive(mode, color, match - 1, seats.length ? seats : [0, 1]) }
}

const colorList = (cs: Color[]) => cs.map((c) => COLOR_NAME[c]).join(' + ')

export function LudoMatch({ room, me, exit }: { room: Room; me: Me; exit: MatchExit }) {
  const st = room.state as unknown as LudoState
  const live = st.live
  const session = useSession(GAME, room.code)
  const local = session.local
  // a watcher has no side and no turn: the wording follows pass & play, but nothing is theirs to tap
  const watching = !!session.watching
  const noYou = local || watching
  const seats = seatedPlayers(room)
  const many = seats.filter(Boolean).length > 2
  const mine = (s: Seat) => !noYou && s === me.seatN

  const over = live.winner !== undefined
  // the last token is still on its way when the result is already known: nobody's told until it gets there
  const [landed, setLanded] = useState(over ? st.match : 0)
  const home = over && landed === st.match
  useEffect(() => {
    if (!over || home) return
    const t = setTimeout(() => setLanded(st.match), LAND_MS)
    return () => clearTimeout(t)
  }, [over, home, st.match])
  const showResults = useHold(home, RESULT_MS)
  const abandoned = room.status === 'abandoned'
  const inMatch = !abandoned && !over
  useBeforeUnload(inMatch)
  useScrollLock(inMatch)
  const others = local || session.bot ? [] : stillIn(room).filter((p) => p.id !== me.id)
  const away = useAwayPlayers(GAME, room.code, others, inMatch)
  const carryOn = others.length >= 2

  // someone left the room (or dropped) in a 3–4 player game: their tokens come off and play goes on.
  // Any player's phone can do it (not a watcher's); the transaction only lands once.
  const outKey = Object.keys(room.out ?? {}).join(',')
  useEffect(() => {
    if (watching) return
    for (const s of orderOf(live)) {
      const p = seats[s]
      if (p && room.out?.[p.id]) session.move<Live>((cur) => drop(cur, s)).catch(() => {})
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [outKey])

  const playing = orderOf(live)
  /** a seat's card: its colours and how many it has home ('left' once it's gone) */
  const card = (s: Seat) => {
    const gone = !playing.includes(s)
    return (
      <ScoreCard
        key={s}
        p={seats[s]}
        you={mine(s)}
        active={local && inMatch && live.turn === s}
        turn={inMatch && live.turn === s}
        value={gone ? '–' : `${homeCount(live, s)}/${tokenTotal(live, s)}`}
        meta={gone ? 'left' : <Swatches colors={colorsOf(live, s)} />}
      />
    )
  }
  const scoreboard = many ? (
    <div className="sp-hud-many">{seats.map((p, s) => p && card(s))}</div>
  ) : (
    <>
      {card(0)}
      <span className="mt-ended__vs" aria-hidden="true">vs</span>
      {card(1)}
    </>
  )

  if (abandoned && !over) return <MatchEnded room={room} me={me} seats={seats} exit={exit} scoreboard={scoreboard} />
  if (showResults) return <Results room={room} me={me} st={st} seats={seats} exit={exit} />

  const mySeat = noYou ? null : me.seatN
  return (
    <>
      <LudoTable
        // another colour at the bottom is another way round for the board
        key={turnFor(colorsOf(live, mySeat ?? 0)[0] ?? 'yellow')}
        live={live}
        match={st.match}
        seats={seats}
        me={mySeat}
        hands={!watching}
        on={!abandoned}
        change={(f) => void session.move<Live>(f).catch(() => {})}
        onEnd={() => setLanded(st.match)}
      />
      {away.map((a) => (
        <AwayNote key={a.id} game={GAME} code={room.code} who={a} secs={a.secs} carryOn={carryOn && 'taken off the board'} />
      ))}
    </>
  )
}

function Swatches({ colors }: { colors: Color[] }) {
  return (
    <span className="ld-swatches" aria-label={colorList(colors)}>
      {colors.map((c) => (
        <i key={c} style={{ background: COLOR_HEX[c] }} />
      ))}
    </span>
  )
}

/* ── Results ─────────────────────────────────────────────────────────── */

function Results({ room, me, st, seats, exit }: { room: Room; me: Me; st: LudoState; seats: (Seated | null)[]; exit: MatchExit }) {
  const { play: sound } = useSound()
  const session = useSession(GAME, room.code)
  const live = st.live
  const winner: number = live.winner ?? -1
  // on one device (or watching) there’s no "you" to compare against
  const noYou = session.local || !!session.watching
  const iWon = noYou ? winner !== -1 : winner === me.seatN
  const many = seats.filter(Boolean).length > 2
  const name = (k: number) => seats[k]?.name ?? `Player ${k + 1}`

  const cheered = useRef(false)
  useEffect(() => {
    if (iWon && !cheered.current) {
      cheered.current = true
      sound('findBig')
    }
  }, [iWon, sound])

  // a rematch is for everyone still in the room, and starts once they're all ready
  const ready = st.ready ?? {}
  const inRoom = stillIn(room)
  const others = inRoom.filter((p) => p.id !== me.id)
  const imReady = !!ready[me.id]
  const othersReady = others.length > 0 && others.every((p) => ready[p.id])
  const oppGone = room.status === 'abandoned' || !others.length || others.every((p) => !p.online)
  const dealt = useRef(false)
  useEffect(() => {
    if (!me.isHost || dealt.current || !imReady || !othersReady) return
    dealt.current = true
    session.start({ ...initialLudoState(st.mode, st.color, st.match + 1, inRoom.map((p) => p.seat)) })
  }, [session, me.isHost, imReady, othersReady, st.mode, st.color, st.match, inRoom])

  // the standings: the winner, then whoever has most home, then whoever's furthest round
  const playing = orderOf(live)
  const standing = [...playing].sort((a, b) => (a === winner ? -1 : b === winner ? 1 : homeCount(live, b) - homeCount(live, a) || progress(live, b) - progress(live, a)))
  const gone = seats.flatMap((p, k) => (p && !playing.includes(k) ? [k] : []))
  const scores = seats.map((_, s) => (s === winner ? 1 : 0))
  const rivalry = useRivalryMulti(GAME, room, me, seats, scores, playing, st.match, ludoMoments(live), ludoFeats(live))
  const home = (k: number) => homeCount(live, k)
  const total = tokenTotal(live, winner === -1 ? standing[0] : winner)
  const scoreLine = standing.map(home).join(' — ')
  const cardPlayers = seats.flatMap((p, k) =>
    p ? [{ name: p.name, seat: k as SeatN, score: playing.includes(k) ? `${home(k)}/${tokenTotal(live, k)}` : '–', meta: playing.includes(k) ? 'home' : 'left' }] : [],
  )
  const card: CardInput = {
    game: 'Ludo',
    winner: cardPlayers.findIndex((p) => p.seat === winner),
    scoreLine,
    headline: winner === -1 ? undefined : 'ALL TOKENS HOME',
    link: shareLink(GAME),
    rivalry: rivalry?.card,
    players: cardPlayers,
    detail: {
      kind: 'ludo',
      yards: COLORS.map((c) => ({ x: YARD[c][0], y: YARD[c][1], hex: allColors(live).includes(c) ? COLOR_HEX[c] : null })),
      tokens: allColors(live).flatMap((c) =>
        (live.tokens[c] ?? []).map((pos, i) => {
          const [x, y] = spot({ c, i, pos })
          return { x, y, hex: COLOR_HEX[c], home: pos === HOME }
        }),
      ),
      stats: [
        ['Colours', st.mode === 'full' && !many ? '2 each' : '1 each'],
        ['Captures', standing.map((k) => live.caps?.[k] ?? 0).join(' — ')],
      ],
    },
  }
  const message = many ? multiMessage(standing.map(name), winner === -1 ? null : name(winner)) : shareMessage('Ludo', GAME, [name(0), name(1)], winner as 0 | 1 | -1, scoreLine)
  const caps = (k: number) => live.caps?.[k] ?? 0

  return (
    <EndScene
      game={GAME}
      winner={winner}
      places={standing}
      party={iWon}
      note={<>Match {st.match} · Ludo · {many ? `${seats.filter(Boolean).length} players` : st.mode === 'full' ? '2 colours each' : '1 colour each'}</>}
      title={winner === -1 ? 'Draw' : iWon && !noYou ? 'You win' : `${name(winner)} wins`}
      line={<>All {total} tokens home</>}
      cast={many ? (
            [...standing, ...gone].map((k) => <ScoreCard key={k} p={seats[k]} you={!noYou && k === me.seatN} value={playing.includes(k) ? `${home(k)}/${tokenTotal(live, k)}` : '–'} meta={playing.includes(k) ? `${caps(k)} capture${caps(k) === 1 ? '' : 's'}` : 'left'} />)
          ) : (
            <>
              <ScoreCard p={seats[0]} you={!noYou && me.seatN === 0} value={`${home(0)}/${tokenTotal(live, 0)}`} meta={`${caps(0)} capture${caps(0) === 1 ? '' : 's'}`} />
              <ScoreCard p={seats[1]} you={!noYou && me.seatN === 1} value={`${home(1)}/${tokenTotal(live, 1)}`} meta={`${caps(1)} capture${caps(1) === 1 ? '' : 's'}`} />
            </>
          )}
      rivalry={rivalry}
      actions={
        <ResultActions
          card={card}
          message={message}
          oppName={others.map((p) => p.name).join(' & ') || undefined}
          imReady={imReady}
          oppReady={othersReady}
          oppGone={oppGone}
          onReady={() => (sound('tap'), session.ready(me.id))}
          onLeave={exit.now}
          watching={session.watching}
        />
      }
    />
  )
}

/** The share text for a 3–4 player game, names in finishing order. */
function multiMessage(names: string[], winner: string | null) {
  const url = `${location.origin}/${GAME}`
  const list = (xs: string[]) => (xs.length > 1 ? `${xs.slice(0, -1).join(', ')} and ${xs.at(-1)}` : xs[0])
  if (!winner) return `${list(names)} played Ludo on Lash vs Seven. Your turn: ${url}`
  return `${winner} brought every token home first at Ludo against ${list(names.filter((x) => x !== winner))} on Lash vs Seven. Think you can do better? ${url}`
}
