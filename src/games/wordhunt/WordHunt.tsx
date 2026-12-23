import { useEffect } from 'react'
import { loadDictionary } from '../../lib/dictionary'
import { preloadTiles3D } from '../../lib/tiles3d/useTiles3D'
import { Lobby } from '../../lobby/Lobby'
import { gameBySlug } from '../registry'
import { WordHuntMatch, initialWordHuntState } from './WordHuntMatch'

const game = gameBySlug('wordhunt')!

export function WordHunt() {
  // fetch the full word list and the 3D tiles while players are still in the lobby
  useEffect(() => {
    loadDictionary()
    preloadTiles3D()
  }, [])

  return (
    <Lobby
      game={game}
      initialState={() => ({ ...initialWordHuntState() })}
      renderGame={(room, me, exit) => <WordHuntMatch room={room} me={me} exit={exit} />}
    />
  )
}
