import { ShareResult } from './ShareResult'
import type { CupMatch } from './cup'
import type { CardInput } from './shareCard'

interface Props {
  card: CardInput
  /** text sent alongside the share image */
  message: string
  /** the rematch button's resting label, e.g. "Play again" / "New puzzle" */
  again?: string
  oppName?: string
  imReady: boolean
  oppReady: boolean
  /** the other player left or dropped: a rematch can't happen, so the button takes you out instead */
  oppGone: boolean
  onReady: () => void
  onLeave: () => void
  /** a watcher shares the result but has no rematch to ask for */
  watching?: boolean
  /** part of a cup: back to the bracket, no rematch */
  cup?: CupMatch
}

/**
 * The one row of actions under every result: share (icon) beside the rematch button.
 * Leaving mid-series is the top bar's Leave; once the other player is gone the rematch button becomes the way out.
 */
export function ResultActions({ card, message, again = 'Play again', oppName = 'Opponent', imReady, oppReady, oppGone, onReady, onLeave, watching, cup }: Props) {
  if (cup) {
    return (
      <div className="mt-result-actions">
        <ShareResult card={card} message={message} />
        <button type="button" className="soft-go" onClick={cup.back}>Back to the cup</button>
      </div>
    )
  }
  if (watching) {
    return (
      <div className="mt-result-actions" aria-live="polite">
        <p className="mt-result-actions__note">{oppGone ? 'The match is over' : 'Stay to watch if they rematch'}</p>
        <ShareResult card={card} message={message} />
        <button type="button" className="soft-go" onClick={onLeave}>
          Stop watching
        </button>
      </div>
    )
  }
  // context goes in the note; the button keeps a short label so the row stays one line on a phone
  const note = oppGone
    ? `${oppName} left the room`
    : imReady && !oppReady
      ? `Waiting for ${oppName}…`
      : oppReady && !imReady
        ? `${oppName} wants a rematch`
        : null
  return (
    <div className="mt-result-actions" aria-live="polite">
      {note && <p className="mt-result-actions__note">{note}</p>}
      <ShareResult card={card} message={message} />
      {oppGone ? (
        <button type="button" className="soft-go" onClick={onLeave}>
          Back to lobby
        </button>
      ) : (
        <button type="button" className="soft-go" onClick={onReady} disabled={imReady}>
          {imReady ? (oppReady ? 'Dealing…' : 'Ready') : oppReady ? 'Rematch' : again}
        </button>
      )}
    </div>
  )
}
