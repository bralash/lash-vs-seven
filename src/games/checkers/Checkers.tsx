import { useEffect } from 'react'
import { Lobby } from '../../lobby/Lobby'
import { gameBySlug } from '../registry'
import { checkersBrain, checkersSense } from './bot'
import { preloadStreet } from './Board'
import { CheckersMatch, initialCheckersState } from './CheckersMatch'

const game = gameBySlug('checkers')!

export function Checkers() {
  useEffect(preloadStreet, [])
  return (
    <Lobby
      game={game}
      bot={checkersBrain}
      sense={checkersSense}
      initialState={() => ({ ...initialCheckersState() })}
      renderGame={(room, me, exit) => <CheckersMatch room={room} me={me} exit={exit} />}
    />
  )
}
