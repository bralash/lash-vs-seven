import { useCallback, useEffect, useLayoutEffect, useRef, useState, type FormEvent, type ReactNode } from 'react'
import { Link, useBlocker, useLocation, useNavigate, useSearchParams } from 'react-router-dom'
import { PAPER } from '../components/crew/paper'
import { PaperHead } from '../components/crew/paper/kit'
import { HowToPlay, type RulesDemo } from '../components/HowToPlay'
import { ArrowLeft, Copy, Exit, Maximize, Minimize } from '../components/Icons'
import { TopBar } from '../components/TopBar'
import type { GameMeta } from '../games/registry'
import { useSound } from '../lib/sound'
import { useFullscreen } from '../lib/useFullscreen'
import { playerId, signIn } from '../lib/firebase'
import { KEYS, hasLeft, load, markLeft, save } from '../lib/storage'
import {
  CODE_LENGTH,
  createRoom,
  inviteUrl,
  joinRoom,
  leaveRoom,
  abandonRoom,
  canWatch,
  normalizeCode,
  peekRoom,
  seatedPlayers,
  startMatch,
  stakeAgreed,
  stillIn,
  takeOut,
  takeOverHost,
  trackPresence,
  watchRoom,
  type AnySeat,
  type JoinFailure,
  type Room,
} from './rooms'
import { OneDevice } from './OneDevice'
import { ConfirmLeave, type LeaveKind } from './ConfirmLeave'
import { LocalGame, LocalSetup, loadLocal, saveLocal, type LocalMatch } from './LocalGame'
import { towerMatch } from '../tower/start'
import { floorOf, gameAt } from '../tower/floors'
import { settleFloor } from '../tower/tower'
import { useEndUp } from '../match/stage'
import { OpsReactions } from '../match/OpsReactions'
import { Reactions } from '../match/Reactions'
import { SelfOffline } from '../match/SelfOffline'
import { BOT_NAME, type Brain, type OpsSense } from '../match/bot'
import { ICONS } from '../pages/home/icons'
import { usePageColour } from '../lib/pageColour'
import { useAboveKeyboard } from '../lib/useAboveKeyboard'
import { FaceOff, Note, Panel, Picture, Somebody, useMyself, Wait, type Standing } from './parts'
import { RoomSettings } from './RoomSettings'
import { StakePanel } from './StakePanel'
import { TakeOut } from './TakeOut'
import { LooksProvider, WearsProvider, looksFor, wearsFor } from '../match/looks'
import { LocalSessionProvider, WATCH_SESSION } from '../match/session'
import { withFeats } from '../match/feats'
import { Spectators } from '../match/Spectators'
import { TauntLayer } from '../match/Taunts'
import { ThrowLayer, throwsIn } from '../match/Throws'
import { UltEarn, UltLayer } from '../match/Ultimates'
import { VoiceNotes } from '../match/Voice'
import { useRoom } from './useRoom'
import { CupDoor } from '../cup/art'
import { touchProfile } from '../lib/profile'
import { playedGame } from '../lib/recent'

export interface MatchOption {
  label: string
  /** `short`: how the waiting room's tile says it, if the label is long; `swatch`: a colour to show for it */
  choices: { value: string; label: string; short?: string; swatch?: string }[]
  initial: string
}

/** One or more host settings, normalised to a list. */
export const optionList = (o?: MatchOption | MatchOption[]) => (Array.isArray(o) ? o : o ? [o] : [])

export interface MatchExit {
  /** asks "Leave the match?" first — use while the match is live */
  request: () => void
  /** leaves straight away — for screens where the match is already over */
  now: () => void
}

export interface Me {
  id: string
  /** your seat in a two-player game */
  seat: 0 | 1
  /** your seat in a game for up to four (the same as `seat` in two-player games) */
  seatN: AnySeat
  isHost: boolean
}

interface Props {
  game: GameMeta
  /** Rendered once the host starts the match. */
  renderGame: (room: Room, me: Me, exit: MatchExit) => ReactNode
  /** Initial game state written when the host presses Start. `seats`: the seats taken, in order (games for more than two need it) */
  initialState?: (choice?: string, all?: string[], seats?: number[]) => Record<string, unknown>
  /** settings the host picks in the waiting room (e.g. best of 3/5/7), passed to initialState: the first as `choice`, every one in `all` */
  option?: MatchOption | MatchOption[]
  /** lets you play Ops, the computer, on this device */
  bot?: Brain
  /** how Ops reads the match, so she can send reactions during it */
  sense?: OpsSense
  /** a walk-through shown above the rules in How to play */
  rulesDemo?: RulesDemo
}

const FAILURE_COPY: Record<JoinFailure, string> = {
  missing: 'That room doesn’t exist or has closed.',
  started: 'That match has already started.',
  full: 'That room is full.',
  ended: 'That match has ended — a player left.',
  youLeft: 'You left this match, so it’s over for both of you.',
  youDropped: 'You lost connection, and the match ended while you were away.',
  oppLeft: 'Your opponent left, so the match is over.',
  oppDropped: 'Your opponent lost connection and didn’t make it back, so the match is over.',
  offline: 'Couldn’t reach the server. Check your connection and try again.',
}

type There = Pick<Standing, 'name' | 'look' | 'wear'>
export type Invite =
  | { state: 'checking' }
  | { state: 'ok'; hostName: string; rejoin: boolean; /** everyone else already in it, the host first */ there: There[] }
  /** `watch`: the match can be watched instead (it's started, or full), who's hosting it, and who's in it */
  | { state: 'bad'; error: JoinFailure; watch?: string; there?: There[] }

/** Set while leaving would cost someone something (a live match, or a guest waiting on the host). */
interface LeaveGuard {
  kind: LeaveKind
  other: string | null
  /** two or more others are still in, so the match goes on without you */
  carryOn?: boolean
  /** the stake, while a staked match is being played */
  stake?: string
  /** everyone else in the room by id, so a reaction says whose it is */
  names?: Record<string, string>
  /** identifies the match, so the back-buffer below is pushed once per match */
  key: string
  /** what confirming does: end the online match, or drop the pass-and-play game */
  leave: () => void
}

/** games played in a 3D place that fills the screen: the colour at its edges, for the phone's own bars */
const PLACES: Record<string, string> = { chess: '#0b0705', oware: '#a8683f', checkers: '#a98f6f', battleship: '#1d6d92', connect4: '#7a4a28', spar: '#1c2752', uno: '#e3bd84', quoridor: '#b86238', ludo: '#7a4128', ring: '#58a9dc', hoops: '#5a4a86', pool: '#1f0b16', memory: '#c08a55', pong: '#1d1540', dotrush: '#e09a2c', football: '#7fc7a4', golf: '#4f9a5c', shootout: '#c9683f', ampe: '#eec38a' }

