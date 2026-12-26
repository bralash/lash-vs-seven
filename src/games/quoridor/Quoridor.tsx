import { useEffect } from 'react'
import { Lobby } from '../../lobby/Lobby'
import { gameBySlug } from '../registry'
import { preloadPlot } from './Board'
import { quoridorBrain, quoridorSense } from './bot'
import { QuoridorMatch, initialQuoridorState } from './QuoridorMatch'

const game = gameBySlug('quoridor')!

export function Quoridor() {
  useEffect(preloadPlot, [])
  return (
    <Lobby
      game={game}
      option={{
        label: 'Board',
        initial: 'quick',
        choices: [
          { value: 'quick', label: 'Quick · 7×7' },
          { value: 'full', label: 'Full · 9×9' },
        ],
      }}
      bot={quoridorBrain}
      sense={quoridorSense}
      initialState={(choice) => ({ ...initialQuoridorState(choice === 'full' ? 'full' : 'quick') })}
      renderGame={(room, me, exit) => <QuoridorMatch room={room} me={me} exit={exit} />}
    />
  )
}
