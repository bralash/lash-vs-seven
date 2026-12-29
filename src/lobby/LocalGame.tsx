import { useEffect, useMemo, useRef, useState, type FormEvent, type ReactNode } from 'react'
import type { GameMeta } from '../games/registry'
import { useSound } from '../lib/sound'
import { KEYS, load, save } from '../lib/storage'
import { BOT_NAME, LEVELS, type Brain, type Level, type OpsSense } from '../match/bot'
import { PokeOps } from '../components/PokeOps'
import { LocalSessionProvider, type Session } from '../match/session'
import { useWear } from '../components/faces/wardrobe'
import { LooksProvider, WearsProvider, looksFor, wearsFor } from '../match/looks'
import { FlairsProvider, useMyFlair } from '../match/flair'
import { UltEarn } from '../match/Ultimates'
import { OPS_LOOK, useCrewLook, type OpsMood, type OpsStyle } from '../components/OpsFace'
import { optionList, type MatchExit, type MatchOption, type Me } from './Lobby'
import { Panel, Picture, Somebody } from './parts'
import { GameTiles, OptionTile } from './RoomSettings'
import { PAPER } from '../components/crew/paper'
import { PaperHead } from '../components/crew/paper/kit'
import type { AnySeat, Room, Seat } from './rooms'
import { floorOf, twistOf, winsNeeded } from '../tower/floors'
import { TowerClock } from '../tower/TowerClock'
import { SCORED } from '../tower/barrage'
import { unleash } from '../match/Ultimates'
import { settleFloor } from '../tower/tower'
import { TowerSheet, type SheetState } from '../tower/TowerSheet'
import { touchProfile } from '../lib/profile'

/** A pass-and-play match: the names (two, or up to four in games for more), the host's option, and the whole game state, all on this device. */
export interface LocalMatch {
  names: string[]
  state: Record<string, unknown>
  /** when the players sat down — tells this pass & play match apart from earlier ones (rivalry record) */
  startedAt?: number
  /** playing Ops at this level (Ops is seat 1) */
  bot?: Level
  /** a floor of Ops' Tower (src/tower): Ops plays as the floor's guardian */
  tower?: TowerRun
}

export interface TowerRun {
  floor: number
  /** games won on this floor so far (floors that take more than one), by seat */
  wins: [number, number]
  /** the last match end counted, so a re-render or refresh never counts it twice */
  counted?: string
  /** the floor's result is in (or being saved) */
  done?: 'won' | 'lost'
}

// Kept for the tab's lifetime, so a refresh mid-game picks up where you were.
const storeKey = (slug: string) => `lvs_local:${slug}`
export function loadLocal(slug: string): LocalMatch | null {
  try {
    const raw = sessionStorage.getItem(storeKey(slug))
    return raw ? (JSON.parse(raw) as LocalMatch) : null
  } catch {
    return null
  }
}
export function saveLocal(slug: string, m: LocalMatch | null) {
  try {
    if (m) sessionStorage.setItem(storeKey(slug), JSON.stringify(m))
    else sessionStorage.removeItem(storeKey(slug))
  } catch {
    /* storage unavailable: the game still works, it just won't survive a refresh */
  }
}

/* ── Setup: both names on one screen ────────────────────────────────────── */

