import { useState, type FormEvent } from 'react'
import { createPortal } from 'react-dom'
import { Link, useNavigate } from 'react-router-dom'
import { PAPER } from '../components/crew/paper'
import { PaperHead } from '../components/crew/paper/kit'
import { useWear } from '../components/faces/wardrobe'
import { ArrowLeft } from '../components/Icons'
import { useCrewLook } from '../components/OpsFace'
import { TopBar } from '../components/TopBar'
import { usePageColour } from '../lib/pageColour'
import { touchProfile } from '../lib/profile'
import { useSound } from '../lib/sound'
import { KEYS, load, save } from '../lib/storage'
import { floorsFor, gameAt, seasonDaysLeft, seasonName, TOP, type Floor } from '../tower/floors'
import { TowerCrown } from '../tower/TowerCrown'
import { HillsMap } from '../tower/HillsMap'
import { useClimb } from '../tower/tower'
import { Hearts } from '../tower/TowerSheet'
import '../styles/homepage.css'
import '../styles/tower.css'
import { Tile } from './home/Tile'

/*
 * Paper Hills (/hills; it used to be Ops’ Tower, and still is in the code and the saved climbs): ten
 * guardians on ten hills, with Ops on the last (see tower/HillsMap.tsx). You wait below your hill: tap
 * Play to take it on, or tap anyone to see who they are.
 */

export function HillsPage() {
  const climb = useClimb()
  // your character on the road (a robot if you haven't picked one)
  const look = useCrewLook()
  const me = look ?? 'bot'
  const wear = useWear()
  usePageColour('#fffaec')
  const navigate = useNavigate()
  const { play } = useSound()

  // no name yet: ask for one before the first hill (the guardians and the admin's list use it)
  const [askName, setAskName] = useState<Floor | null>(null)
  const go = (f: Floor) => {
    play('start')
    navigate(`/${gameAt(f, [0, 0])}`, { state: { tower: f.n } })
  }
  const climbHill = (f: Floor) => (load(KEYS.name)?.trim() ? go(f) : setAskName(f))

  return (
    <div className="page home hills-page">
      <TopBar
        left={
          <>
            <Link to="/" className="icon-btn" aria-label="All games"><ArrowLeft /></Link>
            <h1 className="soft-title">Paper Hills {climb?.champ && <TowerCrown size={28} />}</h1>
          </>
        }
      />
      <section className="hills-map" aria-label="The hills up to Ops">
        {climb && (
          <div className="hills-bar">
            <p>
              <b>{climb.champ ? 'Champion' : `Hill ${climb.at} of ${TOP}`}</b>
              <small>{seasonName(climb.s)} · {seasonDaysLeft(climb.s)} days left</small>
            </p>
            <Hearts n={climb.hearts} size={24} />
          </div>
        )}
        {climb ? <HillsMap floors={floorsFor(climb.s)} climb={climb} me={me} wear={look ? wear : undefined} onPlay={climbHill} /> : <p className="hills-loading">Loading your climb…</p>}
      </section>
      {askName &&
        createPortal(
          <NameSheet
            onDone={() => {
              setAskName(null)
              go(askName)
            }}
            onClose={() => setAskName(null)}
          />,
          document.body,
        )}

      <main className="hills-how">
        <section className="soft-notes" aria-label="How Paper Hills works">
          <h2>How it works</h2>
          <ul>
            <li><b>Climb the hills</b>Beat each guardian at their own game to move on. Tap anyone to see who they are.</li>
            <li><b>Three hearts</b>Losing or leaving a hill costs one. A draw costs nothing.</li>
            <li><b>Camps</b>Hills 4 and 7 have a camp that fills your hearts up. Run out and you drop back to the last one.</li>
            <li><b>Twists</b>On a clock hill, run out of time and a random move is played for you. Some guardians fire their Ultimate when they score.</li>
            <li><b>Beat Ops</b>Win two of her three games to be champion for the month, and get a crown that can’t be bought.</li>
            <li><b>Chips</b>Each hill pays the first time you clear it. Every month brings a new climb and new guardians.</li>
          </ul>
        </section>
      </main>
    </div>
  )
}

/** Your name, asked once before your first hill. */
function NameSheet({ onDone, onClose }: { onDone: () => void; onClose: () => void }) {
  const [name, setName] = useState('')
  const [err, setErr] = useState(false)
  const { play } = useSound()
  const submit = (e: FormEvent) => {
    e.preventDefault()
    const clean = name.trim().slice(0, 16)
    if (!clean) {
      setErr(true)
      play('error')
      return
    }
    save(KEYS.name, clean)
    touchProfile()
    onDone()
  }
  return (
    <div className="home tm-sheet-wrap" onClick={onClose}>
      <form className="tm-sheet tm-sheet--name" role="dialog" aria-label="Your name" onSubmit={submit} onClick={(e) => e.stopPropagation()}>
        <h2 className="tm-sheet__title">What do we call you?</h2>
        <p className="tm-sheet__line">The guardians want to know who’s coming for them.</p>
        <input
          className="tm-name"
          value={name}
          onChange={(e) => {
            setErr(false)
            setName(e.target.value)
          }}
          placeholder="Your name"
          maxLength={16}
          autoFocus
          autoComplete="nickname"
          aria-label="Your name"
        />
        {err && (
          <p className="lobby__error error-text" role="alert">
            Add your name first.
          </p>
        )}
        <button type="submit" className="soft-go">
          Start climbing
        </button>
      </form>
    </div>
  )
}

/** The homepage tile: your hill and hearts, and who's waiting for you there. */
export function HillsTile({ onTap }: { onTap: () => void }) {
  const climb = useClimb()
  if (!climb) return null
  const f = floorsFor(climb.s).find((x) => x.n === climb.at)
  return (
    <Tile to="/hills" kind="hills" title="Paper Hills" line={climb.champ ? 'Champion!' : <><Hearts n={climb.hearts} size={12} /> Hill {climb.at}</>}
      label={climb.champ ? 'Paper Hills: you’re the champion this season' : `Paper Hills: hill ${climb.at}, ${climb.hearts} hearts, ${f?.guardianName} is waiting`} onTap={onTap}
      art={<><svg className="home-tile__hill" viewBox="0 0 120 60"><path d="M0 60L22 34L52 22L80 34L120 12V60Z" fill="#c06a9c" /><path d="M0 60L30 48L70 30L120 38V60Z" fill="#f29f66" /></svg><PaperHead who={PAPER[climb.champ ? 'screen' : f?.guardian ?? 'screen']} mood={climb.champ ? 'salty' : 'smug'} size={54} /></>} />
  )
}
