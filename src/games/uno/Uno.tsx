import { useEffect } from 'react'
import { Lobby } from '../../lobby/Lobby'
import { gameBySlug } from '../registry'
import { unoBrain, unoSense } from './bot'
import { unoPictures } from './howTo'
import { UnoMatch, initialUnoState } from './UnoMatch'
import { preloadBeach } from './UnoTable'

const game = gameBySlug('uno')!

export function Uno() {
  useEffect(preloadBeach, [])
  return (
    <Lobby
      game={game}
      bot={unoBrain}
      sense={unoSense}
      pictures={unoPictures}
      initialState={(_choice, _all, seats) => ({ ...initialUnoState(1, seats) })}
      renderGame={(room, me, exit) => <UnoMatch room={room} me={me} exit={exit} />}
    />
  )
}
