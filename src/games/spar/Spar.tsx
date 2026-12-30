import { useEffect } from 'react'
import { Lobby } from '../../lobby/Lobby'
import { gameBySlug } from '../registry'
import { sparBrain, sparSense } from './bot'
import { TARGETS } from './engine'
import { sparPictures } from './howTo'
import { SparMatch, initialSparState } from './SparMatch'
import { preloadNight } from './SparTable'

const game = gameBySlug('spar')!

export function Spar() {
  useEffect(preloadNight, [])
  return (
    <Lobby
      game={game}
      option={{
        label: 'Play to',
        initial: '10',
        choices: TARGETS.map((t) => ({ value: String(t), label: `${t} points` })),
      }}
      bot={sparBrain}
      sense={sparSense}
      pictures={sparPictures}
      initialState={(choice, _all, seats) => ({ ...initialSparState(Number(choice) || 10, 1, seats) })}
      renderGame={(room, me, exit) => <SparMatch room={room} me={me} exit={exit} />}
    />
  )
}
