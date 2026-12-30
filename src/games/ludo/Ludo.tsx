import { useEffect } from 'react'
import { Lobby } from '../../lobby/Lobby'
import { gameBySlug } from '../registry'
import { ludoBrain, ludoSense } from './bot'
import { ludoPictures } from './howTo'
import { COLORS, type Color } from './engine'
import { COLOR_HEX, COLOR_NAME } from './Board'
import { LudoMatch, initialLudoState } from './LudoMatch'
import { preloadBarber } from './Table'

const game = gameBySlug('ludo')!

export function Ludo() {
  useEffect(preloadBarber, [])
  return (
    <Lobby
      game={game}
      option={[
        {
          label: 'Colours',
          initial: 'quick',
          choices: [
            { value: 'quick', label: '1 colour each', short: '1 each' },
            { value: 'full', label: '2 colours each (2 players)', short: '2 each' },
          ],
        },
        {
          // player 1 takes this colour (and, with 2 colours each, the one diagonally across)
          label: 'Player 1 plays',
          initial: 'yellow',
          choices: COLORS.map((c) => ({ value: c, label: COLOR_NAME[c], swatch: COLOR_HEX[c] })),
        },
      ]}
      bot={ludoBrain}
      sense={ludoSense}
      pictures={ludoPictures}
      initialState={(_, all, seats) => ({ ...initialLudoState(all?.[0] === 'full' ? 'full' : 'quick', (all?.[1] as Color) ?? 'yellow', 1, seats) })}
      renderGame={(room, me, exit) => <LudoMatch room={room} me={me} exit={exit} />}
    />
  )
}
