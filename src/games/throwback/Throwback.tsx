import { Lobby } from '../../lobby/Lobby'
import { gameBySlug } from '../registry'
import { throwbackBrain, throwbackSense } from './bot'
import { initialNetState } from './net'
import { ThrowbackScreen } from './ThrowbackOnline'

const game = gameBySlug('throwback')!

export function Throwback() {
  return (
    <Lobby
      game={game}
      option={{
        label: 'Match',
        initial: '5',
        choices: [
          { value: '3', label: 'First to 3' },
          { value: '5', label: 'First to 5' },
          { value: '7', label: 'First to 7' },
        ],
      }}
      initialState={(choice, _all, seats) => ({ ...initialNetState(Number(choice ?? 5), 1, seats) })}
      bot={throwbackBrain}
      sense={throwbackSense}
      renderGame={(room, me, exit) => <ThrowbackScreen room={room} me={me} exit={exit} />}
    />
  )
}
