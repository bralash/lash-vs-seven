import type { ReactNode } from 'react'
import { PAPER } from '../components/crew/paper'
import type { Look } from '../components/crew/paper/faces'
import { PaperFigure } from '../components/crew/paper/kit'
import { useWear, type Wear } from '../components/faces/wardrobe'
import { useCrewLook, type OpsStyle } from '../components/OpsFace'
import type { GameMeta } from '../games/registry'
import { ICONS } from '../pages/home/icons'
import '../styles/homepage.css'
import '../styles/lobby.css'

/*
 * What every game's lobby is built from: a panel in the game's own colour with paper characters
 * standing in it, and the message screens (room closed, can't connect…).
 */

/** you, as you're dressed */
export function useMyself(): { look: OpsStyle; wear?: Wear } {
  const look = useCrewLook()
  const wear = useWear()
  return { look: look ?? 'bot', wear: look ? wear : undefined }
}

const colourOf = (slug: string) => ICONS[slug]?.bg ?? '#fff0c4'

export function Panel({ game, kind, children }: { game: GameMeta; /** 'say': words on the left, somebody on the right. 'room': everybody in a row */ kind: 'say' | 'room'; children: ReactNode }) {
  return <section className={`lb-top lb-top--${kind}`} style={{ background: colourOf(game.slug) }}>{children}</section>
}

/** the game's little picture, straight on its colour */
export const Picture = ({ slug }: { slug: string }) => (
  <svg className="lb-pic" viewBox="0 0 48 48" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{ICONS[slug]?.art}</svg>
)

export const Somebody = ({ look, wear, mood }: { look: OpsStyle; wear?: Wear; mood: Look }) => (
  <span className="lb-who" aria-hidden="true"><PaperFigure who={PAPER[look]} wear={wear} mood={mood} plain /></span>
)

/** A message with somebody pulling the right face about it, and what to do next. */
export function Note({ title, children, mood, look, actions }: { title: string; children?: ReactNode; mood: Look; /** whoever isn't you */ look?: OpsStyle; actions?: ReactNode }) {
  const me = useMyself()
  return (
    <main className="lb-note screen-in">
      <Somebody look={look ?? me.look} wear={look ? undefined : me.wear} mood={mood} />
      <h1>{title}</h1>
      {children}
      {actions && <div className="lb-note__do">{actions}</div>}
    </main>
  )
}

/** A short wait. */
export const Wait = ({ children }: { children: ReactNode }) => <main className="lb-wait" aria-busy="true"><p>{children}</p></main>
