import { useEffect, useRef, useState } from 'react'
import { useSound } from '../../lib/sound'
import { useBeforeUnload } from '../../lib/useBeforeUnload'
import type { MatchExit, Me } from '../../lobby/Lobby'
import { playersBySeat, type Room, type Seat } from '../../lobby/rooms'
import { AwayNote } from '../../match/AwayNote'
import { shareLink, shareMessage } from '../../match/share'
import { ResultActions } from '../../match/ResultActions'
import { VsBlock } from '../../components/VsBlock'
import { BOT_SEAT } from '../../match/bot'
import { useRivalry } from '../../match/useRivalry'
import { shipsMoments } from '../../match/moments'
import { battleshipFeats } from './feats'
import type { CardInput } from '../../match/shareCard'
import { EndScene } from '../../match/EndScene'
import { MatchEnded } from '../../match/MatchEnded'
import { ScoreCard } from '../../match/ScoreCard'
import { useSession, useVsOps } from '../../match/session'
import type { Seated } from '../../match/types'
import { useHold } from '../../match/useHold'
import { useScrollLock } from '../../lib/useScrollLock'
import { useOpponentAway } from '../../match/useOpponentAway'
import { FleetStatus, cellName, loadSecret, saveSecret, useFleetPlacer, type Secret } from './Board'
import { Sea } from './Sea'
import type { Impact, Look, SeaState, Side } from './board3d/scene'
import {
  CELLS,
  FLEET,
  answer,
  cellsOf,
  commitOf,
  concede,
  decode,
  encode,
  fire,
  freshLive,
  lock,
  matchOver,
  matchWinner,
  newSalt,
  norm,
  nextGame,
  randomLayout,
  reveal,
  shipName,
  verify,
  type Layout,
  type Live,
  type Waters,
} from './engine'
import '../../styles/battleship.css'

const GAME = 'battleship'
/** The final reveal stays up this long before the results. */
const RESULT_MS = 3600
/** how long a shot that has come down is watched before the match moves on: a sinking is a scene of its own */
const WATCH_MS: Record<Impact, number> = { miss: 800, hit: 950, sunk: 3500 }
/** pass & play: a little longer, so the shooter has seen it before the phone changes hands */
const HANDOVER_MS = 400
/** a shot's "Hit at B4" line stays this long */
const FLASH_MS = 1800
/** a shot that never reports landing (the page was asleep) stops being waited for */
const LOST_MS = 7000

export interface BattleshipState {
  best: 1 | 3
  match: number
  live: Live
  ready?: Record<string, boolean>
}

export function initialBattleshipState(best: 1 | 3 = 1, match = 1): BattleshipState {
  // who fires first alternates between matches
  return { best, match, live: freshLive(best, (match % 2 === 1 ? 0 : 1) as Seat) }
}

const other = (s: Seat) => (1 - s) as Seat
const fired = (l: Live) => (l.waters[0].shots ?? []).length + (l.waters[1].shots ?? []).length

/**
 * The match as it looks from here. A shot takes a moment to fly, land and be watched, so what's on screen runs
 * a little behind the real thing: `seen` is what the sea is told, `known` what the players have seen happen
 * (a hit isn't given away while the shell's still in the air). `playing`: a shot is being watched.
 */
