import { useState, type ReactNode } from 'react'
import { ChipStack } from '../components/Chip'
import { PaperHead } from '../components/crew/paper/kit'
import { Modal } from '../components/Modal'
import type { GameMeta } from '../games/registry'
import { useSound } from '../lib/sound'
import { PAPER } from '../components/crew/paper'
import type { MatchOption } from './Lobby'
import { Picture } from './parts'
import { setNoWatch, type Room } from './rooms'
import { StakeEditor } from './StakePanel'

interface Pick {
  value: string
  label: string
  /** how the tile says it, if the label is long */
  short?: string
  note?: string
  swatch?: string
}

const WATCHING: Pick[] = [
  { value: 'on', label: 'Can watch', note: 'Anyone with the link can watch the match' },
  { value: 'off', label: 'Off', note: 'Only the players see the match' },
]

/** One setting: a tile showing only what's picked. A tap opens its choices. */
export function OptionTile({ label, picks, value, onPick, children }: { label: string; picks: Pick[]; value: string; onPick: (v: string) => void; /** the little picture, unless the choice is a colour */ children: ReactNode }) {
  const [open, setOpen] = useState(false)
  const now = picks.find((p) => p.value === value)
  return (
    <>
      <Tile label={label} value={now?.short ?? now?.label ?? ''} onClick={() => setOpen(true)}>
        {now?.swatch ? <i className="lb-swatch" style={{ background: now.swatch }} /> : children}
      </Tile>
      {open && <Choose title={label} picks={picks} value={value} onPick={onPick} onClose={() => setOpen(false)} />}
    </>
  )
}

/** A game's own settings, a tile each. They go in an .lb-tiles, beside whatever else can be set there. */
export function GameTiles({ game, options, choices, onChange }: { game: GameMeta; options: MatchOption[]; choices: string[]; onChange: (next: string[]) => void }) {
  return options.map((o, i) => (
    <OptionTile key={o.label} label={o.label} picks={o.choices} value={choices[i]} onPick={(v) => onChange(choices.map((c, j) => (j === i ? v : c)))}>
      <Picture slug={game.slug} />
    </OptionTile>
  ))
}

/** What the host can change in the waiting room. It stays quiet however many settings a game has. */
export function RoomSettings({ game, room, options, choices, onChange }: { game: GameMeta; room: Room; options: MatchOption[]; choices: string[]; onChange: (next: string[]) => void }) {
  const [staking, setStaking] = useState(false)
  return (
    <div className="lb-tiles" role="group" aria-label="Match settings">
      <GameTiles game={game} options={options} choices={choices} onChange={onChange} />
      {game.watch && (
        <OptionTile label="Watchers" picks={WATCHING} value={room.noWatch ? 'off' : 'on'} onPick={(v) => setNoWatch(room.game, room.code, v === 'off').catch(() => {})}>
          <PaperHead who={PAPER.cyclops} mood={room.noWatch ? 'sleep' : 'hello'} size={44} />
        </OptionTile>
      )}
      <Tile label="Playing for" value={room.stake?.text ?? 'Just for fun'} lit={!!room.stake} onClick={() => setStaking(true)}>
        <ChipStack size={24} />
      </Tile>
      {staking && <StakeEditor room={room} onClose={() => setStaking(false)} />}
    </div>
  )
}

function Tile({ label, value, lit, onClick, children }: { label: string; value: string; lit?: boolean; onClick: () => void; children: ReactNode }) {
  const { play } = useSound()
  return (
    <button type="button" className={`lb-tile${lit ? ' lb-tile--lit' : ''}`} aria-haspopup="dialog" onClick={() => { play('tap'); onClick() }}>
      <span className="lb-tile__say"><small>{label}</small><b>{value}</b></span>
      <span className="lb-tile__art" aria-hidden="true">{children}</span>
    </button>
  )
}

/** One setting's choices, big enough to tap. Picking one closes it. */
function Choose({ title, picks, value, onPick, onClose }: { title: string; picks: Pick[]; value: string; onPick: (v: string) => void; onClose: () => void }) {
  const { play } = useSound()
  return (
    <Modal title={title} onClose={onClose}>
      <div className="lb-picks" role="group" aria-label={title}>
        {picks.map((p) => (
          <button
            key={p.value}
            type="button"
            className="lb-pick"
            aria-pressed={p.value === value}
            onClick={() => {
              play('tap')
              if (p.value !== value) onPick(p.value)
              onClose()
            }}
          >
            {p.swatch && <i className="lb-swatch" style={{ background: p.swatch }} aria-hidden="true" />}
            <span>{p.label}{p.note && <small>{p.note}</small>}</span>
          </button>
        ))}
      </div>
    </Modal>
  )
}
