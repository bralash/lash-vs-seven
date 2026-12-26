import { ref, set } from 'firebase/database'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { db } from '../../lib/firebase'
import { useServerNow } from '../../lib/serverTime'
import { useSound } from '../../lib/sound'
import { useBeforeUnload } from '../../lib/useBeforeUnload'
import { useScrollLock } from '../../lib/useScrollLock'
import type { MatchExit, Me } from '../../lobby/Lobby'
import { playersBySeat, roomPath, type Room, type Seat } from '../../lobby/rooms'
import { Countdown } from '../../match/Countdown'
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
import { useRivalry } from '../../match/useRivalry'
import { SudokuBoard, type Owner } from './Board'
import { BOXES, COUNTDOWN_MS, DIFFICULTY_LABEL, RESULT_MS, TO_WIN, TURN_MS, boxOf, clock, generate, waitFor, type Difficulty } from './engine'
import { sudokuFeats } from './feats'
import { FirstTo, Table } from './Table'
import { useSaved } from './useSaved'

const GAME = 'sudoku'
/** "Go!" stays up this long after the countdown */
const GO_MS = 600
const NO_NOTES: number[] = new Array(81).fill(0)

/** Pass & play: one board, a number each. Strings, a character a square or a box: '0' / '1' for a seat, '.' for nobody. */
interface LocalLive {
  turn: Seat
  grid: string
  by: string
  owner: string
  /** wrong numbers, by seat */
  slips: [number, number]
  /** when this go began (device clock); the first has no clock until a number goes down */
  from?: number
  /** counts the goes that ran out, and whose the last one was */
  late?: { n: number; seat: Seat }
}

/** A finished box (or the match): who, how far in, and whether they'd made no mistakes by then. */
interface Claim {
  by: string
  ms: number
  clean?: boolean
}

export interface SudokuState {
  difficulty: Difficulty
  match: number
  puzzle: string
  solution: string
  /** online: how many squares each player has right, a digit a box, for the marks under the other's boxes */
  progress?: Record<string, string>
  /** online: box0–box8 go to whoever finishes them first (create-only in the rules, so exactly one
      player gets each). `win` is written with the fifth, for phones still on the app from before boxes */
  solved?: Record<string, Claim>
  ready?: Record<string, boolean>
  live: LocalLive
}

const freshLive = (puzzle: string, match: number): LocalLive => ({
  // who goes first alternates between matches
  turn: (match % 2 === 1 ? 0 : 1) as Seat, grid: puzzle, by: '.'.repeat(81), owner: '.'.repeat(9), slips: [0, 0],
})

export function initialSudokuState(difficulty: Difficulty = 'medium', match = 1): SudokuState {
  const { puzzle, solution } = generate(difficulty)
  return { difficulty, match, puzzle, solution, live: freshLive(puzzle, match) }
}

const put = (s: string, i: number, v: string | number) => s.slice(0, i) + v + s.slice(i + 1)
const seatsOf = (s: string): Owner[] => [...s].map((v) => (v === '.' ? -1 : (Number(v) as Seat)))
const boxesOf = (owner: Owner[]): [number, number] => [owner.filter((o) => o === 0).length, owner.filter((o) => o === 1).length]
const winnerOf = (owner: Owner[]): Owner => {
  const [a, b] = boxesOf(owner)
  return a >= TO_WIN ? 0 : b >= TO_WIN ? 1 : -1
}
const boxesMeta = (n: number) => (n === 1 ? 'box' : 'boxes')

export function SudokuMatch({ room, me, exit }: { room: Room; me: Me; exit: MatchExit }) {
  const session = useSession(GAME, room.code)
  return session.local ? <LocalSudoku room={room} me={me} exit={exit} /> : <OnlineSudoku room={room} me={me} exit={exit} />
}

/* ── Online: a race for the boxes ────────────────────────────────────── */