export function LocalSetup({
  game,
  option,
  initialState,
  vsBot,
  onStart,
  onBack,
}: {
  game: GameMeta
  option?: MatchOption | MatchOption[]
  initialState?: (choice?: string, all?: string[], seats?: number[]) => Record<string, unknown>
  /** setting up a game against Ops: one name, plus how hard Ops plays */
  vsBot?: boolean
  onStart: (m: LocalMatch) => void
  onBack: () => void
}) {
  const [names, setNames] = useState<string[]>(() => [load(KEYS.name) ?? '', load(KEYS.name2) ?? '', '', ''])
  const options = optionList(option)
  const [choices, setChoices] = useState(() => options.map((o) => o.initial))
  const [level, setLevel] = useState<Level>(() => (load(KEYS.botLevel) as Level | null) ?? 'medium')
  // games for more than two: how many are sharing this device (Ops plays one-on-one)
  const [fewest, most] = game.players ?? [2, 2]
  const [count, setCount] = useState(fewest)
  const seats = vsBot ? 1 : count
  const { play } = useSound()

  const start = (e: FormEvent) => {
    e.preventDefault()
    const clean = names.slice(0, vsBot ? 2 : count).map((n, i) => n.trim().slice(0, 16) || `Player ${i + 1}`)
    if (names[0].trim()) {
      save(KEYS.name, clean[0])
      touchProfile()
    }
    if (vsBot) {
      save(KEYS.botLevel, level)
      clean[1] = BOT_NAME
    } else if (names[1].trim()) save(KEYS.name2, clean[1])
    play('start')
    onStart({ names: clean, state: initialState?.(choices[0], choices, clean.map((_, i) => i)) ?? {}, startedAt: Date.now(), ...(vsBot ? { bot: level } : {}) })
  }

  return (
    <main className="lb screen-in">
      <Panel game={game} kind="say">
        <div className="lb-top__text">
          <Picture slug={game.slug} />
          <h1>{game.name}</h1>
          <p>{vsBot ? `You against ${BOT_NAME}` : 'Take turns on one device'}</p>
        </div>
        {vsBot ? (
          <span className="lb-who"><PokeOps paper={LEVEL_FACE[level]} /></span>
        ) : (
          <span className="lb-crowd">{SITTING.slice(0, count).map((look, i) => <Somebody key={look} look={look} mood={i % 2 ? 'smug' : 'hello'} />)}</span>
        )}
      </Panel>

      <form className="lb-do" onSubmit={start}>
        <div className={`lb-names${seats > 2 ? ' lb-names--many' : ''}`}>
          {Array.from({ length: seats }, (_, i) => (
            <label key={i} className="lb-field">
              <span>{vsBot ? 'Your name' : seats > 2 ? i + 1 : `Player ${i + 1}`}</span>
              <input
                value={names[i]}
                onChange={(e) => setNames((n) => n.map((x, j) => (j === i ? e.target.value : x)))}
                placeholder={vsBot ? 'Optional' : seats > 2 ? `Player ${i + 1}` : 'Name'}
                aria-label={vsBot ? 'Your name (optional)' : `Player ${i + 1}`}
                maxLength={16}
                autoComplete="off"
                // against Ops a name is optional, so the keyboard stays out of the way
                autoFocus={!vsBot && i === 0 && !names[0]}
                spellCheck={false}
              />
            </label>
          ))}
        </div>
        {(vsBot || most > fewest || options.length > 0) && (
          <div className="lb-tiles" role="group" aria-label="Match settings">
            {!vsBot && most > fewest && (
              <OptionTile label="Players" picks={Array.from({ length: most - fewest + 1 }, (_, i) => ({ value: String(fewest + i), label: `${fewest + i} players`, short: String(fewest + i) }))} value={String(count)} onPick={(c) => setCount(Number(c))}>
                <span className="lb-heads">{SITTING.slice(0, count).map((look) => <PaperHead key={look} who={PAPER[look]} size={30} />)}</span>
              </OptionTile>
            )}
            {vsBot && (
              <OptionTile label={`${BOT_NAME} plays`} picks={LEVELS} value={level} onPick={(l) => setLevel(l as Level)}>
                <PaperHead who={PAPER.screen} mood={LEVEL_FACE[level]} size={44} />
              </OptionTile>
            )}
            <GameTiles game={game} options={options} choices={choices} onChange={setChoices} />
          </div>
        )}
        <button type="submit" className="soft-go lb-go lb-start">Start game</button>
        <button type="button" className="link-btn" onClick={onBack}>
          {game.modes === 'vs Ops' || game.modes === 'local' ? 'Back' : 'Play online instead'}
        </button>
      </form>
    </main>
  )
}

