import { Lobby } from '../../lobby/Lobby'
import { gameBySlug } from '../registry'
import { useEffect } from 'react'
import { chessBrain, chessSense } from './bot'
import { preloadBoard3D } from './board3d/useBoard3D'
import { ChessMatch, initialChessState } from './ChessMatch'

const game = gameBySlug('chess')!

export function Chess() {
  useEffect(preloadBoard3D, [])
  return (
    <Lobby
      game={game}
      bot={chessBrain}
      sense={chessSense}
      initialState={() => ({ ...initialChessState() })}
      renderGame={(room, me, exit) => <ChessMatch room={room} me={me} exit={exit} />}
    />
  )
}
