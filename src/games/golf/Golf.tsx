import { useEffect } from 'react'
import { Lobby } from '../../lobby/Lobby'
import { gameBySlug } from '../registry'
import { preloadGolf } from './Board'
import { golfBrain, golfSense } from './bot'
import { GolfMatch, initialGolfState } from './GolfMatch'

const game = gameBySlug('golf')!

export function Golf() {
  useEffect(preloadGolf, [])
  return (
    <Lobby
      game={game}
      initialState={() => ({ ...initialGolfState() })}
      bot={golfBrain}
      sense={golfSense}
      renderGame={(room, me, exit) => <GolfMatch room={room} me={me} exit={exit} />}
    />
  )
}