function useWatched(live: Live, extra: number, landed: (l: Live, how: Impact, cell: number, target: Seat) => void) {
  const [seen, setSeen] = useState(live)
  const [known, setKnown] = useState(live)
  const [playing, setPlaying] = useState(false)
  const now = JSON.stringify(live)
  const was = JSON.stringify(seen)
  useEffect(() => {
    if (playing || now === was) return
    const next = JSON.parse(now) as Live
    setSeen(next)
    if (next.game === seen.game && fired(next) === fired(seen) + 1) setPlaying(true)
    else setKnown(next)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [now, was, playing])
  const wait = useRef<ReturnType<typeof setTimeout>>(undefined)
  const over = () => {
    setKnown(seen)
    setPlaying(false)
  }
  const late = useRef(over)
  late.current = over
  useEffect(() => {
    if (!playing) return
    const t = setTimeout(() => late.current(), LOST_MS)
    return () => {
      clearTimeout(t)
      clearTimeout(wait.current)
    }
  }, [playing])
  const onLand = (how: Impact, cell: number, target: Seat) => {
    setKnown(seen)
    landed(seen, how, cell, target)
    clearTimeout(wait.current)
    wait.current = setTimeout(() => late.current(), WATCH_MS[how] + extra)
  }
  return { seen, known, playing, onLand }
}

const afloat = (w: Waters) => FLEET.length - (w.sunk ?? []).length

export function BattleshipMatch({ room, me, exit }: { room: Room; me: Me; exit: MatchExit }) {
  const st = room.state as unknown as BattleshipState
  const live = norm(st.live)
  const { play: sound } = useSound()
  const session = useSession(GAME, room.code)
  const local = session.local
  const seats = playersBySeat(room)
  const opp = seats[me.seat === 0 ? 1 : 0]
  const name = (s: Seat) => seats[s]?.name ?? `Player ${s + 1}`
  // a watcher has no side and holds no fleet: they see only the public sea (shots, answers, reveals)
  const watching = !!session.watching
  const mine = (s: Seat) => !local && !watching && s === me.seat
  // against Ops her fleet is kept and answered on this device too (her brain never reads yours)
  const vsOps = useVsOps()
  const holds = (s: Seat) => !watching && (local || s === me.seat || (vsOps && s === BOT_SEAT))

  // each fleet lives only on its owner's device (both, in pass & play)
  const secretId = (s: Seat) => `${room.code}:${room.createdAt}:${st.match}:${live.game}:${s}`
  const [mem, setMem] = useState<Record<string, Secret>>({})
  const secretOf = (s: Seat): Secret | null => (holds(s) ? (mem[secretId(s)] ?? loadSecret(secretId(s))) : null)
  const layoutOf = (s: Seat): Layout | null => {
    const sec = secretOf(s)
    return sec ? decode(sec.layout) : null
  }

  const wide = useWide()
  const over = matchOver(live)
  const abandoned = room.status === 'abandoned'
  const inMatch = !abandoned && !over
  useBeforeUnload(inMatch)
  const awaySecs = useOpponentAway(GAME, room.code, opp, inMatch)

  /* ── placing ── */
  const lockFleet = async (seat: Seat, layout: Layout) => {
    if (watching) return
    const salt = newSalt()
    const enc = encode(layout)
    const commit = await commitOf(enc, salt)
    saveSecret(secretId(seat), { layout: enc, salt })
    setMem((m) => ({ ...m, [secretId(seat)]: { layout: enc, salt } }))
    if (!(vsOps && seat === BOT_SEAT)) sound('start')
    session.move<Live>((cur) => lock(cur, seat, commit)).catch(() => {})
  }

  // Ops places her fleet at random as soon as a game starts
  const opsPlaced = useRef('')
  useEffect(() => {
    const id = secretId(BOT_SEAT)
    if (watching || !vsOps || live.phase !== 'placing' || live.waters[BOT_SEAT].commit || opsPlaced.current === id) return
    opsPlaced.current = id
    lockFleet(BOT_SEAT, randomLayout())
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [vsOps, live.phase, live.game, st.match, live.waters[BOT_SEAT].commit])

  /* ── what's on screen ── */
  const [flash, setFlash] = useState<{ text: string; kind: Impact } | null>(null)
  // each shot that lands: a line under the scores, and a flourish for a sinking (the sea makes its own noises)
  const { seen: shown, known, playing, onLand } = useWatched(live, local ? HANDOVER_MS : 0, (l, how, cell, t) => {
    const shooter = other(t)
    const youShot = local || shooter === me.seat
    const ship = how === 'sunk' ? shipName((l.waters[t].sunk ?? []).find((x) => x.cells.includes(cell))?.id ?? '') : ''
    const where = cellName(cell)
    let text: string
    if (watching) text = how === 'sunk' ? `${name(shooter)} sank ${name(t)}’s ${ship}!` : `${name(shooter)} ${how === 'hit' ? 'hit' : 'missed'} at ${where}`
    else if (how === 'sunk') text = local ? `${name(shooter)} sank ${name(t)}’s ${ship}!` : youShot ? `You sank their ${ship}!` : `${name(shooter)} sank your ${ship}`
    else if (how === 'hit') text = `${local || youShot ? 'Hit' : `${name(shooter)} hit you`} at ${where}`
    else text = `${local || youShot ? 'Miss' : `${name(shooter)} missed`} at ${where}`
    if (how === 'sunk') sound(watching ? 'find' : youShot ? 'findBig' : 'end')
    setFlash({ text, kind: how })
  })
  useEffect(() => {
    if (!flash) return
    const t = setTimeout(() => setFlash(null), flash.kind === 'sunk' ? WATCH_MS.sunk : FLASH_MS)
    return () => clearTimeout(t)
  }, [flash])
  const showResults = useHold(matchOver(known) && !playing, RESULT_MS)
  // until the results: the sea mustn't shift while its last ship goes down
  useScrollLock(over ? !showResults : !abandoned)

  /* ── firing ── */
  const fireAt = (cell: number) => {
    if (watching) return
    const shooter = live.turn
    const target = other(shooter)
    if (local) {
      const lay = layoutOf(target)
      const sec = secretOf(target)
      if (!lay || !sec) return
      session.move<Live>((cur) => {
        const f = fire(cur, shooter, cell)
        return f && answer(f, target, lay, sec.salt)
      })
    } else {
      session.move<Live>((cur) => fire(cur, me.seat, cell)).catch(() => {})
    }
  }

  // online: my device answers each shot at my fleet as it arrives
  const myPending = live.waters[me.seat].pending
  const mySecret = local || watching ? null : secretOf(me.seat)
  useEffect(() => {
    if (local || watching || myPending === undefined || !mySecret) return
    const lay = decode(mySecret.layout)
    if (!lay) return
    session.move<Live>((cur) => answer(cur, me.seat, lay, mySecret.salt)).catch(() => {})
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [myPending, mySecret?.layout, local, watching, me.seat, session])

  // against Ops: this device answers your shots at her fleet
  const opsPending = live.waters[BOT_SEAT].pending
  useEffect(() => {
    if (watching || !vsOps || opsPending === undefined) return
    const sec = secretOf(BOT_SEAT)
    const lay = sec && decode(sec.layout)
    if (sec && lay) session.move<Live>((cur) => answer(cur, BOT_SEAT, lay, sec.salt)).catch(() => {})
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [opsPending, vsOps, session])

  // when a game ends, each fleet still hidden is shown (the loser's already is)
  const ended = live.phase === 'done'
  useEffect(() => {
    if (!ended || watching) return
    for (const s of [0, 1] as Seat[]) {
      if (live.waters[s].layout || !holds(s)) continue
      const sec = secretOf(s)
      const lay = sec && decode(sec.layout)
      if (sec && lay) session.move<Live>((cur) => reveal(cur, s, lay, sec.salt)).catch(() => {})
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ended, live.waters[0].layout, live.waters[1].layout, local, vsOps, me.seat, session])

  // phones show one sea at a time: the one being shot at, and once it's over the winner's, with what's left afloat.
  // The tabs peek at the other one until the turn moves on.
  const autoSea: Seat = shown.phase === 'done' ? (shown.winner ?? 0) : other(shown.turn)
  const [sea, setSea] = useState<Seat>(autoSea)
  const [peek, setPeek] = useState(false)
  useEffect(() => {
    if (playing) return
    setSea(autoSea)
    setPeek(false)
  }, [autoSea, playing])

  // the shooter waits on the other phone's answer; say so if it's slow
  const oppPending = live.waters[other(me.seat)].pending
  const [slow, setSlow] = useState(false)
  useEffect(() => {
    setSlow(false)
    if (local || watching || oppPending === undefined) return
    const t = setTimeout(() => setSlow(true), 2500)
    return () => clearTimeout(t)
  }, [oppPending, local, watching])

  // at the end of a game: does each revealed fleet match what was locked in, and every answer?
  const [honest, setHonest] = useState<[boolean | null, boolean | null]>([null, null])
  const layouts = `${live.waters[0].layout ?? ''}|${live.waters[1].layout ?? ''}`
  useEffect(() => {
    setHonest([null, null])
    if (!ended) return
    let alive = true
    Promise.all([verify(live.waters[0]), verify(live.waters[1])]).then(([a, b]) => alive && setHonest([a, b]))
    return () => {
      alive = false
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ended, layouts])

  // pass & play: the phone changes hands before each fleet is placed and before each shot
  const [handed, setHanded] = useState<string | null>(null)
  const placer: Seat = live.waters[live.starter].commit ? other(live.starter) : live.starter
  const coverKey = live.phase === 'placing' ? `place:${live.game}:${placer}` : live.phase === 'firing' ? `fire:${live.game}:${fired(live)}` : null
  const placingSeat: Seat = local ? placer : me.seat
  const placed = !!live.waters[placingSeat].commit
  // pass & play: nothing of a fleet is drawn until its owner has said they're holding the phone
  const placing = live.phase === 'placing' && !watching && !placed && (!local || handed === coverKey)
  const place = useFleetPlacer(secretId(placingSeat))
  const [locking, setLocking] = useState('')
  const cover = local && inMatch && coverKey !== null && handed !== coverKey && !playing && shown.phase === live.phase && fired(shown) === fired(live)

  const scoreboard = (
    <>
      <ScoreCard p={seats[0]} you={mine(0)} value={live.wins[0]} meta={live.best === 3 ? 'games won' : 'won'} />
      <span className="mt-ended__vs" aria-hidden="true">vs</span>
      <ScoreCard p={seats[1]} you={mine(1)} value={live.wins[1]} meta={live.best === 3 ? 'games won' : 'won'} />
    </>
  )

  if (abandoned && !over) return <MatchEnded room={room} me={me} seats={seats} exit={exit} scoreboard={scoreboard} />
  if (showResults) return <Results room={room} me={me} st={st} seats={seats} exit={exit} />

  const away = awaySecs !== null && opp && <AwayNote game={GAME} code={room.code} who={opp} secs={awaySecs} />

  /* ── the screen ── */
  // online you're on the left; on a shared device (or watching) player 1 is
  const left: Seat = local || watching ? 0 : me.seat
  const sideOf = (s: Seat) => (s === left ? 0 : 1) as Side
  const seatOf = (k: Side) => (k === 0 ? left : other(left))
  const done = shown.phase === 'done'
  const finished = known.phase === 'done' && !playing
  /** pass & play: whose eyes the screen is for. The shooter's, until their shot has been watched */
  const view: Seat = local ? (playing && !done ? other(shown.turn) : shown.turn) : me.seat
  const lost = !local && !watching && live.phase !== 'done' && !!live.waters[me.seat].commit && !secretOf(me.seat)
  const caughtUp = !playing && JSON.stringify(shown) === JSON.stringify(live)
  const target = other(shown.turn)
  const canFire = caughtUp && live.phase === 'firing' && !watching && !cover && !lost && (local ? !!layoutOf(target) : live.turn === me.seat) && live.waters[target].pending === undefined

  /** the ships this screen may show: your own, a fleet being placed, or everyone's once the battle's over */
  const shipsOf = (s: Seat): Layout | undefined => {
    if (cover) return undefined
    if (placing) return s === placingSeat ? place.layout : undefined
    const own = local ? shown.phase === 'firing' && s === view && (handed === coverKey || !caughtUp) : !watching && s === me.seat
    if (own) {
      const lay = layoutOf(s)
      if (lay) return lay
    }
    return done && shown.waters[s].layout ? (decode(shown.waters[s].layout!) ?? undefined) : undefined
  }
  const seaState = (s: Seat): SeaState => {
    const w = shown.waters[s]
    const held = placing && !cover && s === placingSeat ? place : null
    return {
      key: `${room.createdAt}:${st.match}:${shown.game}:${s}`,
      ships: shipsOf(s),
      sunk: w.sunk ?? [],
      shots: w.shots ?? [],
      hits: w.hits ?? [],
      pending: w.pending,
      held: held?.sel ? { id: held.sel.id, cells: cellsOf(held.sel)! } : undefined,
      bad: held?.bad.length ? held.bad : undefined,
    }
  }
  const inPlacing = live.phase === 'placing'
  const looked: Seat = inPlacing ? (watching ? 0 : placingSeat) : peek ? other(sea) : sea
  const look: Look = wide && !(inPlacing && !watching) ? 'both' : sideOf(looked)
  const seaName = (s: Seat) => (local || watching ? `${name(s)}’s sea` : s === me.seat ? 'Your fleet' : 'Their waters')

  const status = cover
    ? null
    : inPlacing
      ? watching
        ? 'Players are placing their ships…'
        : placed
          ? `${name(other(placingSeat))} is placing their ships…`
          : local
            ? `${name(placingSeat)}, place your fleet`
            : 'Place your fleet'
      : finished
        ? known.forfeit
          ? `${name(known.winner!)} takes game ${known.game + 1}`
          : `${!local && !watching && known.winner === me.seat ? 'You' : name(known.winner!)} sank the whole fleet!`
        : flash
          ? flash.text
          : playing || (!watching && shown.turn === me.seat && !local && shown.waters[target].pending !== undefined)
            ? slow
              ? `Waiting for ${name(target)}’s phone…`
              : 'Firing…'
            : local || watching
              ? `${name(shown.turn)}’s shot`
              : shown.turn === me.seat
                ? 'Your shot · tap a square'
                : `${name(shown.turn)} is aiming…`

  const strip = (s: Seat) => {
    const turn = inMatch && known.phase === 'firing' && shown.turn === s && !playing
    const ships = `${afloat(known.waters[s])} ship${afloat(known.waters[s]) === 1 ? '' : 's'} left`
    return (
      <div className={`ch-strip${turn ? ' ch-strip--turn' : ''}`}>
        <ScoreCard p={seats[s]} you={mine(s)} active={local && turn} turn={turn} value={live.best === 3 ? known.wins[s] : afloat(known.waters[s])} meta={live.best === 3 ? ships : 'ships left'} />
      </div>
    )
  }
  const cheat = finished && honest.some((h) => h === false)
  const shownSeas = look === 'both' ? ([0, 1] as Side[]) : [look]

  return (
    <main className={`chm chm--room chm--day bs-seaside duo bs3${wide ? ' bs3--wide' : ''}`}>
      <div className="duo-cards">
        {strip(left)}
        {live.best === 3 && <span className="duo-game">Game {shown.game + 1}/3</span>}
        {strip(other(left))}
      </div>

      <p className={`ch-status duo-say${canFire || placing ? ' ch-status--you' : ''}${flash && !finished ? ` duo-say--${flash.kind}` : ''}`} role="status">
        {status && <span key={status}>{status}</span>}
      </p>

      {!wide && !inPlacing && (
        <div className="bs-tabs bs3-tabs" role="tablist" aria-label="Which sea">
          {([0, 1] as Side[]).map((k) => {
            const s = seatOf(k)
            const on = looked === s
            return (
              <button
                key={k}
                type="button"
                role="tab"
                aria-selected={on}
                className={`bs-tab${on ? ' bs-tab--on' : ''}${canFire && s === target && !on ? ' bs-tab--call' : ''}`}
                disabled={playing}
                onClick={() => {
                  if (on) return
                  sound('tap')
                  setPeek(s !== sea)
                }}
              >
                {seaName(s)}
              </button>
            )
          })}
        </div>
      )}

      <div className="ch-stage">
        <Sea
          seas={[seaState(seatOf(0)), seaState(seatOf(1))]}
          look={look}
          armed={placing && !cover ? sideOf(placingSeat) : canFire ? sideOf(target) : undefined}
          onTap={placing ? place.tap : fireAt}
          onLand={(how, cell, side) => onLand(how, cell, seatOf(side))}
          labels={[seaName(seatOf(0)), seaName(seatOf(1))]}
        />
        {cover && (
          <div className="bs3-note">
            <VsBlock mood="wait" eyes size={64} />
            <h1>{name(inPlacing ? placer : live.turn)}’s {inPlacing ? 'fleet' : 'shot'}</h1>
            <p>
              Pass the phone. {inPlacing ? `${name(other(placer))}, look away while ${name(placer)} places their ships.` : `${name(other(live.turn))}, no peeking at ${name(live.turn)}’s fleet.`}
            </p>
            <button type="button" className="btn btn--primary btn--lg" onClick={() => (sound('tap'), setFlash(null), setHanded(coverKey))}>
              I’m {name(inPlacing ? placer : live.turn)} <span className="keycap">↵</span>
            </button>
          </div>
        )}
        {lost && (
          <div className="bs3-note">
            <LostFleet onConcede={() => session.move<Live>((cur) => concede(cur, me.seat)).catch(() => {})} oppName={name(other(me.seat))} />
          </div>
        )}
      </div>

      {inPlacing ? (
        <div className="bs3-foot">
          {placing && !cover && (
            <>
              <p className="ow-hint"><span>{place.sel ? 'Tap a square to move it · tap it again to turn it' : 'Tap a ship to pick it up'}</span></p>
              <div className="bs3-acts">
                <button type="button" className="btn" onClick={place.shuffle}>Shuffle</button>
                <button
                  type="button"
                  className="btn btn--primary"
                  disabled={locking === secretId(placingSeat)}
                  onClick={() => {
                    setLocking(secretId(placingSeat))
                    place.drop()
                    lockFleet(placingSeat, place.layout)
                  }}
                >
                  Ready <span className="keycap">↵</span>
                </button>
              </div>
            </>
          )}
          {(watching || (placed && !local && !lost)) && <p className="ow-hint"><span>The first shot is {!watching && live.starter === me.seat ? 'yours' : `${name(live.starter)}’s`}</span></p>}
        </div>
      ) : (
        <div className="bs3-foot">
          {!(finished && !over) && (
            <div className="bs3-fleets">
              {shownSeas.map((k) => (
                <div key={k} className="bs3-fleet">
                  {wide && <b>{seaName(seatOf(k))}</b>}
                  <FleetStatus sunk={known.waters[seatOf(k)].sunk ?? []} label={`${name(seatOf(k))}’s ships`} />
                </div>
              ))}
            </div>
          )}
          {cheat && (
            <p className="bs-warn">
              {([0, 1] as Seat[]).filter((s) => honest[s] === false).map((s) => `${name(s)}’s fleet doesn’t match the answers given or the one locked in.`).join(' ')}
            </p>
          )}
          {finished && !cheat && honest.every((h) => h !== null) && (live.waters[0].layout || live.waters[1].layout) && <p className="ow-hint"><span>✓ Fleets match what was locked in</span></p>}
          {finished && !over && !watching && (
            <button type="button" className="btn btn--primary" onClick={() => session.move<Live>((cur) => nextGame(cur)).catch(() => {})}>
              Next game <span className="keycap">↵</span>
            </button>
          )}
        </div>
      )}
      {away}
    </main>
  )
}

function LostFleet({ onConcede, oppName }: { onConcede: () => void; oppName: string }) {
  return (
    <div className="bs-reveal">
      <p className="bs-warn">Your fleet isn’t on this device any more (the match was opened somewhere else), so you can’t answer shots.</p>
      <button type="button" className="btn" onClick={onConcede}>
        Give {oppName} this game
      </button>
    </div>
  )
}

/* ── Results ─────────────────────────────────────────────────────────── */

function Results({ room, me, st, seats, exit }: { room: Room; me: Me; st: BattleshipState; seats: [Seated | null, Seated | null]; exit: MatchExit }) {
  const { play: sound } = useSound()
  const session = useSession(GAME, room.code)
  const live = norm(st.live)
  const winner = matchWinner(live)
  // on one device (or watching) the winner is whoever won — there's no "you" to compare against
  const noYou = session.local || !!session.watching
  const iWon = noYou ? winner !== -1 : winner === me.seat
  const opp = seats[me.seat === 0 ? 1 : 0]
  const played = live.played ?? []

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
    session.start({ ...initialBattleshipState(st.best, st.match + 1) })
  }, [session, me.isHost, imReady, oppReady, st.best, st.match])

  const names: [string, string] = [seats[0]?.name ?? 'Player 1', seats[1]?.name ?? 'Player 2']
  const rivalry = useRivalry(GAME, room, me, seats, winner, st.match, battleshipFeats(live), shipsMoments(live))

  // totals across the match, by seat
  const sum = (k: 'shots' | 'hits') => [0, 1].map((s) => played.reduce((n, g) => n + g[k][s], 0))
  const shots = sum('shots')
  const hits = sum('hits')
  const run = [0, 1].map((s) => Math.max(0, ...played.map((g) => g.run[s])))
  const rate = (s: number) => (shots[s] ? Math.round((hits[s] / shots[s]) * 100) : 0)
  const w = live.wins

  // the share card shows the last game: the loser's waters as the winner left them
  const lastWin = played[played.length - 1]?.winner ?? (winner === -1 ? 0 : winner)
  const shotAt = live.waters[other(lastWin)]
  const shipCells = new Set((shotAt.layout ? decode(shotAt.layout) : null)?.flatMap((p) => cellsOf(p)!) ?? (shotAt.sunk ?? []).flatMap((s) => s.cells))
  const hitSet = new Set(shotAt.hits ?? [])
  const missSet = new Set(shotAt.shots ?? [])
  const board = Array.from({ length: CELLS }, (_, i) => (hitSet.has(i) ? 'x' : missSet.has(i) ? 'o' : shipCells.has(i) ? 's' : '.')).join('')

  // ships each player sank in the last game (a single game's score)
  const sank = [0, 1].map((s) => (live.waters[other(s as Seat)].sunk ?? []).length)
  const scoreLine = live.best === 3 ? `${w[0]} — ${w[1]}` : `${sank[0]} — ${sank[1]}`
  const card: CardInput = {
    game: 'Battleship',
    winner,
    scoreLine,
    headline: live.best === 1 ? `IN ${shots[winner === -1 ? 0 : winner]} SHOTS` : undefined,
    link: shareLink(GAME),
    rivalry: rivalry?.card,
    players: [0, 1].map((k) => ({
      name: names[k],
      seat: k as 0 | 1,
      score: String(live.best === 3 ? w[k] : sank[k]),
      meta: live.best === 3 ? 'games won' : 'ships sunk',
    })) as CardInput['players'],
    detail: {
      kind: 'battleship',
      board,
      seat: lastWin,
      stats: [
        ['Shots', `${shots[0]} · ${shots[1]}`],
        ['Hit rate', `${rate(0)}% · ${rate(1)}%`],
        ['Best run', `${run[0]} · ${run[1]}`],
      ],
    },
  }

  return (
    <EndScene
      game={GAME}
      winner={winner}
      party={iWon}
      note={<>Match {st.match} · Battleship{live.best === 3 ? ' · best of 3' : ''}</>}
      title={winner === -1 ? 'Draw' : iWon && !noYou ? 'You win' : `${names[winner]} wins`}
      cast={([0, 1] as const).map((k) => <ScoreCard key={k} p={seats[k]} you={!noYou && me.seat === k} value={live.best === 3 ? w[k] : `${rate(k)}%`} meta={live.best === 3 ? 'games' : 'hit rate'} />)}
      rivalry={rivalry}
      actions={
        <ResultActions
          card={card}
          message={shareMessage('Battleship', GAME, names, winner, scoreLine)}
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
      <table className="bs-stats">
        <thead>
          <tr>
            <th scope="col"><span className="visually-hidden">Stat</span></th>
            <th scope="col">{names[0]}</th>
            <th scope="col">{names[1]}</th>
          </tr>
        </thead>
        <tbody>
          {live.best === 3 && (
            <tr>
              <th scope="row">Games</th>
              <td>{w[0]}</td>
              <td>{w[1]}</td>
            </tr>
          )}
          <tr>
            <th scope="row">Shots</th>
            <td>{shots[0]}</td>
            <td>{shots[1]}</td>
          </tr>
          <tr>
            <th scope="row">Hit rate</th>
            <td>{rate(0)}%</td>
            <td>{rate(1)}%</td>
          </tr>
          <tr>
            <th scope="row">Best run</th>
            <td>{run[0]}</td>
            <td>{run[1]}</td>
          </tr>
        </tbody>
      </table>
      {played.some((g) => g.forfeit) && <p className="hint">A game was conceded when a fleet was lost from its device.</p>}
    </EndScene>
  )
}

/** Wide enough for both seas side by side (matches the stylesheet's breakpoint). */
function useWide() {
  const query = '(width >= 900px)'
  const [wide, setWide] = useState(() => typeof matchMedia !== 'undefined' && matchMedia(query).matches)
  useEffect(() => {
    const m = matchMedia(query)
    const on = () => setWide(m.matches)
    m.addEventListener('change', on)
    return () => m.removeEventListener('change', on)
  }, [])
  return wide
}
