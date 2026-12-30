import { useEffect } from 'react'
import { Lobby } from '../../lobby/Lobby'
import { gameBySlug } from '../registry'
import { owareBrain, owareSense } from './bot'
import { owarePictures } from './howTo'
import { preloadYard } from './Table'
import { OwareMatch, initialOwareState } from './OwareMatch'

const game = gameBySlug('oware')!

export function Oware() {
  useEffect(preloadYard, [])
  return (
    <Lobby
      game={game}
      bot={owareBrain}
      sense={owareSense}
      pictures={owarePictures}
      initialState={() => ({ ...initialOwareState() })}
      renderGame={(room, me, exit) => <OwareMatch room={room} me={me} exit={exit} />}
    />
  )
}
