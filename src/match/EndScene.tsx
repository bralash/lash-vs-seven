import type { MouseEventHandler, ReactNode } from 'react'
import { FeedbackButton } from '../components/Feedback'
import { gameBySlug } from '../games/registry'
import { ICONS } from '../pages/home/icons'
import { Confetti } from './Confetti'
import { RivalryLine } from './RivalryLine'
import { OnStage, useSoftPage, type StageInfo } from './stage'
import type { RivalryView } from './useRivalry'
import '../styles/homepage.css'
import '../styles/lobby.css'
import '../styles/end.css'

interface Props extends StageInfo {
  /** the game's slug: its colour is the stage's */
  game: string
  /** "You win" */
  title: ReactNode
  /** small, over the title: which match, first to what */
  note?: ReactNode
  /** under the title, when how it ended needs saying (not the score: that's on the blocks) */
  line?: ReactNode
  /** the players' ScoreCards */
  cast: ReactNode
  /** throw the confetti (or whatever win they bought) */
  party?: boolean
  rivalry?: RivalryView | null
  /** lots to read underneath: a smaller stage */
  tight?: boolean
  /** ResultActions */
  actions: ReactNode
  /** what's worth looking back at: rounds, stats, the board */
  children?: ReactNode
  onClick?: MouseEventHandler
}

/** How every match ends: the players on their blocks in the game's colour, then what it paid and what's next. */
export function EndScene({ game, title, note, line, cast, party, rivalry, tight, actions, children, onClick, ...stage }: Props) {
  useSoftPage()
  return (
    <main className={`end screen-in${tight ? ' end--tight' : ''}`} onClick={onClick}>
      {party && <Confetti />}
      <Stage game={game} title={title} note={note} line={line} info={stage}>{cast}</Stage>
      <div className="end-do">
        {/* what it paid is counted when this appears, so not before the score is */}
        {!stage.waiting && rivalry !== undefined && <RivalryLine r={rivalry} />}
        {children && <div className="end-more">{children}</div>}
        <FeedbackButton game={gameBySlug(game)?.name} className="link-btn end-feedback" />
        {actions}
      </div>
    </main>
  )
}

export function Stage({ game, title, note, line, info, children, prop }: { game: string; title: ReactNode; note?: ReactNode; line?: ReactNode; info: StageInfo; children: ReactNode; /** something lying about between them */ prop?: ReactNode }) {
  return (
    <section className={`end-stage${info.cut ? ' end-stage--cut' : ''}`} style={{ background: ICONS[game]?.bg ?? '#fff0c4' }}>
      <div className="end-say" role="status">
        {note && <p className="end-note">{note}</p>}
        <h1>{title}</h1>
        {line && <p className="end-line">{line}</p>}
      </div>
      <div className="end-row">
        <OnStage.Provider value={info}>{children}</OnStage.Provider>
        {prop}
      </div>
    </section>
  )
}
