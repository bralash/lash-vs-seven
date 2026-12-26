import type { CSSProperties, ReactNode } from 'react'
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

/** somebody standing on the game, in FaceOff */
export interface Standing {
  name: string
  look: OpsStyle
  wear?: Wear
  mood: Look
  /** not here yet: only their shadow */
  shadow?: boolean
}

/** games whose own colour is too near the block's orange get a blue one */
const BLUE_BLOCK = ['#ff9a7c', '#ff7a5c', '#e0a878', '#ffa9c8']

/** Everybody on one big block with the game's name on its front: what an invite link opens. */
export function FaceOff({ game, title, line, cast }: { game: GameMeta; title: ReactNode; line?: ReactNode; cast: Standing[] }) {
  // a long name of two words goes on two lines, so it can stay big
  const cut = game.name.length > 9 ? game.name.lastIndexOf(' ') : -1
  const words = cut > 0 ? [game.name.slice(0, cut), game.name.slice(cut + 1)] : [game.name]
  const colour = colourOf(game.slug)
  return (
    <section className={`lb-duo${cast.length > 2 ? ' lb-duo--many' : ''}`} style={{ background: colour }}>
      <div className="lb-duo__say">
        <h1>{title}</h1>
        {line && <p>{line}</p>}
      </div>
      <ul className="lb-duo__row" style={{ '--n': Math.max(2, cast.length) } as CSSProperties}>
        {cast.map((p, i) => (
          <li key={i} className={p.shadow ? 'lb-duo__shadow' : undefined}>
            <b>{p.name}</b>
            <Somebody look={p.look} wear={p.wear} mood={p.mood} />
          </li>
        ))}
      </ul>
      <div className={`lb-duo__block${BLUE_BLOCK.includes(colour) ? ' lb-duo__block--blue' : ''}`}>
        <span className="lb-duo__pic" style={{ background: colour }}><Picture slug={game.slug} /></span>
        <b style={{ '--len': Math.max(5, ...words.map((w) => w.length)) } as CSSProperties}>{words.map((w, i) => <span key={w}>{w}{i < words.length - 1 && ' '}</span>)}</b>
      </div>
    </section>
  )
}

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