/** the harder she plays, the less she smiles */
const LEVEL_FACE: Record<Level, OpsMood> = { easy: 'hello', medium: 'smug', hard: 'angry' }
/** somebody for each place on the one device */
const SITTING: OpsStyle[] = ['bot', 'cyclops', 'die', 'prime']

/* ── The match itself, driven by an in-memory session ───────────────────── */

/** the barrage twist fires at most this often (an Ultimate runs about three seconds) */
const BARRAGE_GAP_MS = 6000

export function LocalGame({
  game,
  match,
  onChange,
  exit,
  renderGame,
  brain,
  sense,
  onTowerAgain,
  onTowerExit,
}: {
  game: GameMeta
  match: LocalMatch
  onChange: (m: LocalMatch) => void
  exit: MatchExit
  renderGame: (room: Room, me: Me, exit: MatchExit) => ReactNode
  /** how Ops picks its moves, when this is a game against Ops */
  brain?: Brain
  /** how a game's end reads, so its winner charges an ultimate */
  sense?: OpsSense
  /** a Tower floor: play the floor again (or its next game), keeping these wins */
  onTowerAgain?: (wins: [number, number]) => void
  /** a Tower floor: back to the Tower */
  onTowerExit?: () => void
}) {
  const level = brain ? match.bot : undefined
  const crewLook = useCrewLook()
  const wear = useWear()
  const [state, setState] = useState(match.state)
  const [startedAt] = useState(() => match.startedAt ?? Date.now())
  const [tower, setTower] = useState(match.tower)
  const [sheet, setSheet] = useState<SheetState | null>(null)

  // keep the lobby (and the tab's storage) in step, so a refresh resumes the game
  useEffect(() => {
    onChange({ names: match.names, state, startedAt, ...(match.bot ? { bot: match.bot } : {}), ...(tower ? { tower } : {}) })
  }, [state, match.names, startedAt, match.bot, tower, onChange])

  // a Tower floor: when a match ends, count it towards the floor (once), and settle the floor when it's decided
  const settle = (run: TowerRun, key: string) => {
    const won = run.done === 'won'
    setSheet({ kind: 'saving', won })
    settleFloor(run.floor, won, key).then((out) => setSheet(out ? { kind: 'done', out } : { kind: 'error', won }))
  }
  useEffect(() => {
    if (!tower || !sense) return
    const key = `${startedAt}:${(state as { match?: number }).match ?? 0}`
    if (tower.counted === key) {
      // decided before a refresh, maybe unsaved: saving again is safe (the climb remembers the key)
      if (tower.done && !sheet) settle(tower, key)
      return
    }
    const end = sense.ended(state)
    if (!end?.final || tower.done) return
    const need = winsNeeded(floorOf(tower.floor))
    if (end.winner === -1) {
      setTower({ ...tower, counted: key })
      setSheet({ kind: 'draw' })
      return
    }
    const wins: [number, number] = [...tower.wins]
    wins[end.winner]++
    if (wins[0] < need && wins[1] < need) {
      setTower({ ...tower, wins, counted: key })
      setSheet({ kind: 'next', wins })
      return
    }
    const run: TowerRun = { ...tower, wins, counted: key, done: wins[0] >= need ? 'won' : 'lost' }
    setTower(run)
    settle(run, key)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [state, tower, sense, startedAt])

  const session = useMemo<Session>(
    () => ({
      // against Ops the screens word it like an online match: "Your turn", "Ops wins"
      local: !level,
      bot: !!level,
      level,
      move: (mutate) => {
        setState((prev) => {
          const next = mutate(prev.live as never)
          return next === undefined ? prev : { ...prev, live: next }
        })
        return Promise.resolve(true)
      },
      // one device: "play again" is both players at once, and the screen's host logic deals it
      ready: () => setState((prev) => ({ ...prev, ready: Object.fromEntries(match.names.map((_, i) => [`p${i}`, true])) })),
      start: (next) => setState(next),
    }),
    [level, match.names],
  )

  // Ops thinks for a moment, then moves. Any change to the state (including its own move) re-checks.
  const sessionRef = useRef(session)
  sessionRef.current = session
  useEffect(() => {
    if (!brain || !level) return
    const move = brain(state, level)
    if (!move) return
    const t = setTimeout(() => sessionRef.current.move(move as (live: unknown) => unknown), (move.wait ?? 0) + 550 + Math.random() * 650)
    return () => clearTimeout(t)
  }, [state, brain, level])

  // the barrage twist: the guardian fires its Ultimate when it scores (a box, a ship, a piece), at most every few seconds; looks only
  const floor = tower ? floorOf(tower.floor) : undefined
  const barrage = !!twistOf(floor, 'barrage')
  const prevState = useRef(state)
  const firedAt = useRef(0)
  useEffect(() => {
    const prev = prevState.current
    prevState.current = state
    const scored = SCORED[game.slug]
    if (!barrage || !scored || prev === state || !scored(prev, state)) return
    if (Date.now() - firedAt.current < BARRAGE_GAP_MS) return
    firedAt.current = Date.now()
    setTimeout(() => unleash('p1', false), 350)
  }, [state, barrage, game.slug])
  const clockSecs = twistOf(floor, 'clock')?.secs

  const room: Room = {
    game: game.slug,
    code: 'LOCAL',
    status: 'playing',
    hostId: 'p0',
    createdAt: startedAt,
    ...(match.names.length > 2 ? { seatCount: match.names.length } : {}),
    players: Object.fromEntries(match.names.map((name, i) => [`p${i}`, { name, seat: i as AnySeat, online: true, joinedAt: 0 }])),
    state,
  }
  // the device belongs to whoever's turn it is — or, against Ops, always to you
  const turn = ((state.live as { turn?: AnySeat } | undefined)?.turn ?? 0) as AnySeat
  const seat: AnySeat = level ? 0 : turn
  const me: Me = { id: `p${seat}`, seat: (seat < 2 ? seat : 0) as Seat, seatN: seat, isHost: true }

  // against Ops: you wear your character (if you picked one) and she wears her own face; in pass & play every face is drawn for the match
  // on a Tower floor she plays as its guardian (and you don't get the same face)
  const guardian = tower ? floorOf(tower.floor)?.guardian : undefined
  const looks = looksFor(room, level ? { p1: guardian ?? OPS_LOOK, ...(crewLook && crewLook !== guardian ? { p0: crewLook } : {}) } : {})
  // against Ops you bring what your character has on too
  const wears = wearsFor(room, level && crewLook ? { p0: wear } : {})
  // and your flair (pass & play is one shared phone: no flair)
  const myFlair = useMyFlair()
  const flairs: Record<string, string> = level ? { p0: myFlair.join(',') } : {}

  return (
    <LocalSessionProvider value={session}>
      <UltEarn room={room} sense={sense} />
      <LooksProvider value={looks}>
        <WearsProvider value={wears}>
          <FlairsProvider value={flairs}>{renderGame(room, me, exit)}</FlairsProvider>
        </WearsProvider>
      </LooksProvider>
      {tower && clockSecs && !sheet && <TowerClock game={game.slug} state={state} secs={clockSecs} onOut={(m) => session.move(m as (live: unknown) => unknown)} />}
      {tower && sheet && (
        <TowerSheet
          floor={tower.floor}
          sheet={sheet}
          onAgain={() => onTowerAgain?.(sheet.kind === 'next' || sheet.kind === 'draw' ? tower.wins : [0, 0])}
          onTower={() => onTowerExit?.()}
          onRetry={() => settle(tower, tower.counted ?? '')}
        />
      )}
    </LocalSessionProvider>
  )
}
