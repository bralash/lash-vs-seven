import { FeedbackButton } from '../components/Feedback'
import { GiftSheet } from '../components/GiftSheet'
import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { Logo } from '../components/Logo'
import { OpsFace, useCrewLook } from '../components/OpsFace'
import { useWear } from '../components/faces/wardrobe'
import { TopBar } from '../components/TopBar'
import { CATEGORY_LABEL, GAMES, isNewGame, type Category, type GameMeta } from '../games/registry'
import { recentGames } from '../lib/recent'
import { useSound } from '../lib/sound'
import { CornerTiles } from './Corner'
import '../styles/home.css'

type Filter = 'all' | Category

// Occasions, not instructions — one line under the title. Phones show as many as fit on one row.
// Playable games first; within each group, registry order is kept (Array.sort is stable). Hidden ones aren't listed.
const SHOWN = GAMES.filter((g) => !g.hidden)
const ORDERED = [...SHOWN].sort((a, b) => Number(a.status !== 'live') - Number(b.status !== 'live'))

const MODES = ['Date nights', 'Friendly battles', 'Long-distance rivals', 'Family game night']
const FILTERS: Filter[] = ['all', 'word', 'board', 'card', 'puzzle', 'sport']

const TICKER = [
  ['STONE', 800], ['HUNT', 400], ['CRANE', 800], ['KENTE', 800], ['SEVEN', 800], ['LASH', 400],
  ['GRID', 400], ['WORDS', 800], ['RACE', 400], ['TILES', 800], ['DRAGON', 1400], ['ANT', 100],
] as const

export function Home() {
  const [filter, setFilter] = useState<Filter>('all')
  // "On my own": only the games Ops plays, and they open on her setup. Works together with the category.
  const [solo, setSolo] = useState(false)
  const { play } = useSound()
  const crewLook = useCrewLook()
  const wear = useWear()

  const counts = useMemo(() => {
    const pool = solo ? SHOWN.filter((g) => g.ops) : SHOWN
    const c: Record<Filter, number> = { all: pool.length, word: 0, board: 0, card: 0, puzzle: 0, sport: 0 }
    pool.forEach((g) => c[g.category]++)
    return c
  }, [solo])

  const shown = ORDERED.filter((g) => (filter === 'all' || g.category === filter) && (!solo || g.ops))

  return (
    <>
      <div className="page screen-in">
        <TopBar
          left={<Logo />}
          right={
            <Link to="/locker" className="icon-btn icon-btn--ops" aria-label="Locker: pick your character" onClick={() => play('tap')}>
              <OpsFace look={crewLook ?? 'bot'} mood="hello" size={30} wear={crewLook ? wear : undefined} />
            </Link>
          }
        />

        <section className="hero" aria-labelledby="hero-title">
          <h1 id="hero-title" className="hero__title">
            <span className="hero__line">Lash <span className="hero__vs">vs</span></span>
            <span className="hero__line hero__seven">Seven</span>
          </h1>
          <ul className="hero__modes" aria-label="Made for">
            {MODES.map((m) => (
              <li key={m}>{m}</li>
            ))}
          </ul>
        </section>

        <PlayAgain />
        <CornerTiles />
        <GiftSheet />

        <section aria-labelledby="games-title">
          <div className="games-head">
            <h2 id="games-title">Pick a game</h2>
            <div className="filters" role="group" aria-label="Filter games">
              {FILTERS.map((f) => (
                <button
                  key={f}
                  type="button"
                  className="filters__btn"
                  aria-pressed={filter === f}
                  onClick={() => {
                    setFilter(f)
                    play('tap')
                  }}
                >
                  {f === 'all' ? 'All' : CATEGORY_LABEL[f]}
                  <span className="filters__count">{counts[f]}</span>
                </button>
              ))}
              <button
                type="button"
                className="filters__btn filters__btn--solo"
                aria-pressed={solo}
                onClick={() => {
                  setSolo(!solo)
                  play('tap')
                }}
              >
                <span aria-hidden="true" className="filters__face"><OpsFace mood="idle" size={22} /></span>
                On my own
              </button>
            </div>
          </div>

          <ul className="games">
            {shown.map((g) => (
              <li key={g.slug}>
                <GameCard game={g} index={ORDERED.indexOf(g)} solo={solo} />
              </li>
            ))}
          </ul>
        </section>

        <section className="home-feedback" aria-label="Feedback">
          <p>Found a bug? Got an idea?</p>
          <FeedbackButton className="btn">Send feedback</FeedbackButton>
        </section>
      </div>

      <div className="ticker" aria-hidden="true">
        {[0, 1].map((row) => (
          <div key={row} className="ticker__row" data-row={row}>
            {[...TICKER, ...TICKER].map(([w, pts], i) => (
              <span key={i} className="tick">
                {w}
                <b>{pts}</b>
              </span>
            ))}
          </div>
        ))}
      </div>
    </>
  )
}

