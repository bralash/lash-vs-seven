import { useState } from 'react'
import { Link } from 'react-router-dom'
import { ArrowLeft } from '../../components/Icons'
import { TopBar } from '../../components/TopBar'
import { usePageColour } from '../../lib/pageColour'
import { cardProps, SET } from '../../cards/set'
import { WinCard, type Level } from '../../cards/WinCard'
import '../../styles/homepage.css'
import '../crew/crew-lab.css'
import '../../cards/cards.css'

/* Dev only (/dev/cards): the first thirty cards people could win. */

const LEVELS: [Level, string][] = [['none', 'Not found'], ['paper', 'Paper'], ['kente', 'Kente'], ['gold', 'Gold']]

const N = { none: 0, paper: 1, kente: 5, gold: 25 }

export default function CardsLab() {
  const [level, setLevel] = useState<Level>('paper')
  usePageColour('#fffaec')
  return (
    <div className="page home lab">
      <TopBar left={<><Link to="/" className="icon-btn" aria-label="All games"><ArrowLeft /></Link><h1 className="lab-title">Cards to win</h1></>} />
      <main>
        <div className="lab-tools">
          <div className="lab-row">
            {LEVELS.map(([id, name]) => <button key={id} type="button" className="home-pill" aria-pressed={id === level} onClick={() => setLevel(id)}>{name}</button>)}
          </div>
        </div>
        {SET.map(({ kind, title, how, cards }) => (
          <section key={kind} className="wc-group">
            <h2>{title} <b>{cards.length}</b></h2>
            <p>{how}</p>
            <div className="wc-deck">{cards.map((c) => <WinCard key={c.id + String(level === 'none')} {...cardProps({ id: c.id, n: N[level], need: 1, steps: [5, 25], level, opened: level, first: { at: Date.now(), who: 'Kwabena-Junior', n: 14, score: [25, 23] } }, { look: 'bot' })!} />)}</div>
          </section>
        ))}
      </main>
    </div>
  )
}
