import { useEffect } from 'react'
import { Lobby } from '../../lobby/Lobby'
import { gameBySlug } from '../registry'
import { hoopsBrain, hoopsSense } from './bot'
import { preloadCourt } from './Court'
import { HoopsMatch, initialHoopsState } from './HoopsMatch'

const game = gameBySlug('hoops')!

export function Hoops() {
  useEffect(preloadCourt, [])
  return (
    <Lobby
      game={game}
      option={{
        label: 'Match',
        initial: '2',
        choices: [
          { value: '1', label: 'One game' },
          { value: '2', label: 'Best of 3' },
          { value: '3', label: 'Best of 5' },
        ],
      }}
      initialState={(choice) => ({ ...initialHoopsState(Number(choice ?? 2)) })}
      bot={hoopsBrain}
      sense={hoopsSense}
      renderGame={(room, me, exit) => <HoopsMatch room={room} me={me} exit={exit} />}
    />
  )
}