function OnlineSudoku({ room, me, exit }: { room: Room; me: Me; exit: MatchExit }) {
  const st = room.state as unknown as SudokuState
  const { puzzle, solution, solved } = st
  const now = useServerNow(200)
  const { play: sound } = useSound()
  const seats = playersBySeat(room)
  const opp = seats[me.seat === 0 ? 1 : 0]
  const path = roomPath(GAME, room.code)
  const need = useMemo(() => BOXES.map((c) => c.filter((i) => puzzle[i] === '.').length), [puzzle])

  /** boxes this phone has asked for and the server hasn't answered yet: nobody's until it does, so a box never changes hands */
  const [asked, setAsked] = useState<number[]>([])
  const owner = BOXES.map((_, b): Owner => {
    const id = solved?.[`box${b}`]?.by
    return id === undefined || (id === me.id && asked.includes(b)) ? -1 : id === seats[0]?.id ? 0 : 1
  })
  const early = solved?.win
  const winner: Owner = winnerOf(owner) !== -1 ? winnerOf(owner) : early && !asked.length ? (early.by === seats[0]?.id ? 0 : 1) : -1

  const playFrom = (room.startedAt ?? now) + COUNTDOWN_MS
  const phase: 'countdown' | 'play' | 'over' = winner !== -1 ? 'over' : now < playFrom ? 'countdown' : 'play'
  const showResults = useHold(winner !== -1, RESULT_MS)
  const abandoned = room.status === 'abandoned'
  const inRace = !abandoned && phase !== 'over'
  const live = inRace && phase === 'play'

  useBeforeUnload(inRace)
  useScrollLock(!abandoned && !showResults)
  const awaySecs = useOpponentAway(GAME, room.code, opp, inRace)

  const key = `lvs_sudoku:${room.code}:${room.createdAt}:${st.match}:${me.id}`
  const [work, setWork] = useSaved(key, { grid: puzzle, slips: 0, from: 0, until: 0 })
  const [notes, setNotes] = useSaved(`${key}:notes`, NO_NOTES)
  // my right numbers, and everything in the boxes that are finished
  const grid = useMemo(() => [...work.grid].map((v, i) => (owner[boxOf(i)] !== -1 ? solution[i] : v)).join(''), [work.grid, solution, owner.join()]) // eslint-disable-line react-hooks/exhaustive-deps
  const by = [...grid].map((v, i): Owner => (v === '.' || puzzle[i] !== '.' ? -1 : owner[boxOf(i)] !== -1 ? owner[boxOf(i)] : me.seat))

  // the other player sees how far along each of my boxes is (how many, never which)
  const mine = BOXES.map((c) => c.filter((i) => puzzle[i] === '.' && work.grid[i] !== '.').length).join('')
  useEffect(() => {
    if (live) set(ref(db, `${path}/state/progress/${me.id}`), mine).catch(() => {})
  }, [mine, live, path, me.id])

  // a box with all its numbers in: ask for it. The rules let only the first of us have it
  const waitingFor = useRef(new Set<string>())
  const full = BOXES.flatMap((_, b) => (owner[b] === -1 && Number(mine[b]) === need[b] ? [b] : [])).join('')
  useEffect(() => {
    if (!live) return
    for (const b of [...full].map(Number)) {
      const id = `${st.match}:${b}`
      if (waitingFor.current.has(id)) continue
      waitingFor.current.add(id)
      setAsked((a) => [...a, b])
      set(ref(db, `${path}/state/solved/box${b}`), { by: me.id, ms: Math.max(0, now - playFrom), clean: work.slips === 0 } satisfies Claim)
        .catch(() => {})
        .finally(() => {
          waitingFor.current.delete(id)
          setAsked((a) => a.filter((x) => x !== b))
        })
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [full, live, path, me.id, st.match])

  // the claim that decided it: the winner's last
  const last = winner === -1 ? null : Object.values(solved ?? {}).filter((c) => c.by === seats[winner]?.id).reduce<Claim | null>((a, c) => (!a || c.ms > a.ms ? c : a), null)
  useEffect(() => {
    if (winner !== me.seat || !last || early) return
    set(ref(db, `${path}/state/solved/win`), last).catch(() => {})
  }, [winner, me.seat, last, early, path])

  const onRight = useCallback((i: number, d: number) => setWork((w) => ({ ...w, grid: put(w.grid, i, d) })), [setWork])
  const onWrong = useCallback(() => {
    const t = Date.now()
    setWork((w) => ({ ...w, slips: w.slips + 1, from: t, until: t + waitFor(w.slips + 1) }))
  }, [setWork])

  // sounds: countdown ticks, go, and the finish
  const countdown = Math.max(1, Math.ceil((playFrom - now) / 1000))
  const beatRef = useRef('')
  useEffect(() => {
    const beat = phase === 'countdown' ? `c${countdown}` : phase
    if (beat === beatRef.current) return
    const prev = beatRef.current
    beatRef.current = beat
    if (!prev) return
    if (phase === 'countdown') sound('tick')
    else if (phase === 'play') sound('start')
    else sound(winner === me.seat ? 'findBig' : 'end')
  }, [phase, countdown, winner, me.seat, sound])

  const boxes = boxesOf(owner)
  const card = (s: Seat) => <ScoreCard p={seats[s]} you={me.seat === s} value={boxes[s]} meta={boxesMeta(boxes[s])} />

  if (abandoned && winner === -1) return <MatchEnded room={room} me={me} seats={seats} exit={exit} scoreboard={<>{card(0)}<span className="mt-ended__vs" aria-hidden="true">vs</span>{card(1)}</>} />
  if (showResults && winner !== -1) return <Results room={room} me={me} st={st} seats={seats} exit={exit} winner={winner} owner={owner} clean={!!last?.clean} ms={last?.ms} />

  const theirs = (opp && st.progress?.[opp.id]) ?? ''
  return (
    <>
      <Table
        key={st.match}
        puzzle={puzzle} solution={solution} grid={grid} by={by} owner={owner} seats={seats} me={me.seat} live={live} winner={winner}
        rival={{ p: opp, got: need.map((_, b) => Number(String(theirs)[b]) || 0) }}
        notes={notes} setNotes={setNotes} wait={work.until ? work : null}
        alert={awaySecs !== null && opp ? `${opp.name} dropped out. Ending in ${awaySecs}` : null}
        hud={<>{card(0)}<FirstTo />{card(1)}</>}
        onRight={onRight} onWrong={onWrong}
      />
      {!abandoned && (phase === 'countdown' || (phase === 'play' && now - playFrom < GO_MS)) && (
        <Countdown
          label={`Match ${st.match} · ${DIFFICULTY_LABEL[st.difficulty]}`}
          n={phase === 'countdown' ? countdown : 0}
          names={[seats[0]?.name ?? 'Player 1', seats[1]?.name ?? 'Player 2']}
          subtitle="Finish a box first to keep it · first to five"
        />
      )}
    </>
  )
}

/* ── Pass & play: one board, one number each ─────────────────────────── */

function LocalSudoku({ room, me, exit }: { room: Room; me: Me; exit: MatchExit }) {
  const st = room.state as unknown as SudokuState
  const { puzzle, solution, match } = st
  const session = useSession(GAME, room.code)
  const { play: sound } = useSound()
  const seats = playersBySeat(room)
  // a match saved before boxes has no board of its own yet
  const live = st.live?.grid ? st.live : freshLive(puzzle, match)
  const { turn, grid, from, late } = live
  const owner = seatsOf(live.owner)
  const winner = winnerOf(owner)
  const showResults = useHold(winner !== -1, RESULT_MS)
  const now = useNow(200)

  useBeforeUnload(winner === -1)
  useScrollLock(!showResults)

  // each player's pencil marks are their own
  const [notes, setNotes] = useSaved<[number[], number[]]>(`lvs_sudoku:local:${room.createdAt}:${match}`, [NO_NOTES, NO_NOTES])
  const setMine = useCallback((f: (n: number[]) => number[]) => setNotes((n) => (turn === 0 ? [f(n[0]), n[1]] : [n[0], f(n[1])])), [setNotes, turn])

  const move = useCallback(
    (f: (cur: LocalLive) => LocalLive) => void session.move<LocalLive>((c) => {
      const cur = c?.grid ? c : freshLive(puzzle, match)
      return cur.turn !== turn || winnerOf(seatsOf(cur.owner)) !== -1 ? undefined : f(cur)
    }),
    [session, puzzle, match, turn],
  )
  const other = (1 - turn) as Seat

  const onRight = useCallback((i: number, d: number) => {
    move((cur) => {
      const next = { ...cur, grid: put(cur.grid, i, d), by: put(cur.by, i, turn), from: Date.now() }
      const done = BOXES[boxOf(i)].every((k) => next.grid[k] !== '.')
      // the last number in a box: it's theirs, and so is the next go
      return done ? { ...next, owner: put(cur.owner, boxOf(i), turn) } : { ...next, turn: other }
    })
  }, [move, turn, other])
  const onWrong = useCallback(() => {
    move((cur) => ({ ...cur, turn: other, from: Date.now(), slips: cur.slips.map((n, s) => (s === turn ? n + 1 : n)) as [number, number] }))
  }, [move, turn, other])

  const left = from ? Math.max(0, Math.min(1, (from + TURN_MS - now) / TURN_MS)) : 1
  useEffect(() => {
    if (left > 0 || winner !== -1) return
    sound('end')
    move((cur) => (cur.from !== from ? cur : { ...cur, turn: other, from: Date.now(), late: { n: (cur.late?.n ?? 0) + 1, seat: turn } }))
  }, [left, winner, from, move, other, turn, sound])

  useEffect(() => {
    if (winner !== -1) sound('findBig')
  }, [winner, sound])

  if (showResults && winner !== -1) return <Results room={room} me={me} st={st} seats={seats} exit={exit} winner={winner} owner={owner} clean={live.slips[winner] === 0} />

  const boxes = boxesOf(owner)
  const card = (s: Seat) => <ScoreCard p={seats[s]} you={false} active={winner === -1 && turn === s} value={boxes[s]} meta={boxesMeta(boxes[s])} />
  return (
    <Table
      key={match} turns
      puzzle={puzzle} solution={solution} grid={grid} by={seatsOf(live.by)} owner={owner} seats={seats} me={turn} live={winner === -1} winner={winner}
      notes={notes[turn]} setNotes={setMine} left={left} timedOut={late ?? null}
      hud={<>{card(0)}<FirstTo />{card(1)}</>}
      onRight={onRight} onWrong={onWrong}
    />
  )
}

/** Re-renders every `ms` and returns the device time. */
function useNow(ms: number) {
  const [now, setNow] = useState(() => Date.now())
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), ms)
    return () => clearInterval(t)
  }, [ms])
  return now
}

