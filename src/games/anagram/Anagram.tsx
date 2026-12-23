import { useEffect } from 'react'
import { loadDictionary } from '../../lib/dictionary'
import { preloadTiles3D } from '../../lib/tiles3d/useTiles3D'
import { Lobby } from '../../lobby/Lobby'
import { gameBySlug } from '../registry'
import { AnagramMatch, anagramSense, initialAnagramState } from './AnagramMatch'

const game = gameBySlug('anagram')!

export function Anagram() {
  // fetch the full word list and the 3D tiles while players are still in the lobby
  useEffect(() => {
    loadDictionary()
    preloadTiles3D()
  }, [])

  return (
    <Lobby
      game={game}
      initialState={() => ({ ...initialAnagramState() })}
      sense={anagramSense}
      renderGame={(room, me, exit) => <AnagramMatch room={room} me={me} exit={exit} />}
    />
  )
}
