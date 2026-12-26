import { useState } from 'react'
import { Link } from 'react-router-dom'
import { NO_RIVAL, SET, cardProps } from '../cards/set'
import { BigCard, useMe } from '../cards/Viewer'
import { WinCard } from '../cards/WinCard'
import { ArrowLeft } from '../components/Icons'
import { TopBar } from '../components/TopBar'
import { usePageColour } from '../lib/pageColour'
import { useSound } from '../lib/sound'
import { CardFound } from '../match/CardFound'
import { CARDS_IN_ALL, foundCount, useCards, type CardState } from '../match/cards'
import '../styles/homepage.css'
import '../styles/lobby.css'
import '../cards/cards.css'

/** The album: every card there is, the ones you've found and the shadows of the ones you haven't. */
export function CardsPage() {
  const all = useCards()
  const me = useMe()
  const { play } = useSound()
  const [open, setOpen] = useState<string | null>(null)
  usePageColour('#fffaec')
  const byId = new Map(all.map((c) => [c.id, c]))
  const rivals = all.filter((c) => c.rival)
  const found = foundCount(all)
  const shown = open ? byId.get(open) : undefined

  /** one still in its packet stays a shadow here, so opening it is the first you see of it */
  const show = (c: CardState) => {
    const p = cardProps({ ...c, level: c.opened }, me)
    const packed = c.opened === 'none' && c.level !== 'none' ? { hint: ['Found!', 'It’s in its packet'], need: 1 } : {}
    return p && <WinCard key={c.id} {...p} {...packed} onOpen={() => { play('tap'); setOpen(c.id) }} />
  }
  return (
    <div className="page home cards-page">
      <TopBar
        left={
          <>
            <Link to="/" className="icon-btn" aria-label="All games"><ArrowLeft /></Link>
            <h1 className="soft-title">Cards</h1>
          </>
        }
        right={<span className="soft-chips cards-count" aria-label={`${found} of ${CARDS_IN_ALL} found`}><b>{found}</b> of {CARDS_IN_ALL}</span>}
      />
      <main>
        <CardFound />
        {SET.map(({ kind, title, how, cards }) => {
          const mine = cards.flatMap((c) => byId.get(c.id) ?? [])
          return (
            <section key={kind} className="wc-group">
              <h2>{title} <b>{mine.filter((c) => c.level !== 'none').length} of {cards.length}</b></h2>
              <p>{how}</p>
              <div className="wc-deck">{mine.map(show)}</div>
            </section>
          )
        })}
        <section className="wc-group">
          <h2>Rivals {rivals.length > 0 && <b>{rivals.length}</b>}</h2>
          <p>One for each person you play online, and it changes as you do</p>
          <div className="wc-deck">{rivals.length ? rivals.map(show) : <WinCard {...NO_RIVAL} story={[]} when="" steps={[10, 50]} n={0} need={1} level="none" />}</div>
        </section>
        <section className="soft-notes" aria-label="How cards work">
          <h2>How cards work</h2>
          <ul>
            <li><b>Paper, kente, gold</b>Keep doing what won you a card and its edge turns to kente, then gold.</li>
            <li><b>Playing Ops</b>Counts for Places, Things, Ghana and Characters. Moments and Rivals need a real person.</li>
            <li><b>Kept on this device</b>Like your rivals’ record. Clearing your browser clears them too.</li>
          </ul>
        </section>
      </main>
      {shown && <BigCard key={shown.id} c={shown} onClose={() => setOpen(null)} />}
    </div>
  )
}
