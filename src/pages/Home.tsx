import { useState, type CSSProperties, type ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { FeedbackButton } from '../components/Feedback'
import { GiftSheet } from '../components/GiftSheet'
import { LogoMark } from '../components/Logo'
import { useCrewLook } from '../components/OpsFace'
import { PAPER } from '../components/crew/paper'
import { PaperHead } from '../components/crew/paper/kit'
import { TopBar } from '../components/TopBar'
import { useWear } from '../components/faces/wardrobe'
import { CATEGORY_LABEL, GAMES, isNewGame, type Category, type GameMeta } from '../games/registry'
import { usePageColour } from '../lib/pageColour'
import { recentGames } from '../lib/recent'
import { useSound } from '../lib/sound'
import { CornerTiles } from './Corner'
import '../styles/home.css'
import '../styles/homepage.css'
import '../styles/status.css'
import { CupStrip } from '../cup/art'
import { CarryOn } from './home/CarryOn'
import { GameIcon, Mark3D } from './home/icons'
import { AmpeScene, ChessScene, SparScene } from './home/scenes'

/*
 * The homepage: calm cream and round shapes, with the colour kept for three big cards that have our own
 * characters on them (home/scenes.tsx). Every other game is a row with its own little picture
 * (home/icons.tsx): a new game needs one there.
 */

const CREAM = '#fffaec'

const SHOWN = GAMES.filter((g) => !g.hidden && g.status === 'live')

const FEATURED: { slug: string; say: string; bg: string; ink: string; art: ReactNode }[] = [
  { slug: 'chess', say: 'Ops saw that coming.', bg: '#12604a', ink: '#fff6e2', art: <ChessScene /> },
  { slug: 'ampe', say: 'Jump, clap, foot out.', bg: '#ff9fc4', ink: '#1c1512', art: <AmpeScene /> },
  { slug: 'spar', say: 'Count his cards.', bg: '#ffb91f', ink: '#1c1512', art: <SparScene /> },
]

type Filter = 'all' | Category
const FILTERS: Filter[] = ['all', 'word', 'board', 'card', 'puzzle', 'sport']

export function Home() {
  const [filter, setFilter] = useState<Filter>('all')
  const [solo, setSolo] = useState(false)
  const { play } = useSound()
  const look = useCrewLook()
  const wear = useWear()
  usePageColour(CREAM)

  const shown = SHOWN.filter((g) => (filter === 'all' || g.category === filter) && (!solo || g.ops))

  return (
    <div className="page home">
      <TopBar
        left={
          <Link to="/" className="home-logo" aria-label="Lash vs Seven">
            <LogoMark />
            <span>Lash <i>vs</i> Seven</span>
          </Link>
        }
        right={
          <Link to="/locker" className="icon-btn" aria-label="Locker: pick your character" onClick={() => play('tap')}>
            <PaperHead who={PAPER[look ?? 'bot']} wear={look ? wear : undefined} size={36} />
          </Link>
        }
      />

      <main>
        <section className="home-hero" aria-labelledby="home-title">
          <h1 id="home-title">
            <Scribble />
            Who’s losing tonight?
          </h1>
          <ul className="home-fan">
            {FEATURED.map((f, i) => {
              const game = SHOWN.find((g) => g.slug === f.slug)
              if (!game) return null
              return (
                <li key={f.slug} style={{ '--i': i } as CSSProperties}>
                  <Link to={`/${f.slug}`} className="home-big" style={{ background: f.bg, color: f.ink }} onClick={() => play('tap')}>
                    <span className="home-big__name">
                      {game.name}
                      {isNewGame(game) && <em>New</em>}
                      {game.threeD && <Mark3D />}
                    </span>
                    <span className="home-big__say">{f.say}</span>
                    {f.art}
                  </Link>
                </li>
              )
            })}
          </ul>
        </section>

        <CarryOn />
        <CupStrip />

        <div className="home-tiles">
          <Again />
          <CornerTiles />
        </div>
        <GiftSheet />

        <section aria-labelledby="home-games">
          <div className="home-shelf">
            <h2 id="home-games">All games</h2>
            <div className="home-bar" role="group" aria-label="Filter games" style={{ '--at': FILTERS.indexOf(filter) } as CSSProperties}>
              {FILTERS.map((f) => (
                <button key={f} type="button" aria-pressed={filter === f} onClick={() => { setFilter(f); play('tap') }}>
                  {f === 'all' ? 'All' : CATEGORY_LABEL[f]}
                </button>
              ))}
            </div>
            <button type="button" className="home-solo" role="switch" aria-checked={solo} onClick={() => { setSolo(!solo); play('tap') }}>
              Play Ops
              <span className="home-solo__track" aria-hidden="true">
                <span className="home-solo__knob">
                  <svg viewBox="0 0 40 34">
                    <g className="is-down"><path className="is-lid" d="M9.5 14q3.5 3 7 0" /><path d="M23.5 14q3.5 3 7 0M17.5 23.5h5" /></g>
                    <path className="is-up is-peek" d="M13 11.5v4" /><path className="is-up" d="M27 11.5v4M13 22q7 6 14 0" />
                  </svg>
                </span>
              </span>
            </button>
          </div>
          <ul className="home-games">
            {shown.map((g) => (
              <li key={g.slug}><Row game={g} solo={solo} /></li>
            ))}
          </ul>
          {!shown.length && <p className="home-none">Ops doesn’t play any of these yet.</p>}
        </section>

        <div className="home-strips">
          <Link to="/wallpapers" className="home-status home-status--walls" onClick={() => play('tap')}>
            <span><b>Dress your phone</b><small>Free wallpapers</small></span>
            <span className="home-status__fan" aria-hidden="true">
              {['moon', '2027', 'load'].map((id) => <img key={id} src={`/wallpapers/${id}.webp`} alt="" width="540" height="1170" loading="lazy" />)}
            </span>
          </Link>
          <Link to="/status" className="home-status" onClick={() => play('tap')}>
            <span><b>Put it on your status</b><small>Pictures to call your friends out with</small></span>
            <span className="home-status__fan" aria-hidden="true">
              {['nobody', 'tonight', 'lost'].map((id) => <img key={id} src={`/status/${id}.webp`} alt="" width="540" height="960" loading="lazy" />)}
            </span>
          </Link>
        </div>

        <footer className="home-foot">
          <p>Found a bug? Got an idea?</p>
          <FeedbackButton className="home-pill">Send feedback</FeedbackButton>
        </footer>
      </main>
    </div>
  )
}

function Row({ game, solo }: { game: GameMeta; solo: boolean }) {
  const { play } = useSound()
  const players = game.players ? `${game.players[0]}–${game.players[1]}` : '2'
  return (
    <Link to={`/${game.slug}`} state={solo ? { solo: true } : undefined} className="home-row" onClick={() => play('tap')}>
      <GameIcon slug={game.slug} />
      <span className="home-row__text">
        <b>{game.name}{isNewGame(game) && <em>New</em>}{game.threeD && <Mark3D />}</b>
        <small>{players} players · {game.length}</small>
      </span>
      <svg className="home-row__go" viewBox="0 0 24 24" aria-hidden="true"><path d="M9 5l7 7-7 7" /></svg>
    </Link>
  )
}

/** the last game played, one tap away, with the two before it beside it: the first of the tiles */
function Again() {
  const { play } = useSound()
  const [recent] = useState(() =>
    recentGames().flatMap((r) => {
      const game = SHOWN.find((g) => g.slug === r.slug)
      return game ? [{ game, ops: !!r.ops && !!game.ops }] : []
    }),
  )
  if (!recent.length) return null
  const [last, ...before] = recent
  const state = (ops: boolean) => (ops ? { solo: true } : undefined)
  return (
    <nav className="home-again" aria-label="Play again">
      <Link to={`/${last.game.slug}`} state={state(last.ops)} className="home-again__last" onClick={() => play('tap')}>
        <GameIcon slug={last.game.slug} />
        <span className="home-again__text">
          <small>Play again</small>
          <b>{last.game.name}{last.ops && <i> vs Ops</i>}</b>
        </span>
      </Link>
      {before.map(({ game, ops }) => (
        <Link key={game.slug} to={`/${game.slug}`} state={state(ops)} className="home-again__more" aria-label={`${game.name}${ops ? ' vs Ops' : ''}`} title={game.name} onClick={() => play('tap')}>
          <GameIcon slug={game.slug} />
        </Link>
      ))}
    </nav>
  )
}

/** three quick pen strokes off the corner of the title */
function Scribble() {
  return (
    <svg className="home-scribble" viewBox="0 0 40 36" aria-hidden="true">
      <path d="M4 27q8 1 12 6M12 11q8 6 11 14M29 4q3 9 2 16" />
    </svg>
  )
}
