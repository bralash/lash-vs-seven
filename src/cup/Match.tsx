import { memo, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { useBlocker, useLocation, useNavigate } from 'react-router-dom'
import { Rules } from '../components/Icons'
import { HowToPlay } from '../components/HowToPlay'
import { TopBar } from '../components/TopBar'
import { footballSense } from '../games/football/bot'
import { FootballMatch } from '../games/football/FootballMatch'
import { gameBySlug } from '../games/registry'
import { playerId } from '../lib/firebase'
import { usePageColour } from '../lib/pageColour'
import { useServerNow } from '../lib/serverTime'
import { ConfirmLeave } from '../lobby/ConfirmLeave'
import { FaceOff, Note, Wait } from '../lobby/parts'
import { dropPlayer, trackPresence, watchRoom, type Room } from '../lobby/rooms'
import { useRoom } from '../lobby/useRoom'
import { CupContext } from '../match/cup'
import { FlairsProvider } from '../match/flair'
import { LooksProvider, looksFor, WearsProvider, wearsFor } from '../match/looks'
import { GameMenu } from '../match/GameMenu'
import { Reactions } from '../match/Reactions'
import { SelfOffline } from '../match/SelfOffline'
import { LocalSessionProvider, WATCH_SESSION, type Session } from '../match/session'
import { Spectators } from '../match/Spectators'
import { useEndUp } from '../match/stage'
import { applyMove } from '../match/turns'
import { UltEarn } from '../match/Ultimates'
import { VoiceNotes } from '../match/Voice'
import { claimWalkover, cupUrl, startCupMatch } from './cups'
import { isOps, NO_SHOW_MS, roundName, roundsIn, type Cup, type Place } from './logic'
import { faceOf } from './people'

const football = gameBySlug('football')!
const GAME = 'football'
const NO_FLAIR = {}

export const clockOf = (ms: number) => {
  const s = Math.max(0, Math.ceil(ms / 1000))
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`
}

/**
 * One match of the cup, in its football room: mine, or one I'm watching. Ops has no phone of her own, so
 * the person playing her runs her side from here, and everybody else sees it like any other match.
 */
export const CupMatchView = memo(function CupMatchView({ cup, place, code, watching, name, ready, onBack }: { cup: Cup; place: Place; code: string; watching?: boolean; name: string; /** while watching: my own match can be played */ ready?: boolean; onBack: () => void }) {
  const pid = playerId()
  const live = useRoom(GAME, code)
  const [asking, setAsking] = useState(false)
  const [rules, setRules] = useState(false)
  const tie = place.tie!
  const bot = isOps(tie.a) ? tie.a : isOps(tie.b) ? tie.b : null
  const rounds = roundsIn(cup.slots!.length)
  const round = roundName(place.round, rounds)

  useEffect(() => (watching ? watchRoom(GAME, code, name) : trackPresence(GAME, code)), [watching, code, name])

  const raw = live.status === 'ready' ? live.room : null
  // Ops takes the empty second seat on every screen
  const room = useMemo<Room | null>(
    () => (raw && bot ? { ...raw, players: { ...raw.players, [bot]: { name: faceOf(cup, bot).name, seat: 1, online: true, joinedAt: 0 } } } : raw),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [raw, bot],
  )
  const session = useMemo<Session | null>(
    () =>
      watching
        ? WATCH_SESSION
        : bot
          ? { local: false, bot: true, level: 'medium', move: (f) => applyMove(GAME, code, f), ready: () => {}, start: () => {} }
          : null,
    [watching, bot, code],
  )

  // both here: whoever opened the room starts it
  const foe = tie.a === pid ? tie.b : tie.a
  const started = useRef(false)
  const bothHere = !watching && room?.status === 'waiting' && room.hostId === pid && (!!bot || !!room.players?.[foe]?.online)
  useEffect(() => {
    if (!bothHere || started.current) return
    started.current = true
    startCupMatch(code, place.round === rounds - 1).catch(() => (started.current = false))
  }, [bothHere, code])

  /* ── leaving a live match puts the other one through, so ask first (Back too) ── */
  const inPlay = !watching && room?.status === 'playing' && !(room.state?.live as { result?: unknown } | undefined)?.result
  const navigate = useNavigate()
  const here = useLocation()
  const buffered = useRef(false)
  useEffect(() => {
    if (!inPlay || buffered.current) return
    buffered.current = true
    // someone who came by link has no page of ours behind them: give their first Back something to land on
    navigate({ pathname: here.pathname, search: here.search }, { state: { matchBuffer: code } })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [inPlay])
  const going = useRef(false)
  const blocker = useBlocker(({ currentLocation: a, nextLocation: b, historyAction }) => inPlay && buffered.current && !going.current && (historyAction === 'POP' || a.pathname !== b.pathname))
  const stay = () => {
    setAsking(false)
    if (blocker.state === 'blocked') blocker.reset()
  }
  const leave = () => {
    going.current = true
    dropPlayer(GAME, code, pid, 'left').catch(() => {})
    if (blocker.state === 'blocked' && blocker.location.pathname !== here.pathname) return blocker.proceed()
    stay()
    onBack()
  }

  const ended = useEndUp()
  const played = !!room && room.status !== 'waiting'
  const onPitch = !!room && room.status !== 'waiting' && !ended
  usePageColour(onPitch ? '#7fc7a4' : '#fffaec')
  useLayoutEffect(() => document.documentElement.style.setProperty('--ground', '#7fc7a4'), [])

  const looks = room && looksFor(room, { [tie.a]: faceOf(cup, tie.a).look, [tie.b]: faceOf(cup, tie.b).look })
  const names = Object.fromEntries(Object.entries(room?.players ?? {}).filter(([id]) => id !== pid).map(([id, p]) => [id, p.name]))
  const last = place.round === rounds - 1
  const context = useMemo(() => ({ round, prize: last ? 'the champion' : `in the ${roundName(place.round + 1, rounds).toLowerCase()}`, back: onBack }), [round, last, place.round, rounds, onBack])

  const talk = room && room.status !== 'waiting' && (
    <>
      <VoiceNotes game={GAME} code={code} pid={pid} names={names} listen={watching} />
      <Reactions game={GAME} code={code} pid={pid} other={watching ? null : faceOf(cup, foe).name} names={names} watching={watching} />
    </>
  )

  let screen
  if (live.status === 'loading') screen = <Wait>Onto the pitch…</Wait>
  else if (!room) {
    screen = (
      <Note title="This match has closed" mood="think" actions={<button type="button" className="soft-go" onClick={onBack}>Back to the cup</button>}>
        <p>The bracket has the latest.</p>
      </Note>
    )
  } else if (room.status === 'waiting') screen = <Waiting cup={cup} place={place} room={room} round={round} watching={watching} onBack={onBack} />
  else {
    const me = watching ? { id: pid, seat: 0 as const, seatN: 0 as const, isHost: false } : { id: pid, seat: (room.players[pid]?.seat ?? 0) as 0 | 1, seatN: (room.players[pid]?.seat ?? 0) as 0 | 1, isHost: room.hostId === pid }
    const match = (
      <LooksProvider value={looks!}>
        <WearsProvider value={wearsFor(room)}>
          <FlairsProvider value={NO_FLAIR}>
            <FootballMatch room={room} me={me} exit={{ request: () => setAsking(true), now: onBack }} />
          </FlairsProvider>
        </WearsProvider>
      </LooksProvider>
    )
    screen = (
      <CupContext.Provider value={context}>
        <UltEarn room={room} sense={footballSense} />
        {session ? <LocalSessionProvider value={session}>{match}</LocalSessionProvider> : match}
        {!watching && room.status === 'playing' && <SelfOffline game={GAME} />}
        <Spectators game={GAME} code={code} pid={pid} watchers={room.watchers} invite={!watching && room.status === 'playing' ? { url: cupUrl(cup.code), name: 'Peka Cup' } : undefined} />
      </CupContext.Provider>
    )
  }

  return (
    <div className={`page lobby home cup-match${onPitch ? ' play' : ''}`}>
      <TopBar
        left={<span className={played ? 'topbar__title' : 'lb-soft-title'}>{round}</span>}
        right={
          <>
            {talk}
            {!played && <button type="button" className="icon-btn" onClick={() => setRules(true)} aria-label="How to play"><Rules /></button>}
          </>
        }
        menu={
          played || watching ? (
            <GameMenu
              onRules={() => setRules(true)}
              leave={watching ? { label: 'Back to the cup', go: onBack } : inPlay ? { label: 'Leave match', go: () => setAsking(true) } : undefined}
            />
          ) : undefined
        }
      />
      {watching && ready && <button type="button" className="cup-ready" onClick={onBack}>Your match is ready <b>Go</b></button>}
      {screen}
      {rules && <HowToPlay rules={CUP_RULES} onClose={() => setRules(false)} />}
      {(asking || blocker.state === 'blocked') && inPlay && <ConfirmLeave kind="match" other={faceOf(cup, foe).name} cup onStay={stay} onLeave={leave} />}
    </div>
  )
})

/** the football's own first two rules, then what's different in a cup */
export const CUP_RULES = [
  ...football.rules!.slice(0, 2),
  { title: 'Winning', body: 'First to 3 goals goes through and the loser is out. After 8 minutes the next goal wins, whatever the score.' },
  { title: 'The clock', body: 'You have 30 seconds for each shot. Run out and it’s the other player’s turn.' },
  { title: 'Not here?', body: 'If someone doesn’t turn up within 3 minutes, or leaves, whoever they were playing goes through. If the connection drops you have 3 minutes to come back.' },
  { title: 'Ops', body: 'Ops fills any empty places, and she can win the cup.' },
]

function Waiting({ cup, place, room, round, watching, onBack }: { cup: Cup; place: Place; room: Room; round: string; watching?: boolean; onBack: () => void }) {
  const now = useServerNow(500)
  const pid = playerId()
  const tie = place.tie!
  const foe = tie.a === pid ? tie.b : tie.a
  const here = !!room.players?.[foe]?.online
  // from when they were last seen to be missing on this phone, and never before the room could be claimed
  const [since, setSince] = useState(() => now)
  useEffect(() => setSince(now), [here]) // eslint-disable-line react-hooks/exhaustive-deps
  const left = Math.max(since, room.createdAt) + NO_SHOW_MS + 1500 - now
  const late = !watching && !here && !isOps(foe) && left <= 0
  // tried again every few seconds: the first try can be a moment too early for the server's clock
  const beat = late ? Math.floor(now / 4000) : 0
  useEffect(() => {
    if (beat) claimWalkover(cup.code, place.id)
  }, [beat, cup.code, place.id])
  const put = (id: string, shadow: boolean) => ({ ...faceOf(cup, id), mood: 'hello' as const, shadow })
  const other = faceOf(cup, foe).name
  return (
    <main className="lb lb--duo screen-in">
      <FaceOff game={football} title={watching ? round : here ? 'Kick-off!' : `Waiting for ${other}`} line={watching ? 'They’re about to start' : here ? round : `They have ${clockOf(Math.min(left, NO_SHOW_MS))} to turn up, or you go through`} cast={[tie.a, tie.b].map((id) => put(id, !isOps(id) && !room.players?.[id]?.online))} />
      <div className="lb-do"><button type="button" className="lb-soft lb-soft--big" onClick={onBack}>Back to the bracket</button></div>
    </main>
  )
}
