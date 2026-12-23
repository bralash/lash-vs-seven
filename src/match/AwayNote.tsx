import { useState } from 'react'
import { createPortal } from 'react-dom'
import { giveUpOn, reconnectMs, RECONNECT_MS } from './useOpponentAway'

interface Props {
  game: string
  code: string
  /** who's gone */
  who: { id: string; name: string }
  /** the seconds they have left (from useOpponentAway / useAwayPlayers) */
  secs: number
  /** with two or more still in, what happens to them instead of the match ending ("dealt out") */
  carryOn?: string | false
}

/**
 * "They disconnected" for the turn-based games: how long they have to come back and, once they've had
 * a fair chance, a way to stop waiting. That counts as their lost connection, not as you leaving, so a
 * stake is called off rather than lost.
 */
export function AwayNote({ game, code, who, secs, carryOn }: Props) {
  const [ending, setEnding] = useState(false)
  const waited = reconnectMs(game) / 1000 - secs
  const time = secs >= 60 ? `${Math.floor(secs / 60)}:${String(secs % 60).padStart(2, '0')}` : `${secs}s`
  const end = () => {
    setEnding(true)
    giveUpOn(game, code, who.id)
      .catch(() => {})
      .finally(() => setEnding(false))
  }
  // on the page itself, not in the game's layout: it's up for minutes, so it must sit in the same clear spot in every game
  return createPortal(
    <div className="mt-banner mt-away">
      <p role="status">
        <b>
          <span>{who.name}</span> offline
        </b>
        {carryOn ? `${carryOn[0].toUpperCase()}${carryOn.slice(1)}` : 'Match ends'} in {time}
      </p>
      {waited >= RECONNECT_MS / 1000 && (
        <button type="button" className="mt-away__end" onClick={end} disabled={ending}>
          {carryOn ? 'Carry on' : 'End now'}
        </button>
      )}
    </div>,
    document.body,
  )
}