/* ── Results ─────────────────────────────────────────────────────────── */

function Results({ room, me, st, seats, exit, winner, owner, clean, ms }: {
  room: Room
  me: Me
  st: SudokuState
  seats: [Seated | null, Seated | null]
  exit: MatchExit
  winner: Seat
  owner: Owner[]
  /** the winner never wrote a wrong number */
  clean: boolean
  /** a race: how long it took */
  ms?: number
}) {
  const session = useSession(GAME, room.code)
  const { play: sound } = useSound()
  const iWon = session.local || winner === me.seat
  const opp = seats[me.seat === 0 ? 1 : 0]

  const ready = st.ready ?? {}
  const imReady = !!ready[me.id]
  const oppReady = !!(opp && ready[opp.id])
  const oppGone = room.status === 'abandoned' || !opp?.online

  // host deals a fresh puzzle (same difficulty) once both are ready
  const dealt = useRef(false)
  useEffect(() => {
    if (!me.isHost || dealt.current || !imReady || !oppReady) return
    dealt.current = true
    session.start({ ...initialSudokuState(st.difficulty, st.match + 1) })
  }, [session, me.isHost, imReady, oppReady, st.difficulty, st.match])

  const names: [string, string] = [seats[0]?.name ?? 'Player 1', seats[1]?.name ?? 'Player 2']
  const boxes = boxesOf(owner)
  const score = `${boxes[winner]} boxes to ${boxes[1 - winner]}`
  const rivalry = useRivalry(GAME, room, me, seats, winner, st.match, sudokuFeats(boxes, winner, clean))
  // the board as it ended: clues, and the numbers of every finished box
  const grid = [...st.puzzle].map((v, i) => (owner[boxOf(i)] !== -1 ? st.solution[i] : v)).join('')
  const card: CardInput = {
    game: 'Sudoku',
    winner,
    scoreLine: `${boxes[0]} — ${boxes[1]}`,
    headline: score.toUpperCase(),
    link: shareLink(GAME),
    rivalry: rivalry?.card,
    players: [0, 1].map((k) => ({ name: names[k], seat: k as Seat, score: String(boxes[k]), meta: boxesMeta(boxes[k]) })) as CardInput['players'],
    detail: { kind: 'sudoku', puzzle: st.puzzle, grid, owner, stats: [...(ms === undefined ? [] : [['Time', clock(ms)] as [string, string]]), ['Puzzle', DIFFICULTY_LABEL[st.difficulty]]] },
  }

  return (
    <EndScene
      game={GAME}
      winner={winner}
      party={iWon}
      note={<>Match {st.match} · {DIFFICULTY_LABEL[st.difficulty]}</>}
      title={iWon && !session.local ? 'You win' : `${names[winner]} wins`}
      line={ms === undefined ? score : `${score} in ${clock(ms)}`}
      cast={<>{([0, 1] as Seat[]).map((s) => <ScoreCard key={s} p={seats[s]} you={!session.local && me.seat === s} value={boxes[s]} meta={boxesMeta(boxes[s])} />)}</>}
      rivalry={rivalry}
      actions={
        <ResultActions
          card={card}
          message={shareMessage('Sudoku', GAME, names, winner, `by ${score}`)}
          again="New puzzle"
          oppName={opp?.name}
          imReady={imReady}
          oppReady={oppReady}
          oppGone={oppGone}
          onReady={() => {
            sound('tap')
            session.ready(me.id)
          }}
          onLeave={exit.now}
        />
      }
    >
      <div className="su-recap"><SudokuBoard puzzle={st.puzzle} grid={grid} by={[...grid].map(() => -1)} owner={owner} seats={seats} small /></div>
    </EndScene>
  )
}
