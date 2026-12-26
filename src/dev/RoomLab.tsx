import { goOffline } from 'firebase/database'
import { useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { ArrowLeft } from '../components/Icons'
import { TopBar } from '../components/TopBar'
import { gameBySlug } from '../games/registry'
import { db } from '../lib/firebase'
import { Code, optionList, Seats, type MatchOption } from '../lobby/Lobby'
import { Panel } from '../lobby/parts'
import { RoomSettings } from '../lobby/RoomSettings'
import type { Room } from '../lobby/rooms'

// Dev-only: the host's waiting room with nobody real in it (route: /dev/room?game=ludo&opts=2&guest=1&stake=Waakye).
// The settings are made up (opts of them), so any game's screen can be filled; stakes and watchers don't save here.
goOffline(db)

const OPTIONS: MatchOption[] = [
  { label: 'Colours', initial: 'quick', choices: [{ value: 'quick', label: '1 colour each', short: '1 each' }, { value: 'full', label: '2 colours each (2 players)', short: '2 each' }] },
  { label: 'Player 1 plays', initial: 'yellow', choices: [['Red', '#e8291c'], ['Blue', '#2d5bff'], ['Green', '#1f9d55'], ['Yellow', '#ffd23f']].map(([label, swatch]) => ({ value: label.toLowerCase(), label, swatch })) },
]
const LONG: MatchOption = { label: 'Hints', initial: 'on', choices: [{ value: 'off', label: 'No hints' }, { value: 'on', label: 'Setter adds a hint' }] }

export default function RoomLab() {
  const [params] = useSearchParams()
  const game = gameBySlug(params.get('game') ?? 'ludo')!
  const opts = Number(params.get('opts') ?? 2)
  const options = optionList(opts === 1 ? LONG : OPTIONS.slice(0, opts))
  const [choices, setChoices] = useState(options.map((o) => o.initial))
  const pid = 'me'
  const most = game.players?.[1] ?? 2
  const stake = params.get('stake')
  const guest = params.has('guest')
  const room = {
    game: game.slug, code: 'GRKT', status: 'waiting', hostId: pid, createdAt: 0, seatCount: most,
    seats: { s0: pid, ...(guest ? { s1: 'g' } : {}) },
    players: { [pid]: { name: 'Abena', seat: 0, online: true, joinedAt: 0 }, ...(guest ? { g: { name: 'Kofi', seat: 1, online: true, joinedAt: 1 } } : {}) },
    ...(stake ? { stake: { text: stake, format: 'winner' } } : {}),
  } as Room
  return (
    <div className="page lobby home">
      <TopBar left={<button type="button" className="icon-btn" aria-label="All games"><ArrowLeft /></button>} />
      <main className="lb">
        <Panel game={game} kind="room">
          <Code code="GRKT" />
          <Seats room={room} pid={pid} fewest={2} />
          <div className="lb-share"><button type="button" className="lb-soft">Copy link</button><button type="button" className="lb-soft">Share</button></div>
        </Panel>
        <div className="lb-do">
          <RoomSettings game={game} room={room} options={options} choices={choices} onChange={setChoices} />
          <button type="button" className="soft-go lb-go lb-start" disabled={!guest}>{guest ? 'Start match' : 'Waiting for a friend'}</button>
          <button type="button" className="link-btn">Close room</button>
        </div>
      </main>
    </div>
  )
}
