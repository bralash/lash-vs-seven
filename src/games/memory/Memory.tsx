import { useEffect } from 'react'
import { Lobby } from '../../lobby/Lobby'
import { gameBySlug } from '../registry'
import { memoryBrain, memorySense } from './bot'
import { preloadTailor } from './Board'
import type { Size } from './engine'
import { MemoryMatch, initialMemoryState } from './MemoryMatch'

const game = gameBySlug('memory')!

export function Memory() {
  useEffect(preloadTailor, [])
  return (
    <Lobby
      game={game}
      option={{
        label: 'Board',
        initial: '4',
        choices: [
          { value: '4', label: '4×4 · 8 pairs', short: '4×4' },
          { value: '6', label: '6×6 · 18 pairs', short: '6×6' },
        ],
      }}
      bot={memoryBrain}
      sense={memorySense}
      initialState={(choice) => ({ ...initialMemoryState(Number(choice ?? 4) as Size) })}
      renderGame={(room, me, exit) => <MemoryMatch room={room} me={me} exit={exit} />}
    />
  )
}
