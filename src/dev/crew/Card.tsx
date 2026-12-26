import { useState, type CSSProperties } from 'react'
import { PaperFigure, type Mood, type PaperCharacter } from '../../components/crew/paper/kit'

/* A sample of what a collectable crew card could be: tap it to turn it over. */
const ABOUT: Record<string, [title: string, line: string, fact: string]> = {
  bot: ['The Welcomer', 'Waves at everyone. Even you, after that move.', 'Throws anything'],
  cyclops: ['The Watcher', 'One eye, and it’s on your next mistake.', 'Throws anything'],
  die: ['The Chancer', 'Never nervous. Always on its toes.', 'Throws anything'],
  opstimus: ['The Leader', 'Gives a speech before every single turn.', 'Throws Energon cubes'],
  kratops: ['The Warrior', 'Two words is a long talk for him.', 'Throws his axe. It comes back'],
  thanops: ['The Titan', 'Six stones, one snap, no apologies.', 'Throws a stone'],
  spidops: ['The Hanger-On', 'Sees the whole board upside down.', 'Throws webs'],
  hulkops: ['The Boulder', 'Still in his Class 6 uniform. Don’t mention it.', 'Throws rubble'],
  ghops: ['The Quiet One', 'You won’t hear it coming.', 'Throws flashbangs'],
  anansops: ['The Trickster', 'Already knows how this story ends.', 'Throws sticky gum'],
  trotrops: ['The Mate', 'There’s always room for one more.', 'Throws small-small coins'],
  batops: ['The Detective', 'It’s kente on the inside.', 'Throws batarangs'],
  yaa: ['The Queen Mother', 'If you won’t go forward, she will.', 'Throws an Asante stool'],
  addo: ['The President', 'Reads the board, then reads you.', 'Throws textbooks'],
  goat: ['The Number 10', 'Walks for ten minutes. Then it’s over.', 'Throws golden balls'],
}

export function Card({ who, n, mood }: { who: PaperCharacter; n: number; mood: Mood }) {
  const [over, setOver] = useState(false)
  const [title, line, fact] = ABOUT[who.id]
  const [, light, mid, , deep, , ink] = who.shades
  return (
    <button type="button" className={`card${over ? ' card--over' : ''}`} onClick={() => setOver(!over)} aria-label={`${who.name}, card ${n}. Turn it over`} style={{ '--bg': who.bg, '--light': light, '--mid': mid, '--deep': deep, '--ink': ink } as CSSProperties}>
      <span className="card__in">
        <span className="card__face">
          <span className="card__top"><b>{String(n).padStart(2, '0')}</b><i>{title}</i></span>
          <PaperFigure who={who} mood={mood} />
          <span className="card__name">{who.name}</span>
          <span className="card__line">{line}</span>
          <span className="card__fact">{fact}</span>
        </span>
        <span className="card__face card__back" aria-hidden="true">
          <svg viewBox="0 0 100 140" preserveAspectRatio="none">
            <path d="M0 0H50V70Z M100 0V70H50Z M100 140H50V70Z M0 140V70H50Z" fill="var(--mid)" /><path d="M50 28L82 70L50 112L18 70Z" fill="var(--bg)" /><path d="M50 28L82 70H50Z M50 112L18 70H50Z" fill="var(--light)" />
          </svg>
          <b>LvS</b>
        </span>
      </span>
    </button>
  )
}