/** The last games played on this device, one tap away (against Ops again, if that's how it was). */
function PlayAgain() {
  const { play } = useSound()
  const [recent] = useState(() =>
    recentGames().flatMap((r) => {
      const game = SHOWN.find((g) => g.slug === r.slug)
      return game ? [{ game, ops: !!r.ops && !!game.ops }] : []
    }),
  )
  if (!recent.length) return null
  return (
    <nav className="again" aria-labelledby="again-title">
      <h2 id="again-title" className="label">Play again</h2>
      <ul className="again__list">
        {recent.map(({ game, ops }) => (
          <li key={game.slug}>
            <Link to={`/${game.slug}`} state={ops ? { solo: true } : undefined} className="again__game" onClick={() => play('tap')}>
              {game.name}
              {ops && <span className="again__face" role="img" aria-label="vs Ops"><OpsFace mood="idle" size={18} /></span>}
              {ops && <small className="again__ops">vs Ops</small>}
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  )
}

function GameCard({ game, index, solo }: { game: GameMeta; index: number; solo: boolean }) {
  const num = String(index + 1).padStart(2, '0')
  const tiles = game.tiles.split('')
  const body = (
    <>
      <div className="card__top">
        <span className="card__num">{num}</span>
        <span className="card__cat">{CATEGORY_LABEL[game.category]}</span>
        {game.ops && (
          <span className="card__ops" title="Play the computer, Ops">
            <span aria-hidden="true" style={{ display: 'flex' }}><OpsFace mood="idle" size={18} /></span>
            <span>vs Ops</span>
          </span>
        )}
        {game.status !== 'live' ? <span className="stamp">Soon</span> : isNewGame(game) && <span className="stamp stamp--live">New</span>}
      </div>
      <div className="card__tiles" aria-hidden="true">
        {tiles.map((t, i) => (
          <span key={i} style={{ animationDelay: `${i * 60}ms` }}>{t}</span>
        ))}
      </div>
      <h3 className="card__name">{game.name}</h3>
      <p className="card__blurb">{game.blurb}</p>
      <p className="card__meta">
        {game.note && <span className="card__note">{game.note} · </span>}
        <span className={game.note ? 'card__count' : undefined}>{game.players ? `${game.players[0]}–${game.players[1]}` : 2} players · </span>
        {game.length}<span className="card__modes"> · {game.modes}</span>
      </p>
      {game.status === 'live' && (
        <span className="card__cta" aria-hidden="true">
          Play <span className="keycap">↵</span>
        </span>
      )}
    </>
  )

  if (game.status === 'live') {
    return (
      <Link to={`/${game.slug}`} state={solo ? { solo: true } : undefined} className="card card--live">
        {body}
      </Link>
    )
  }
  return (
    <div className="card card--soon" aria-label={`${game.name} — coming soon`}>
      {body}
    </div>
  )
}
