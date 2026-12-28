import { useState, type ReactNode } from 'react'
import { useNavigate } from 'react-router-dom'
import type { MatchExit, Me } from '../lobby/Lobby'
import { stillIn, type Room } from '../lobby/rooms'
import { useCupMatch } from './cup'
import { Stage } from './EndScene'
import { useWatching } from './session'
import { useSoftPage } from './stage'
import { stakeResult } from './stakes'
import type { Seated } from './types'

interface Props {
  room: Room
  me: Me
  seats: (Seated | null)[]
  exit: MatchExit
  /** the players' ScoreCards; on the stage here they turn into the players themselves */
  scoreboard: ReactNode
}

/** Shown to whoever is left when a match is abandoned mid-way (someone left or dropped out). */
export function MatchEnded({ room, me, seats, exit, scoreboard }: Props) {
  const navigate = useNavigate()
  const leaver = seats.find((p) => p?.id === room.leftBy) ?? null
  const iLeft = room.leftBy === me.id
  const dropped = room.endReason === 'disconnected'
  const watching = useWatching()
  const cup = useCupMatch()
  // in a staked match, whoever pressed Leave owes whoever's left (a dropped connection voids it)
  const [stakes] = useState(() => stakeResult(room, stillIn(room).filter((p) => p.id !== room.leftBy).map((p) => ({ id: p.id, score: 0 })), me.id, 'A lost connection doesn’t count, so the stake is off'))
  const title = iLeft
    ? dropped ? 'You lost connection' : 'You left'
    : `${leaver?.name ?? 'Your opponent'} ${dropped ? 'dropped out' : 'left'}`
  const sub = iLeft
    ? 'The match ended while you were away.'
    : dropped
      ? 'They lost connection and didn’t make it back, so the match is over.'
      : 'They left the match, so it’s over.'

  // whoever isn't here any more is only a shadow; if it was me, everybody's still standing
  const here = new Set(stillIn(room).map((p) => p.id))
  const gone = iLeft ? [] : seats.flatMap((p) => (p && (p.id === room.leftBy || !here.has(p.id)) ? [p.id] : []))
  useSoftPage()

  return (
    <main className="end screen-in">
      <Stage
        game={room.game}
        note="Match over"
        title={title}
        line={sub}
        info={{ winner: -1, cut: { gone, how: dropped ? 'dropped' : 'left' } }}
        prop={dropped && seats.filter(Boolean).length === 2 && <SnappedString />}
      >
        {scoreboard}
      </Stage>
      <div className="end-do">
        {stakes && (
          <ul className="mt-stakes" aria-label="Stakes">
            {stakes.map((line) => (
              <li key={line}>{line}</li>
            ))}
          </ul>
        )}
        <div className="end-go">
          {cup ? <button type="button" className="soft-go" onClick={cup.back}>Back to the cup</button> : <>
          <button type="button" className="soft-go" onClick={exit.now}>
            {watching ? 'Stop watching' : 'New room'}
          </button>
          {/* leave first so the finished room is cleaned up, then go home */}
          <button
            type="button"
            className="lb-soft lb-soft--big"
            onClick={() => {
              exit.now()
              navigate('/')
            }}
          >
            All games
          </button>
          </>}
        </div>
      </div>
    </main>
  )
}

/** what they were talking through: two paper cups on a string, and the string has snapped */
function SnappedString() {
  const cup = <><path d="M-15-17L15-13V13L-15 17Z" fill="#fffaf0" /><path d="M-15 2L15 1V13L-15 17Z" fill="#e6d6b4" /><path d="M-15-17L-20-14V14L-15 17Z" fill="#c9b48a" /></>
  return (
    <svg className="end-string" viewBox="0 0 200 110" aria-hidden="true" fill="none" stroke="#1c1512" strokeWidth="3" strokeLinecap="round">
      <path className="end-string__l" d="M44 34C62 40 66 62 78 66S88 82 82 90" />
      <path className="end-string__r" d="M156 34C140 42 136 60 124 64S112 84 120 92" />
      <g stroke="none"><g transform="translate(30 32)">{cup}</g><g transform="translate(170 32) scale(-1 1)">{cup}</g></g>
      <g className="end-string__snap" stroke="#e8432a" strokeWidth="4"><path d="M100 22V6M86 28L76 16M114 28L124 16" /></g>
    </svg>
  )
}
