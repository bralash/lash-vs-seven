import { useState, type CSSProperties } from 'react'
import { Link } from 'react-router-dom'
import { ArrowLeft } from '../../components/Icons'
import { TopBar } from '../../components/TopBar'
import { PaperFigure, type Mood } from '../../components/crew/paper/kit'
import { PAPER, PAPER_CREW } from '../../components/crew/paper'
import { usePageColour } from '../../lib/pageColour'
import { Card } from './Card'
import { Faces, Heads } from './Heads'
import '../../styles/homepage.css'
import './crew-lab.css'

/* Dev only: the paper crew, in every mood, big and at score card size. */

const MOODS: { id: Mood; name: string }[] = [
  { id: 'idle', name: 'Normal' }, { id: 'smug', name: 'Smug' }, { id: 'shock', name: 'Shocked' }, { id: 'win', name: 'Winning' }, { id: 'sulk', name: 'Sulking' }, { id: 'ouch', name: 'Ouch' },
]

const CREW = [...PAPER_CREW, PAPER.screen]

export default function CrewLab() {
  const [mood, setMood] = useState(0)
  const [view, setView] = useState<'crew' | 'faces' | 'cards'>('faces')
  usePageColour('#fffaec')
  return (
    <div className="page home lab">
      <TopBar left={<><Link to="/" className="icon-btn" aria-label="All games"><ArrowLeft /></Link><h1 className="lab-title">Paper crew</h1></>} />
      <main>
        <div className="lab-tools">
          <div className="lab-row">
            {(['faces', 'crew', 'cards'] as const).map((v) => <button key={v} type="button" className="home-pill" aria-pressed={v === view} onClick={() => setView(v)}>{{ faces: 'Faces', crew: 'Characters', cards: 'As cards' }[v]}</button>)}
          </div>
          {view !== 'faces' && (
            <div className="home-bar lab-bar" role="group" aria-label="Mood" style={{ '--at': mood } as CSSProperties}>
              {MOODS.map((m, i) => <button key={m.id} type="button" aria-pressed={i === mood} onClick={() => setMood(i)}>{m.name}</button>)}
            </div>
          )}
        </div>
        {view === 'faces' ? <Faces all={CREW} /> : view === 'cards' ? <div className="deck">{PAPER_CREW.map((who, i) => <Card key={who.id} who={who} n={i + 1} mood={MOODS[mood].id} />)}</div> : <div className="lab-cards">
          {CREW.map((who) => (
            <section key={who.id} style={{ background: who.bg }} aria-label={who.name}>
              <h2>{who.name}</h2>
              <div className="lab-new"><PaperFigure who={who} mood={MOODS[mood].id} /></div>
            </section>
          ))}
        </div>}
        {view === 'crew' && <><h2 className="lab-sub">At score card size</h2><Heads all={CREW} mood={MOODS[mood].id} /></>}
      </main>
    </div>
  )
}
