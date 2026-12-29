import { lazy, Suspense, useLayoutEffect, useEffect, useMemo, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { TopBar } from '../components/TopBar'
import type { OpsStyle } from '../components/OpsFace'
import { ICONS } from '../pages/home/icons'
import type { Me } from '../lobby/Lobby'
import type { AnySeat, Room } from '../lobby/rooms'
import { EndScene } from '../match/EndScene'
import { FlairsProvider } from '../match/flair'
import { LooksProvider } from '../match/looks'
import { MatchEnded } from '../match/MatchEnded'
import { ResultActions } from '../match/ResultActions'
import { ScoreCard } from '../match/ScoreCard'
import { TowerSheet } from '../tower/TowerSheet'
import { ThrowLayer } from '../match/Throws'
import { LocalSessionProvider, WATCH_SESSION } from '../match/session'
import type { RivalryView } from '../match/useRivalry'
import type { CardInput } from '../match/shareCard'

// Dev-only: every way a match can end, without playing one (route: /dev/end?show=win&game=chess, &me=goat for who you are).

const SHOWS = ['win', 'lose', 'draw', 'four', 'left', 'dropped', 'me', 'gone3', 'rematch', 'oppgone', 'hill', 'hillwon', 'real', 'play'] as const
const NAMES = ['Emmanuel', 'Seven', 'Abena', 'Kwabena-Junior']
const LOOKS: Record<string, OpsStyle> = { p0: 'anansi', p1: 'queen', p2: 'die', p3: 'brute' }
const RIVALRY: RivalryView = {
  line: 'You lead Seven 7–5 all-time', streak: 'You have won 3 in a row', split: 'Checkers 4–1 · Word Hunt 2–6', card: '',
  feats: [{ id: 'x', name: 'Untouched', blurb: 'Win without losing a game.', who: 'You', note: 'first vs Seven', first: true }],
  stakes: ['Seven owes you a Fan Ice'],
}

/* A game's own end screen on a finished match (?show=real&game=wordhunt), as a watcher, so nothing is recorded. */
type Finished = (n: number) => Record<string, unknown>
const REAL = Object.fromEntries(
  (
    [
      ['wordhunt', async () => [(await import('../games/wordhunt/WordHuntMatch')).WordHuntMatch, (n) => ({ grid: [...'STARLINEPOETCARD'], round: 1, found: Object.fromEntries([['STAR', 'LINE', 'POET', 'TAR', 'EAR', 'CARE', 'TEN'], ['STAR', 'CARD', 'POETS'], ['LINE', 'RAT'], []].slice(0, n).map((w, i) => ['p' + i, w])) })]],
      ['anagram', async () => [(await import('../games/anagram/AnagramMatch')).AnagramMatch, () => ({ targets: ['PLANET', 'GARDEN', 'SILVER', 'MARKET', 'WINTER'], scrambles: ['TENALP', 'NEDRAG', 'REVLIS', 'TEKRAM', 'RETNIW'], match: 1, solved: { r0: { by: 'p0', word: 'PLANET', at: 9000 }, r1: { by: 'p1', word: 'GARDEN', at: 30000 }, r2: { by: 'p0', word: 'SILVER', at: 50000 }, r3: { by: 'p0', word: 'MARKET', at: 70000 } } })]],
      ['crossword', async () => {
        const { CrosswordMatch, initialCrosswordState } = await import('../games/crossword/CrosswordMatch')
        return [CrosswordMatch, () => {
          const st = initialCrosswordState()
          const owners = st.live.owners.replace(/./g, (_, i) => String(i % 3 ? 0 : 1))
          return { ...st, live: { ...st.live, owners, order: [...owners].map((_, i) => i), result: { winner: 0, reason: 'full' } } }
        }]
      }],
      ['battleword', async () => {
        const { BattlewordMatch, initialBattlewordState } = await import('../games/battleword/BattlewordMatch')
        return [BattlewordMatch, () => {
          const st = initialBattlewordState()
          return { ...st, live: { ...st.live, phase: 'done', tries: { s0: [{ w: 'CRANE', p: '01000' }, { w: 'TIGER', p: '22222' }], s1: [{ w: 'STONE', p: '10020' }, { w: 'PLANT', p: '00110' }] }, reveal: { s0: { word: 'HOUSE', salt: 'a' }, s1: { word: 'TIGER', salt: 'b' } }, result: { winner: 0, reason: 'cracked' } } }
        }]
      }],
      ['spar', async () => {
        const { SparMatch, initialSparState } = await import('../games/spar/SparMatch')
        return [SparMatch, (n) => {
          const st = initialSparState(10, 1, Array.from({ length: n }, (_, i) => i))
          const past = Array.from({ length: 9 }, (_, i) => ({ winner: i % n, points: (i % 3) + 1 }))
          return { ...st, live: { ...st.live, phase: 'done', scores: [11, 7, 4, 2].slice(0, n), past, cur: { ...st.live.cur, winner: 0 } } }
        }]
      }],
      ['uno', async () => {
        const { UnoMatch, initialUnoState } = await import('../games/uno/UnoMatch')
        return [UnoMatch, () => initialUnoState()]
      }],
    ] as [string, () => Promise<[React.ComponentType<{ room: Room; me: Me; exit: { request: () => void; now: () => void } }>, Finished]>][]
  ).map(([slug, load]) => [
    slug,
    lazy(async () => {
      const [Match, finished] = await load()
      return {
        default: ({ room, me, exit }: { room: Room; me: Me; exit: { request: () => void; now: () => void } }) => {
          const live = room.startedAt !== 1000
          // ?game=spar&show=play&low=1: that seat swaps for a No 10 after two seconds
          const lowSeat = new URLSearchParams(location.search).get('low')
          const [swapped, setSwapped] = useState(false)
          useEffect(() => {
            if (slug !== 'spar' || lowSeat === null) return
            const t = setTimeout(() => setSwapped(true), 2000)
            return () => clearTimeout(t)
          }, [])
          const state = useMemo(() => ({ ...finished(room.seatCount ?? 2), ...(live && slug === 'anagram' ? { solved: {} } : {}), ...(live && slug === 'spar' ? { live: midSpar(finished(room.seatCount ?? 2).live as object, room.seatCount ?? 2) } : {}) }), [room.seatCount, live])
          const live0 = (state as { live?: { cur: object } }).live
          const shown = slug === 'spar' && lowSeat !== null && live0 ? { ...state, live: { ...live0, turn: 0, cur: { ...live0.cur, plays: [], ...(swapped ? { swaps: { [`s${lowSeat}`]: { n: 0, old: [2, 9, 12, 19, 28] } } } : {}) } } } : state
          return <Match room={{ ...room, state: shown } as Room} me={me} exit={exit} />
        },
      }
    }),
  ]),
)

/** a trick on the table: the first two have played, the third is up */
const midSpar = (live: object, n: number) => ({ ...live, phase: 'play', turn: 2, scores: [3, 1, 0, 2], past: [], cur: { leader: 0, hands: [[1, 5, 9, 14], [2, 6, 10, 15], [3, 7, 11, 16, 20], [4, 8, 12, 17, 21]], plays: [...(new URLSearchParams(location.search).has('late') ? Array.from({ length: 4 * n }, (_, i) => ({ s: i % n, c: i < 8 ? i : i + 1 })).filter((p) => p.c !== 13 && p.c !== 18) : []), { s: 0, c: 13 }, { s: 1, c: 18 }] } })

export default function EndLab() {
  const [params, setParams] = useSearchParams()
  const [n, replay] = useState(0)
  LOOKS.p0 = (params.get('me') as OpsStyle | null) ?? 'anansi'
  const show = (params.get('show') ?? 'win') as (typeof SHOWS)[number]
  const game = params.get('game') ?? 'tictactoe'
  const many = show === 'four' || show === 'gone3' || params.has('many')
  const seats = NAMES.slice(0, many ? Number(params.get('many')) || 4 : 2).map((name, i) => ({ id: `p${i}`, name, seat: i as AnySeat, online: true, joinedAt: 0 }))
  const me: Me = { id: 'p0', seat: 0, seatN: 0, isHost: true }
  const score = show === 'draw' ? [2, 2] : show === 'lose' ? [1, 3] : [3, 1, 2, 0]
  const cards = seats.map((p, i) => <ScoreCard key={p.id} p={p} you={i === 0} value={score[i]} meta="games won" />)
  const room = {
    game, code: 'LAB1', status: 'abandoned', hostId: 'p0', createdAt: 0, startedAt: 1, state: {}, seatCount: seats.length,
    players: Object.fromEntries(seats.map((p) => [p.id, p])),
    leftBy: show === 'me' ? 'p0' : 'p1', endReason: show === 'left' || show === 'gone3' ? 'left' : 'disconnected',
    ...(show === 'gone3' ? { out: { p2: 'left', p3: 'dropped' } } : {}),
  } as unknown as Room
  const exit = { request: () => {}, now: () => {} }
  const Real = REAL[game]
  // ?show=play: the same matches a little way in (startedAt is what the word games' clocks run on)
  const live = show === 'play'
  const [begun] = useState(() => Date.now() - (params.has('count') ? 0 : 16000))
  const ground = ICONS[game]?.bg ?? '#fff0c4'
  useLayoutEffect(() => document.documentElement.style.setProperty('--ground', ground), [ground])
  const winner = show === 'draw' ? -1 : show === 'lose' ? 1 : 0
  const card: CardInput = { game: 'Tic-Tac-Toe', winner, scoreLine: `${score[0]} — ${score[1]}`, link: '', players: seats.map((p, i) => ({ name: p.name, seat: p.seat, score: String(score[i]), meta: '' })), detail: { kind: 'rounds', rows: [] } }
  const page = (
    <div className={`page lobby home${live ? ' play' : ''}`}>
      <TopBar left={<select value={show} onChange={(e) => setParams({ show: e.target.value, game })}>{SHOWS.map((s) => <option key={s}>{s}</option>)}</select>} right={<button type="button" className="icon-btn" onClick={() => replay(n + 1)} aria-label="Replay">↻</button>} />
      <LooksProvider value={LOOKS}>
        <FlairsProvider value={params.has('flair') ? { p0: 'fkente,tchair,goldname' } : {}}>
          <ThrowLayer me="p0" />
          {show.startsWith('hill') && <TowerSheet key={show} floor={4} sheet={{ kind: 'done', out: { won: show === 'hillwon', paid: 25, climb: { hearts: 2 } } as never }} onAgain={exit.now} onTower={exit.now} onRetry={exit.now} />}
          {(live || show === 'real') && Real ? (
            <LocalSessionProvider value={WATCH_SESSION}>
              <Suspense><Real room={{ ...room, status: 'playing', startedAt: live ? begun : 1000 } as Room} me={me} exit={exit} /></Suspense>
            </LocalSessionProvider>
          ) : ['left', 'dropped', 'me', 'gone3'].includes(show) ? (
            <MatchEnded key={show + n} room={room} me={me} seats={seats} exit={exit} scoreboard={cards} />
          ) : (
            <EndScene key={show + n} game={game} winner={winner} places={many ? [0, 2, 1, 3] : undefined} party={winner === 0} note="Match 2 · first to 3" title={winner === -1 ? 'Draw' : winner ? 'Seven wins' : 'You win'} cast={cards} rivalry={RIVALRY}
              actions={<ResultActions card={card} message="" oppName="Seven" imReady={false} oppReady={show === 'rematch'} oppGone={show === 'oppgone'} onReady={exit.now} onLeave={exit.now} />} />
          )}
        </FlairsProvider>
      </LooksProvider>
    </div>
  )
  // ?ops: the other one is Ops, to poke
  return params.has('ops') ? <LocalSessionProvider value={{ ...WATCH_SESSION, watching: false, local: false, bot: true, level: 'easy' }}>{page}</LocalSessionProvider> : page
}
