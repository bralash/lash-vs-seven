import { useEffect } from 'react'
import { Lobby } from '../../lobby/Lobby'
import { gameBySlug } from '../registry'
import { preloadHall } from './Board'
import { othelloBrain, othelloSense } from './bot'
import { OthelloMatch, initialOthelloState } from './OthelloMatch'

const game = gameBySlug('othello')!

export function Othello() {
  useEffect(preloadHall, [])
  return (
    <Lobby
      game={game}
      option={{
        label: 'Move hints',
        initial: 'on',
        choices: [
          { value: 'on', label: 'Show moves' },
          { value: 'off', label: 'No hints' },
        ],
      }}
      initialState={(choice) => ({ ...initialOthelloState(choice !== 'off') })}
      bot={othelloBrain}
      sense={othelloSense}
      renderGame={(room, me, exit) => <OthelloMatch room={room} me={me} exit={exit} />}
    />
  )
}
