import { useState } from 'react'
import { PaperFigure, PaperHead, type PaperCharacter } from '../../components/crew/paper/kit'
import type { Look } from '../../components/crew/paper/faces'

export const Heads = ({ all, mood }: { all: PaperCharacter[]; mood: Look }) => (
  <div className="lab-heads">
    {all.map((who) => (
      <span key={who.id}>
        <i style={{ background: who.bg }}><PaperHead who={who} mood={mood} size={42} /></i>
        <i style={{ background: who.bg }}><PaperHead who={who} mood={mood} size={26} /></i>
      </span>
    ))}
  </div>
)

const LOOKS: [Look, string][] = [
  ['idle', 'Waiting'], ['hello', 'Hello'], ['think', 'Thinking'], ['wait', 'Your turn…'], ['smug', 'Hehe'], ['gotcha', 'Gotcha'], ['win', 'Winning'], ['lucky', 'Lucky'],
  ['giggle', 'Giggling'], ['love', 'In love'], ['gg', 'Good game'], ['wow', 'Wow'], ['sorry', 'Sorry'], ['nervous', 'Nervous'], ['panic', 'Help!'], ['ouch', 'Ouch'],
  ['shock', 'Shocked'], ['draw', 'A draw'], ['pity', 'Pity'], ['unlucky', 'Unlucky'], ['lose', 'Losing'], ['sulk', 'Sulking'], ['salty', 'Salty'], ['angry', 'Angry'], ['sleep', 'Asleep'],
]
/** one character, every face the game uses; tap one to see it head to toe */
export function Faces({ all }: { all: PaperCharacter[] }) {
  const [n, setN] = useState(() => Math.max(0, all.findIndex((w) => w.id === new URLSearchParams(location.search).get('who'))))
  const [look, setLook] = useState<Look>('hello')
  const who = all[n]
  return (
    <>
      <div className="lab-who">
        {all.map((w, i) => <button key={w.id} type="button" aria-label={w.name} aria-pressed={i === n} style={{ background: w.bg }} onClick={() => setN(i)}><PaperHead who={w} size={44} /></button>)}
      </div>
      <div className="lab-faces">
        <section style={{ background: who.bg }}><PaperFigure key={who.id} who={who} mood={look} /></section>
        <ul>
          {LOOKS.map(([id, name]) => <li key={id}><button type="button" aria-pressed={id === look} style={{ background: who.bg }} onClick={() => setLook(id)}><PaperHead who={who} mood={id} size={86} /><b>{name}</b></button></li>)}
        </ul>
      </div>
    </>
  )
}