export function Lobby({ game, renderGame, initialState, option, bot, sense, rulesDemo }: Props) {
  const [params, setParams] = useSearchParams()
  const urlCode = normalizeCode(params.get('room') ?? '')
  const [inRoom, setInRoom] = useState<string | null>(null)
  /** what the back arrow does in a room before the match: the room's own Close / Leave */
  const roomBack = useRef<(() => void) | null>(null)
  // watching someone else's match: the room, and the name we watch under
  const [watching, setWatching] = useState<{ code: string; name: string } | null>(null)
  // the players' names, for a watcher's reactions and voice notes
  const [watchNames, setWatchNames] = useState<Record<string, string> | undefined>(undefined)
  const [invite, setInvite] = useState<Invite | null>(null)
  const [showRules, setShowRules] = useState(false)
  const [guard, setGuard] = useState<LeaveGuard | null>(null)
  const [asking, setAsking] = useState(false)
  // a match on screen keeps the match look; everything before it is the lobby's
  const [live, setLive] = useState(false)
  const leaving = useRef(false)
  const bufferedFor = useRef<string | null>(null)

  // Pass-and-play: games that support it can also be played by two people on this device.
  const canLocal = game.modes !== 'online'
  // a rival's Challenge opens a room even if a pass & play match is saved here (it stays saved for next time)
  const challenging = !!(useLocation().state as { challenge?: string } | null)?.challenge
  // a Tower floor (opened from /tower): its match against the guardian, or the one already under way
  // (the boss floor's later games arrive with the score so far)
  const asked = (useLocation().state as { tower?: number | { floor: number; wins: [number, number] } } | null)?.tower
  const towerAsk = typeof asked === 'number' ? { floor: asked, wins: [0, 0] as [number, number] } : asked
  const [local, setLocal] = useState<LocalMatch | null>(() => {
    if (!canLocal || challenging) return null
    const saved = loadLocal(game.slug)
    const askedFloor = towerAsk && floorOf(towerAsk.floor)
    // only the floor's own game (on the boss floor, the one that's next) starts it
    const fits = askedFloor && gameAt(askedFloor, towerAsk.wins) === game.slug
    if (towerAsk && fits && bot && !(saved?.tower?.floor === towerAsk.floor && !saved.tower.done)) {
      const m = towerMatch(towerAsk.floor, initialState, towerAsk.wins)
      saveLocal(game.slug, m)
      return m
    }
    return saved
  })
  // which one-device setup is open: two people, or you against Ops
  // ("On my own" and "Play again" on the homepage open the Ops one straight away)
  const solo = !!(useLocation().state as { solo?: boolean } | null)?.solo
  const [setup, setSetup] = useState<false | 'local' | 'bot'>(solo && canLocal && bot ? 'bot' : false)
  const endLocal = useCallback(() => {
    // leaving a Tower floor before it's decided counts as losing it
    const t = loadLocal(game.slug)
    if (t?.tower && !t.tower.done) settleFloor(t.tower.floor, false, `${t.startedAt ?? 0}:left`)
    saveLocal(game.slug, null)
    setLocal(null)
    setSetup(false)
  }, [game.slug])
  // against Ops, the live state also feeds her reactions in the top bar
  const [opsState, setOpsState] = useState<Record<string, unknown> | null>(null)
  const keepLocal = useCallback(
    (m: LocalMatch) => {
      saveLocal(game.slug, m)
      setOpsState(m.bot ? m.state : null)
    },
    [game.slug],
  )
  useEffect(() => {
    if (local) setGuard({ kind: 'local', other: null, key: 'local', leave: endLocal })
    else setGuard((g) => (g?.kind === 'local' ? null : g))
  }, [local, endLocal])

  // Rooms need a player id, which comes from a silent anonymous sign-in (instant on return visits).
  const [auth, setAuth] = useState<'pending' | 'ready' | 'failed'>('pending')
  const [authTry, setAuthTry] = useState(0)
  useEffect(() => {
    let alive = true
    setAuth('pending')
    signIn().then(
      () => alive && setAuth('ready'),
      () => alive && setAuth('failed'),
    )
    return () => {
      alive = false
    }
  }, [authTry])

  const navigate = useNavigate()
  const location = useLocation()

  // Any navigation away while guarded goes through the confirm: links, the logo, and every
  // back/forward press (POP) — including one onto the same-URL buffer entry pushed below.
  const blocker = useBlocker(
    ({ currentLocation, nextLocation, historyAction }) =>
      !!guard &&
      !leaving.current &&
      (historyAction === 'POP' ||
        currentLocation.pathname !== nextLocation.pathname ||
        currentLocation.search !== nextLocation.search),
  )
  useEffect(() => {
    if (guard) return
    leaving.current = false
    bufferedFor.current = null // a later rejoin gets a fresh back-buffer
    if (blocker.state === 'blocked') blocker.proceed() // nothing left to protect
  }, [guard, blocker])

  // Players who arrive by invite link have no in-app page behind them, so their first Back
  // would leave the site before the app could ask. Push one same-URL entry when a match starts
  // so that first Back is an in-app navigation the blocker can catch.
  const inMatchCode = guard?.kind === 'match' || guard?.kind === 'local' ? guard.key : null
  // the homepage's "Play again" row (a Tower floor isn't a game you picked)
  const vsOps = !!local?.bot
  const onTower = !!local?.tower
  useEffect(() => {
    if (inMatchCode && !onTower) playedGame(game.slug, vsOps)
  }, [inMatchCode, onTower, vsOps, game.slug])
  useEffect(() => {
    if (!inMatchCode || bufferedFor.current === inMatchCode) return
    bufferedFor.current = inMatchCode
    navigate({ pathname: location.pathname, search: location.search }, { state: { matchBuffer: inMatchCode } })
  }, [inMatchCode, navigate, location.pathname, location.search])

  // Validate an invite link up front — before asking for a name.
  useEffect(() => {
    if (auth !== 'ready' || !urlCode || inRoom === urlCode || watching?.code === urlCode) return
    let alive = true
    setInvite({ state: 'checking' })
    peekRoom(game.slug, urlCode).then((res) => {
      if (!alive) return
      if ('error' in res) {
        const room = res.room
        const watchable = !!game.watch && !!room && canWatch(room)
        // watching it before a refresh: straight back to watching
        if (watchable && room.watchers?.[playerId()]) return setWatching({ code: urlCode, name: load(KEYS.name)?.trim() || room.watchers[playerId()].name })
        const host = room && Object.values(room.players ?? {}).find((p) => p.seat === 0)
        return setInvite({ state: 'bad', error: res.error, watch: watchable ? (host?.name ?? 'Someone') : undefined, there: watchable ? standing(room) : undefined })
      }
      const me = res.room.players?.[playerId()]
      // Already seated (e.g. page refresh) — go straight back in, unless they chose to leave.
      if (me && !hasLeft(game.slug, urlCode)) return setInRoom(urlCode)
      const host = seatedPlayers(res.room)[0]
      setInvite({ state: 'ok', hostName: host?.name ?? 'Someone', rejoin: !!me, there: standing(res.room).filter((p) => p.id !== playerId()) })
    })
    return () => {
      alive = false
    }
  }, [game.slug, game.watch, urlCode, inRoom, watching?.code, auth])

  const enterRoom = (code: string) => {
    markLeft(game.slug, null)
    setInRoom(code)
    setInvite(null)
    // a step of its own in the history, so the phone's back button comes back here to the lobby
    setParams({ room: code }, { replace: !!urlCode })
  }
  const enterWatch = (code: string, name: string) => {
    setWatching({ code, name })
    setInvite(null)
    setParams({ room: code }, { replace: true })
  }
  const exitRoom = () => {
    roomBack.current = null
    setWatching(null)
    setWatchNames(undefined)
    setInRoom(null)
    setInvite(null)
    setChallengeFor(null)
    setParams({}, { replace: true })
  }

  // the phone's back button from a room before its match: leave it (Close / Leave room), back in the lobby
  const lastUrlCode = useRef(urlCode)
  useEffect(() => {
    const was = lastUrlCode.current
    lastUrlCode.current = urlCode
    if (was && !urlCode && inRoom === was && guard?.kind !== 'match') (roomBack.current ?? exitRoom)()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [urlCode])

  // "Challenge" from the homepage's rivals: open a room right away (with the saved name) and say who
  // it's for. Without a saved name, the start screen asks as usual.
  const challenge = (location.state as { challenge?: string } | null)?.challenge ?? null
  const [challengeFor, setChallengeFor] = useState<string | null>(null)
  const [opening, setOpening] = useState(false)
  const challenged = useRef(false)
  useEffect(() => {
    if (!challenge || challenged.current || auth !== 'ready' || inRoom || urlCode || local) return
    const name = load(KEYS.name)?.trim()
    if (!name) return
    challenged.current = true
    setOpening(true)
    createRoom(game.slug, name, game.players?.[1]).then(
      (code) => {
        setOpening(false)
        setChallengeFor(challenge)
        enterRoom(code)
      },
      () => setOpening(false),
    )
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [challenge, auth, inRoom, urlCode, local, game.slug])

  const confirming = asking || blocker.state === 'blocked'
  const stay = () => {
    setAsking(false)
    if (blocker.state === 'blocked') blocker.reset()
  }
  const confirmLeave = () => {
    if (!guard) return
    leaving.current = true
    setAsking(false)
    // a Tower floor: back to the Tower
    const toTower = guard.kind === 'local' && !!loadLocal(game.slug)?.tower
    guard.leave()
    if (toTower) {
      if (blocker.state === 'blocked') blocker.reset()
      navigate('/hills')
      return
    }
    // Heading somewhere else (link, logo): let that navigation through.
    // Leave button, or Back onto our same-URL buffer: stay on this game and drop the room from the URL.
    if (blocker.state === 'blocked' && blocker.location.pathname !== location.pathname) {
      blocker.proceed()
      return
    }
    if (blocker.state === 'blocked') blocker.reset()
    exitRoom()
  }

  const rulesBtn = game.rules ? (
    <button type="button" className="icon-btn" onClick={() => setShowRules(true)} aria-label="How to play">
      <span aria-hidden="true">?</span>
      <span className="hide-sm" aria-hidden="true">How to play</span>
    </button>
  ) : null

  const inMatch = guard?.kind === 'match' || guard?.kind === 'local'
  const fullscreen = useFullscreen(inMatch && !!game.fullscreen)

  // …and the end of a match is back in the lobby's
  const ended = useEndUp()
  const soft = (!local && !live) || ended
  // a match is played on the game's own colour (styles/play.css)
  const ground = ICONS[game.slug]?.bg ?? '#fff0c4'
  useAboveKeyboard('.lb', 'form')
  usePageColour(soft ? '#fffaec' : PLACES[game.slug] ?? ground)
  useLayoutEffect(() => {
    document.documentElement.style.setProperty('--ground', ground)
    document.documentElement.style.setProperty('--beyond', PLACES[game.slug] ?? ground)
  }, [ground, game.slug])

  let screen: ReactNode
  if (local) {
    screen = (
      <LocalGame
        game={game}
        match={local}
        onChange={keepLocal}
        exit={{ request: () => setAsking(true), now: endLocal }}
        renderGame={renderGame}
        brain={local.bot ? bot : undefined}
        sense={sense}
        key={local.startedAt}
        onTowerAgain={(wins) => {
          if (!local.tower) return
          const f = floorOf(local.tower.floor)
          const next = f && gameAt(f, wins)
          if (next && next !== game.slug) {
            // the boss floor's next game is on another page: take the score there (this one's decided, so no loss)
            const floor = local.tower.floor
            saveLocal(game.slug, null)
            setLocal(null)
            leaving.current = true
            navigate(`/${next}`, { state: { tower: { floor, wins } } })
            return
          }
          const m = towerMatch(local.tower.floor, initialState, wins)
          saveLocal(game.slug, m)
          setLocal(m)
        }}
        onTowerExit={() => {
          leaving.current = true
          endLocal()
          navigate('/hills')
        }}
      />
    )
  } else if (setup) {
    screen = (
      <LocalSetup
        game={game}
        option={option}
        initialState={initialState}
        vsBot={setup === 'bot'}
        onStart={(m) => {
          saveLocal(game.slug, m)
          setLocal(m)
        }}
        onBack={() => setSetup(false)}
      />
    )
  } else if (auth !== 'ready') {
    screen =
      auth === 'failed' ? (
        <Note title="Can’t connect" mood="sorry" actions={
          <>
            {canLocal && bot && <button type="button" className="soft-go" onClick={() => setSetup('bot')}>Play {BOT_NAME}</button>}
            {canLocal && game.modes !== 'vs Ops' && game.modes !== 'online + Ops' && <button type="button" className="lb-soft lb-soft--big" onClick={() => setSetup('local')}>Pass &amp; play</button>}
            <button type="button" className={canLocal ? 'lb-soft lb-soft--big' : 'soft-go'} onClick={() => setAuthTry((n) => n + 1)}>Try again</button>
          </>
        }>
          <p>{FAILURE_COPY.offline}{canLocal && ' You can still play on this phone.'}</p>
        </Note>
      ) : (
        <Wait>Connecting…</Wait>
      )
  } else if (opening && !inRoom) {
    screen = <Wait>Opening a room for {challenge}…</Wait>
  } else if (inRoom) {
    screen = (
      <OneDevice key={inRoom} game={game.slug} code={inRoom} back={`Back to ${game.name}`} onBack={exitRoom}>
        <WaitingRoom
          game={game}
          code={inRoom}
          onExit={exitRoom}
          onGuard={setGuard}
          onLive={setLive}
          onRequestLeave={() => setAsking(true)}
          backRef={roomBack}
          renderGame={renderGame}
          sense={sense}
          initialState={initialState}
          option={option}
          challengeFor={challengeFor}
        />
      </OneDevice>
    )
  } else if (watching) {
    screen = <WatchRoom game={game} code={watching.code} name={watching.name} onExit={exitRoom} onNames={setWatchNames} onLive={setLive} renderGame={renderGame} sense={sense} />
  } else if (urlCode && invite) {
    screen = <InviteScreen game={game} code={urlCode} invite={invite} onJoined={enterRoom} onWatch={enterWatch} onDismiss={exitRoom} />
  } else {
    screen = (
      <StartScreen
        game={game}
        onEnter={enterRoom}
        onWatch={game.watch ? enterWatch : undefined}
        onLocal={canLocal && game.modes !== 'vs Ops' && game.modes !== 'online + Ops' ? () => setSetup('local') : undefined}
        onBot={canLocal && bot ? () => setSetup('bot') : undefined}
      />
    )
  }

  return (
    <div className={`page lobby home${soft ? '' : ' play'}`}>
      <TopBar
        left={
          inMatch ? (
            // mid-match the only way out is the Leave button, so there's no back arrow to mis-tap
            <span className="topbar__title">
              {game.name}
              <span className="hide-sm">{local ? (local.tower ? ` · Paper Hills ${local.tower.floor}` : local.bot ? ` · vs ${BOT_NAME}` : ' · Pass & play') : ` · Room ${inRoom}`}</span>
            </span>
          ) : (
            <>
              {/* in a room, watching or setting up a game, back is this game's lobby; from the lobby, all games */}
              {inRoom || watching || setup ? (
                <button
                  type="button"
                  className="icon-btn"
                  aria-label={`Back to ${game.name}`}
                  onClick={() => {
                    if (setup && !inRoom && !watching) setSetup(false)
                    else if (inRoom && roomBack.current) roomBack.current()
                    else exitRoom()
                  }}
                >
                  <ArrowLeft />
                </button>
              ) : (
                <Link to="/" className="icon-btn" aria-label="All games">
                  <ArrowLeft />
                </Link>
              )}
              {soft && !ended ? (
                // the start and setup screens say it big right underneath
                (inRoom || watching) && <span className="lb-soft-title">{game.name}</span>
              ) : (
                <span className="topbar__title">
                  {game.name}
                  {watching && <span className="hide-sm"> · Watching</span>}
                </span>
              )}
            </>
          )
        }
        right={
          <>
            {guard?.kind === 'match' && inRoom && <VoiceNotes game={game.slug} code={inRoom} pid={playerId()} names={guard.names} />}
            {guard?.kind === 'match' && inRoom && !game.quiet && <Reactions game={game.slug} code={inRoom} pid={playerId()} other={guard.other} names={guard.names} />}
            {watching && watchNames && (
              <>
                <VoiceNotes game={game.slug} code={watching.code} pid={playerId()} names={watchNames} listen />
                <Reactions game={game.slug} code={watching.code} pid={playerId()} other={null} names={watchNames} watching />
              </>
            )}
            {local?.bot && sense && opsState && !game.quiet && (
              <OpsReactions key={local.startedAt} sense={sense} state={opsState} level={local.bot} as={local.tower ? { look: floorOf(local.tower.floor)!.guardian, name: floorOf(local.tower.floor)!.guardianName } : undefined} />
            )}
            {local && !local.bot && throwsIn(game.slug) && (
              <>
                <ThrowLayer me={null} />
                <TauntLayer me={null} />
                <UltLayer me={null} />
              </>
            )}
            {inMatch && game.fullscreen && fullscreen.supported && (
              <button type="button" className="icon-btn topbar__fullscreen" onClick={fullscreen.toggle} aria-label={fullscreen.on ? 'Exit full screen' : 'Full screen'} aria-pressed={fullscreen.on}>
                {fullscreen.on ? <Minimize /> : <Maximize />}
              </button>
            )}
            {rulesBtn}
          </>
        }
        end={
          inMatch ? (
            <button type="button" className="icon-btn icon-btn--leave" onClick={() => setAsking(true)} aria-label="Leave">
              <Exit /> <span className="hide-sm" aria-hidden="true">Leave</span>
            </button>
          ) : (
            // a watcher costs nobody anything by going, so there's no confirm
            watching && (
              <button type="button" className="icon-btn icon-btn--leave topbar__unwatch" onClick={exitRoom} aria-label="Stop watching">
                <Exit /> <span className="hide-sm" aria-hidden="true">Stop watching</span>
              </button>
            )
          )
        }
      />
      {screen}
      {showRules && game.rules && <HowToPlay rules={withFeats(game.slug, game.rules)} demo={rulesDemo} onClose={() => setShowRules(false)} />}
      {confirming && guard && <ConfirmLeave kind={guard.kind} other={guard.other} carryOn={guard.carryOn} stake={guard.stake} tower={guard.kind === 'local' && !!loadLocal(game.slug)?.tower && !loadLocal(game.slug)?.tower?.done} onStay={stay} onLeave={confirmLeave} />}
    </div>
  )
}

/* ── Name field shared by start + invite screens ────────────────────────── */

export function useSavedName() {
  const [name, setName] = useState(() => load(KEYS.name) ?? '')
  const commit = () => {
    const clean = name.trim().slice(0, 16)
    if (clean) {
      save(KEYS.name, clean)
      touchProfile()
    }
    return clean
  }
  return { name, setName, commit }
}

export function NameField({ value, onChange, autoFocus, placeholder = 'Player 1', label = 'Your name' }: { value: string; onChange: (v: string) => void; autoFocus?: boolean; placeholder?: string; label?: string }) {
  return (
    <label className="lb-field">
      <span>{label}</span>
      <input value={value} onChange={(e) => onChange(e.target.value)} placeholder={placeholder} maxLength={16} autoComplete="nickname" autoFocus={autoFocus} spellCheck={false} />
    </label>
  )
}

/** Joining with a code: the same four bits of paper the host's room shows, blank until you type on them. */
export function CodeField({ value, busy, disabled, say = 'Join a room', onChange, onSubmit }: { value: string; busy: boolean; disabled: boolean; say?: string; onChange: (v: string) => void; onSubmit: () => void }) {
  return (
    <form
      className={`lb-join${busy ? ' lb-join--busy' : ''}`}
      onSubmit={(e) => {
        e.preventDefault()
        onSubmit()
      }}
    >
      {/* it joins by itself; the button is for trying again, or for adding a name after the code */}
      {value.length === CODE_LENGTH && !disabled
        ? <button type="submit" className="lb-soft lb-join__go">Join</button>
        : <span className="lb-join__say">{busy ? 'Joining…' : say}<small>{busy ? 'Finding your friend' : 'Type their code'}</small></span>}
      {/* one real box lies over the papers, so pasting and the phone's keyboard work as usual */}
      <span className="lb-join__papers">
        {Array.from({ length: CODE_LENGTH }, (_, i) => (
          <i key={i} className={value[i] ? 'on' : i === value.length ? 'next' : undefined} aria-hidden="true">{value[i]}</i>
        ))}
        <input
          value={value}
          onChange={(e) => onChange(normalizeCode(e.target.value))}
          // the caret stays after the last letter, where the next one goes
          onSelect={(e) => {
            const box = e.currentTarget
            if (box.selectionStart === box.selectionEnd && box.selectionEnd !== box.value.length) box.setSelectionRange(box.value.length, box.value.length)
          }}
          readOnly={disabled}
          aria-label={`${say}: type its code, ${CODE_LENGTH} letters`}
          inputMode="text"
          enterKeyHint="go"
          autoCapitalize="characters"
          autoCorrect="off"
          autoComplete="off"
          spellCheck={false}
        />
      </span>
    </form>
  )
}

/* ── Start: create a room or join with a code ───────────────────────────── */

function StartScreen({
  game,
  onEnter,
  onWatch,
  onLocal,
  onBot,
}: {
  game: GameMeta
  onEnter: (code: string) => void
  /** this game can be watched: a code for a match that's started (or full) offers to watch it */
  onWatch?: (code: string, name: string) => void
  onLocal?: () => void
  onBot?: () => void
}) {
  const { name, setName, commit } = useSavedName()
  const [code, setCode] = useState('')
  const [busy, setBusy] = useState<'create' | 'join' | null>(null)
  const [error, setError] = useState('')
  // the room in the code can be watched instead
  const [watchable, setWatchable] = useState<string | null>(null)
  const { play } = useSound()

  const fail = (msg: string) => {
    setError(msg)
    setBusy(null)
    play('error')
  }

  const onCreate = async (e: FormEvent) => {
    e.preventDefault()
    const n = commit()
    if (!n) return fail('Add your name first.')
    setBusy('create')
    setError('')
    try {
      const c = await createRoom(game.slug, n, game.players?.[1])
      play('join')
      onEnter(c)
    } catch {
      fail('Couldn’t create a room. Check your connection and try again.')
    }
  }

  const join = async (code: string) => {
    const n = commit()
    if (!n) return fail('Add your name first.')
    if (code.length !== CODE_LENGTH) return fail(`Room codes are ${CODE_LENGTH} letters.`)
    setBusy('join')
    setError('')
    setWatchable(null)
    const res = await joinRoom(game.slug, code, n)
    if (!res.ok) {
      if (onWatch && res.room && canWatch(res.room)) setWatchable(code)
      return fail(FAILURE_COPY[res.error])
    }
    play('join')
    onEnter(code)
  }

  const me = useMyself()
  const online = game.modes !== 'vs Ops' && game.modes !== 'local'
  return (
    <main className="lb screen-in">
      <Panel game={game} kind="say">
        <div className="lb-top__text">
          <Picture slug={game.slug} />
          <h1>{game.name}</h1>
          {/* a line never starts with a dot, or splits 2–4 */}
          {game.tagline && <p>{game.tagline.replaceAll(' · ', '\u00a0· ').replaceAll('–', '\u2060–\u2060')}</p>}
        </div>
        <Somebody {...me} mood="hello" />
      </Panel>

      <div className="lb-do">
        {/* a game played only against Ops, or only on one device, for now: no rooms */}
        {game.modes === 'vs Ops' && onBot && <button type="button" className="soft-go lb-go" onClick={onBot}>Play {BOT_NAME}</button>}
        {game.modes === 'local' && onLocal && <button type="button" className="soft-go lb-go" onClick={onLocal}>Pass &amp; play</button>}
        {!online && <p className="lb-hint">Playing a friend online comes next</p>}

        {online && (
          <>
            <form className="lb-do" onSubmit={onCreate}>
              <NameField value={name} onChange={(n) => { setName(n); setError('') }} autoFocus={!name} />
              <button type="submit" className="soft-go lb-go" disabled={busy !== null}>{busy === 'create' ? 'Opening a room…' : 'Invite a friend'}</button>
            </form>
            <CodeField
              value={code}
              busy={busy === 'join'}
              disabled={busy !== null}
              onChange={(c) => {
                setCode(c)
                if (error) setError('')
                // the last letter joins: there's nothing else to press
                if (c.length === CODE_LENGTH && c !== code) join(c)
              }}
              onSubmit={() => join(code)}
            />
            <p className="lb-error" role="alert">{error}</p>
            {onWatch && watchable && watchable === code && (
              <button type="button" className="lb-soft lb-soft--big" onClick={() => onWatch(watchable, commit())}>Watch instead</button>
            )}
            {game.slug === 'football' && <CupDoor />}
            {(onLocal || onBot) && (
              <div className="lb-doors">
                {onBot && (
                  <button type="button" className="lb-door lb-door--ops" onClick={onBot}>
                    <div>Play {BOT_NAME}<small>On your own</small></div>
                    <span aria-hidden="true"><PaperHead who={PAPER.screen} mood="smug" size={54} /></span>
                  </button>
                )}
                {onLocal && (
                  <button type="button" className="lb-door lb-door--two" onClick={onLocal}>
                    <div>Pass &amp; play<small>One phone</small></div>
                    <span aria-hidden="true"><PaperHead who={PAPER.cyclops} size={38} /><PaperHead who={PAPER.die} mood="smug" size={42} /></span>
                  </button>
                )}
              </div>
            )}
          </>
        )}
      </div>
    </main>
  )
}

/** everyone with a seat, dressed as they are */
function standing(room: Room): (There & { id: string })[] {
  const looks = looksFor(room)
  const wears = wearsFor(room)
  return seatedPlayers(room).flatMap((p) => (p ? [{ id: p.id, name: p.name, look: looks[p.id] ?? 'bot', wear: wears[p.id] }] : []))
}

/* ── Invite link: "You've been challenged" ──────────────────────────────── */

export function InviteScreen({
  game,
  code,
  invite,
  onJoined,
  onWatch,
  onDismiss,
}: {
  game: GameMeta
  code: string
  invite: Invite
  onJoined: (code: string) => void
  onWatch: (code: string, name: string) => void
  onDismiss: () => void
}) {
  const { name, setName, commit } = useSavedName()
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<JoinFailure | 'name' | null>(null)
  const me = useMyself()
  const { play } = useSound()

  const onName = (n: string) => {
    setName(n)
    if (error === 'name') setError(null)
  }
  const onJoin = async (e: FormEvent) => {
    e.preventDefault()
    const n = commit()
    if (!n) {
      setError('name')
      play('error')
      return
    }
    setBusy(true)
    const res = await joinRoom(game.slug, code, n)
    setBusy(false)
    if (!res.ok) {
      setError(res.error)
      play('error')
      return
    }
    play('join')
    onJoined(code)
  }

  if (invite.state === 'checking') {
    return <Wait>Checking room {code}…</Wait>
  }

  // the match has started (or the room is full) but can be watched
  if (invite.state === 'bad' && invite.watch) {
    const watch = (e: FormEvent) => {
      e.preventDefault()
      const n = commit()
      if (!n) {
        setError('name')
        play('error')
        return
      }
      play('join')
      onWatch(code, n)
    }
    return (
      <main className="lb lb--duo screen-in">
        <FaceOff
          game={game}
          title="Watch the match?"
          line={invite.error === 'full' ? `Room ${code} is full` : `${invite.watch}’s match has started`}
          cast={(invite.there ?? []).map((p) => ({ ...p, mood: 'smug' }))}
        />
        <form className="lb-do" onSubmit={watch}>
          <NameField value={name} onChange={onName} autoFocus={!name} placeholder="Watcher" />
          <button type="submit" className="soft-go lb-go">Watch</button>
          <p className="lb-error" role="alert">{error === 'name' ? 'Add your name first.' : ''}</p>
          <p className="lb-hint">The players will see you’re watching</p>
          <button type="button" className="link-btn" onClick={onDismiss}>Start your own room</button>
        </form>
      </main>
    )
  }

  const failure = invite.state === 'bad' ? invite.error : error && error !== 'name' ? error : null
  if (failure) {
    // They were in this match — "Can't join" would read like someone shut them out.
    const theirOwn = ['youLeft', 'youDropped', 'oppLeft', 'oppDropped'].includes(failure)
    return (
      <Note title={theirOwn ? 'Match over' : 'Can’t join'} mood={theirOwn ? 'draw' : 'sorry'} actions={<button type="button" className="soft-go" onClick={onDismiss}>{theirOwn ? 'Start a new room' : 'Start your own room'}</button>}>
        <p>{FAILURE_COPY[failure]}</p>
      </Note>
    )
  }

  // ok: the challenge, from whoever sent it
  const rejoin = invite.state === 'ok' && invite.rejoin
  const from = invite.state === 'ok' ? invite : null
  // your place is only a shadow until you say you're in
  const you: Standing = { ...me, name: name.trim() || (rejoin ? 'You' : 'You?'), mood: 'hello', shadow: !rejoin && !busy }
  return (
    <main className="lb lb--duo screen-in">
      <FaceOff
        game={game}
        title={rejoin ? 'Rejoin the match?' : `${from?.hostName ?? 'Someone'} wants to play`}
        line={rejoin ? `You left room ${code}` : undefined}
        cast={[...(from?.there ?? []).map((p) => ({ ...p, mood: 'hello' as const })), you]}
      />
      <form className="lb-do" onSubmit={onJoin}>
        <NameField value={name} onChange={onName} autoFocus={!name} placeholder="Player 2" />
        <button type="submit" className="soft-go lb-go" disabled={busy}>{busy ? 'Joining…' : rejoin ? 'Rejoin' : 'I’m in'}</button>
        <p className="lb-error" role="alert">{error === 'name' ? 'Add your name first.' : ''}</p>
      </form>
    </main>
  )
}

/* ── Waiting room ───────────────────────────────────────────────────────── */

function WaitingRoom({
  game,
  code,
  onExit,
  onGuard,
  onLive,
  onRequestLeave,
  backRef,
  renderGame,
  sense,
  initialState,
  option,
  challengeFor,
}: {
  game: GameMeta
  code: string
  onExit: () => void
  onGuard: (g: LeaveGuard | null) => void
  /** the match is on screen (not the room it starts from) */
  onLive: (on: boolean) => void
  onRequestLeave: () => void
  /** set to what the top bar's back arrow should do here */
  backRef: { current: (() => void) | null }
  renderGame: Props['renderGame']
  /** how a game's end reads, so its winner charges an ultimate */
  sense?: OpsSense
  initialState?: Props['initialState']
  option?: Props['option']
  /** the rival this room was opened for from the homepage */
  challengeFor?: string | null
}) {
  const live = useRoom(game.slug, code)
  const [toast, setToast] = useState('')
  const [copied, setCopied] = useState(false)
  const [starting, setStarting] = useState(false)
  const options = optionList(option)
  const [choices, setChoices] = useState(() => options.map((o) => o.initial))
  const { play } = useSound()
  const pid = playerId()

  useEffect(() => trackPresence(game.slug, code), [game.slug, code])

  useEffect(() => {
    if (!toast) return
    const t = setTimeout(() => setToast(''), 1800)
    return () => clearTimeout(t)
  }, [toast])

  useEffect(() => {
    if (!copied) return
    const t = setTimeout(() => setCopied(false), 2000)
    return () => clearTimeout(t)
  }, [copied])

  // chime whenever someone arrives
  const count = live.status === 'ready' ? Object.keys(live.room.players ?? {}).length : 0
  const lastCount = useRef(count)
  useEffect(() => {
    if (count >= 2 && count > lastCount.current) play('join')
    lastCount.current = count
  }, [count, play])

  // Tell the lobby when leaving needs a confirmation: during a match, or when a host has a guest waiting.
  const snapshot = live.status === 'ready' ? live.room : null
  useEffect(() => {
    const mine = snapshot?.players?.[pid]
    if (!snapshot || !mine || snapshot.out?.[pid]) return onGuard(null)
    const others = Object.entries(snapshot.players).filter(([id]) => id !== pid)
    const names = Object.fromEntries(others.map(([id, p]) => [id, p.name]))
    const inWith = stillIn(snapshot).filter((p) => p.id !== pid)
    const other = (snapshot.status === 'waiting' ? others.map(([, p]) => p) : inWith).map((p) => p.name).join(' & ') || null
    const leave = () => {
      leaveRoom(game.slug, snapshot)
      markLeft(game.slug, snapshot.code)
    }
    if (snapshot.status === 'abandoned') onGuard(null) // match already over — nothing to protect
    else if (snapshot.status !== 'waiting') onGuard({ kind: 'match', other, carryOn: inWith.length >= 2, stake: snapshot.status === 'playing' && snapshot.stakeDone !== snapshot.startedAt ? snapshot.stake?.text : undefined, names, key: snapshot.code, leave })
    else if (snapshot.hostId === pid && other) onGuard({ kind: 'close', other, key: snapshot.code, leave })
    else onGuard(null)
  }, [snapshot, pid, onGuard, game.slug])
  useEffect(() => () => onGuard(null), [onGuard])

  const inPlay = !!snapshot?.players?.[pid] && snapshot.status !== 'waiting' && !(snapshot.status === 'playing' && snapshot.out?.[pid])
  useLayoutEffect(() => {
    onLive(inPlay)
    return () => onLive(false)
  }, [inPlay, onLive])

  // A match that carried on without someone: if the host is out, the first player still in takes
  // over; and if two people went at once and only one is left, it's over after all.
  const playing = snapshot?.status === 'playing' ? snapshot : null
  const left = playing ? stillIn(playing) : []
  const hostOut = !!playing?.out?.[playing.hostId]
  const nextHost = hostOut ? left[0]?.id : undefined
  useEffect(() => {
    if (nextHost === pid) takeOverHost(game.slug, code).catch(() => {})
  }, [nextHost, pid, game.slug, code])
  const lastOne = !!playing?.out && left.length < 2 && left[0]?.id === pid
  const outIds = Object.keys(playing?.out ?? {}).join(',')
  useEffect(() => {
    if (!lastOne || !playing?.out) return
    const [who, why] = Object.entries(playing.out).pop()!
    abandonRoom(game.slug, code, who, why === 'left' ? 'left' : 'disconnected').catch(() => {})
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [lastOne, outIds, game.slug, code])

  if (live.status === 'loading') {
    return <Wait>Opening room {code}…</Wait>
  }
  if (live.status === 'ready' && live.room.status === 'waiting' && !live.room.players?.[pid]) {
    return (
      <Note title="You’re out of the room" mood="pity" actions={<button type="button" className="soft-go" onClick={onExit}>Back to {game.name}</button>}>
        <p>The host freed your place. If you’re meant to be in it, open their link again.</p>
      </Note>
    )
  }
  if (live.status !== 'ready' || !live.room.players?.[pid]) {
    return (
      <Note title="Room closed" mood="lose" actions={<button type="button" className="soft-go" onClick={onExit}>Back to {game.name}</button>}>
        <p>{live.status === 'error' ? FAILURE_COPY.offline : 'The host left, so this room is gone.'}</p>
      </Note>
    )
  }

  const room = live.room
  const me = room.players[pid]
  const isHost = room.hostId === pid
  const leave = () => {
    leaveRoom(game.slug, room)
    onExit()
  }

  // the match went on without me (I left, or dropped and didn't make it back in time)
  if (room.status === 'playing' && room.out?.[pid]) {
    const dropped = room.out[pid] === 'dropped'
    return (
      <Note title={dropped ? 'You dropped out' : 'You left'} mood="pity" actions={<button type="button" className="soft-go" onClick={leave}>Back to {game.name}</button>}>
        <p>{dropped ? 'You lost connection, so the match carried on without you.' : 'The match is carrying on without you.'}</p>
      </Note>
    )
  }

  if (room.status !== 'waiting') {
    return (
      <>
        <UltEarn room={room} sense={sense} />
        <LooksProvider value={looksFor(room)}>
          <WearsProvider value={wearsFor(room)}>
            {renderGame(room, { id: pid, seat: (me.seat < 2 ? me.seat : 0) as 0 | 1, seatN: me.seat, isHost }, { request: onRequestLeave, now: leave })}
          </WearsProvider>
        </LooksProvider>
        {room.status === 'playing' && <SelfOffline game={game.slug} />}
        {game.watch && (
          <Spectators
            game={game.slug}
            code={code}
            pid={pid}
            watchers={room.watchers}
            invite={room.status === 'playing' && !room.noWatch ? { url: inviteUrl(game.slug, code), name: game.name } : undefined}
          />
        )}
      </>
    )
  }

  const seats = seatedPlayers(room)
  const seated = seats.filter(Boolean).length
  // the top bar's back arrow does what Close room / Leave room does
  backRef.current = isHost && seated > 1 ? onRequestLeave : leave
  const fewest = game.players?.[0] ?? 2
  const many = seats.length > 2
  const ready = seated >= fewest
  const agreed = stakeAgreed(room)
  const url = inviteUrl(game.slug, code)

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(url)
      setCopied(true)
    } catch {
      setToast(`Code: ${code}`)
    }
    play('tap')
  }
  const share = async () => {
    try {
      await navigator.share({ title: `${game.name} — Lash vs Seven`, text: `Let’s play ${game.name}! Tap to join my room:`, url })
    } catch {
      /* cancelled */
    }
  }
  const start = async () => {
    setStarting(true)
    play('start')
    try {
      await startMatch(game.slug, code, initialState?.(choices[0], choices, seats.flatMap((p, i) => (p ? [i] : []))) ?? {})
    } catch {
      setStarting(false)
      setToast('Couldn’t start. Try again.')
    }
  }

  return (
    <main className="lb screen-in">
      <Panel game={game} kind="room">
        <Code code={code} />
        <Seats room={room} pid={pid} fewest={fewest} expecting={challengeFor} onOut={isHost && !starting ? (id, seat) => takeOut(game.slug, code, id, seat) : undefined} />
        <div className="lb-share">
          <button type="button" className={`lb-soft${copied ? ' lb-soft--done' : ''}`} onClick={copy} aria-live="polite">{copied ? 'Link copied' : <><Copy /> Copy link</>}</button>
          {'share' in navigator && <button type="button" className="lb-soft" onClick={share}>Share</button>}
        </div>
      </Panel>

      <div className="lb-do" aria-live="polite">
        {isHost ? <RoomSettings game={game} room={room} options={options} choices={choices} onChange={setChoices} /> : <StakePanel room={room} />}
        {isHost ? (
          <button type="button" className="soft-go lb-go lb-start" disabled={!ready || !agreed || starting} onClick={start}>
            {starting ? 'Starting…' : !ready ? `Waiting for ${challengeFor ?? 'a friend'}` : !agreed ? 'Waiting for everyone to agree' : many ? `Start with ${seated} players` : 'Start match'}
          </button>
        ) : (
          <p className="lb-hint">Waiting for {seats[0]?.name ?? 'the host'} to start…</p>
        )}
        {many && isHost && ready && seated < seats.length && <p className="lb-hint">Up to {seats.length} can play. Start now or wait for more.</p>}
        {/* a host with a guest waiting gets a confirm; otherwise leaving costs nobody anything */}
        <button type="button" className="link-btn" onClick={isHost && seated > 1 ? onRequestLeave : leave}>
          {isHost ? 'Close room' : 'Leave room'}
        </button>
      </div>

      {toast && <div className="toast" role="status">{toast}</div>}
      {game.watch && <Spectators game={game.slug} code={code} pid={pid} watchers={room.watchers} />}
    </main>
  )
}

/** the room's code, on four bits of paper */
export const Code = ({ code, label = 'Room' }: { code: string; label?: string }) => (
  <div className="lb-code" role="img" aria-label={`${label} code ${code.split('').join(' ')}`}>
    {label}
    <div aria-hidden="true">{code.split('').map((ch, i) => <span key={i} style={{ animationDelay: `${i * 70}ms` }}>{ch}</span>)}</div>
  </div>
)

/** Everybody in the room as their character, side by side. An empty place is a shadow until someone hops in. */
export function Seats({ room, pid, fewest, expecting, onOut }: { room: Room; pid: string; fewest: number; /** who the room was opened for */ expecting?: string | null; /** the host can take the others out */ onOut?: (id: string, seat: AnySeat) => Promise<unknown> }) {
  const seats = seatedPlayers(room)
  const looks = looksFor(room)
  const wears = wearsFor(room)
  const all = seats.filter(Boolean).length >= fewest
  const firstFree = seats.findIndex((p) => !p)
  return (
    <ul className={`lb-seats${seats.length > 2 ? ' lb-seats--many' : ''}`} aria-label="Players">
      {seats.map((p, i) =>
        p ? (
          <li key={p.id} className={`lb-seat${p.online ? '' : ' lb-seat--away'}`}>
            <Somebody look={looks[p.id]} wear={wears[p.id]} mood={!p.online ? 'sleep' : !all ? 'wait' : i ? 'hello' : 'smug'} />
            <b>{p.name}</b>
            <small>{[!p.online && 'Away', p.id === pid && 'You', p.id === room.hostId && 'Host', room.stake && p.id !== room.hostId && room.stakeOk?.[p.id] === room.stake.text && 'In'].filter(Boolean).join(' · ')}</small>
            {onOut && p.id !== pid && <TakeOut name={p.name} away={!p.online} onOut={() => onOut(p.id, p.seat)} />}
          </li>
        ) : (
          <li key={i} className="lb-seat lb-seat--empty">
            <Somebody look={(['bot', 'cyclops', 'die', 'cyclops'] as const)[i]} mood="idle" />
            <b>{i === firstFree && expecting ? expecting : 'Waiting…'}</b>
            <small>{i >= fewest ? 'Optional' : ''}</small>
          </li>
        ),
      )}
    </ul>
  )
}

/* ── Watching someone else's match ──────────────────────────────────────── */

function WatchRoom({
  game,
  code,
  name,
  onExit,
  onNames,
  onLive,
  renderGame,
  sense,
}: {
  game: GameMeta
  code: string
  name: string
  onExit: () => void
  /** the players' names, for the top bar's reactions and voice notes */
  onNames: (names: Record<string, string> | undefined) => void
  onLive: (on: boolean) => void
  renderGame: Props['renderGame']
  sense?: OpsSense
}) {
  const live = useRoom(game.slug, code)
  const pid = playerId()

  useEffect(() => watchRoom(game.slug, code, name), [game.slug, code, name])

  const room = live.status === 'ready' ? live.room : null
  const namesKey = JSON.stringify(Object.entries(room?.players ?? {}).map(([id, p]) => [id, p.name]))
  useEffect(() => {
    onNames(room ? Object.fromEntries(JSON.parse(namesKey)) : undefined)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [namesKey, onNames])
  useEffect(() => () => onNames(undefined), [onNames])
  const inPlay = !!room && !room.noWatch && room.status !== 'waiting'
  useLayoutEffect(() => {
    onLive(inPlay)
    return () => onLive(false)
  }, [inPlay, onLive])

  if (live.status === 'loading') {
    return <Wait>Opening room {code}…</Wait>
  }
  // gone, or the host turned watching off
  if (!room || room.noWatch) {
    return (
      <Note title={room ? 'Watching is off' : 'Room closed'} mood="lose" actions={<button type="button" className="soft-go" onClick={onExit}>Back to {game.name}</button>}>
        <p>{room ? 'The host turned watching off for this room.' : live.status === 'error' ? FAILURE_COPY.offline : 'This room is gone.'}</p>
      </Note>
    )
  }

  const spectators = <Spectators game={game.slug} code={code} pid={pid} watchers={room.watchers} />

  if (room.status === 'waiting') {
    return (
      <main className="lb screen-in">
        <Panel game={game} kind="room">
          <Code code={code} />
          <Seats room={room} pid={pid} fewest={game.players?.[0] ?? 2} />
        </Panel>
        <div className="lb-do">
          <p className="lb-hint">You’re watching. Waiting for {seatedPlayers(room)[0]?.name ?? 'the host'} to start…</p>
          <button type="button" className="link-btn" onClick={onExit}>Stop watching</button>
        </div>
        {spectators}
      </main>
    )
  }

  // the match plays out here exactly as on the players' phones, from player 1's side; every move is refused
  const me: Me = { id: pid, seat: 0, seatN: 0, isHost: false }
  return (
    <>
      <UltEarn room={room} sense={sense} />
      <LocalSessionProvider value={WATCH_SESSION}>
        <LooksProvider value={looksFor(room)}>
          <WearsProvider value={wearsFor(room)}>{renderGame(room, me, { request: onExit, now: onExit })}</WearsProvider>
        </LooksProvider>
      </LocalSessionProvider>
      {spectators}
    </>
  )
}
