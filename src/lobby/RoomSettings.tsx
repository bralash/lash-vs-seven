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
  note?: string
  swatch?: string
}

const WATCHING: Pick[] = [
  { value: 'on', label: 'Can watch', note: 'Anyone with the link can watch the match' },
  { value: 'off', label: 'Off', note: 'Only the players see the match' },
]

/**
 * What the host can change in the waiting room: a tile each, showing only what's picked. A tap opens
 * the choices, so the screen stays quiet however many settings a game has.
 */
export function RoomSettings({ game, room, options, choices, onChange }: { game: GameMeta; room: Room; options: MatchOption[]; choices: string[]; onChange: (next: string[]) => void }) {
  const [open, setOpen] = useState<number | 'watch' | 'stakes' | null>(null)
  const { play } = useSound()
  const close = () => setOpen(null)
  const watch = room.noWatch ? 'off' : 'on'
  const show = (which: typeof open) => {
    play('tap')
    setOpen(which)
  }

  return (
    <>
      <div className="lb-tiles" role="group" aria-label="Match settings">
        {options.map((o, i) => {
          const now = o.choices.find((c) => c.value === choices[i])
          return (
            <Tile key={o.label} label={o.label} value={now?.short ?? now?.label ?? ''} onClick={() => show(i)}>
              {now?.swatch ? <i className="lb-swatch" style={{ background: now.swatch }} /> : <Picture slug={game.slug} />}
            </Tile>
          )
        })}
        {game.watch && (
          <Tile label="Watchers" value={WATCHING.find((w) => w.value === watch)!.label} onClick={() => show('watch')}>
            <PaperHead who={PAPER.cyclops} mood={room.noWatch ? 'sleep' : 'hello'} size={44} />
          </Tile>
        )}
        <Tile label="Playing for" value={room.stake?.text ?? 'Just for fun'} lit={!!room.stake} onClick={() => show('stakes')}>
          <ChipStack size={24} />
        </Tile>
      </div>

      {typeof open === 'number' && (
        <Choose
          title={options[open].label}
          picks={options[open].choices}
          value={choices[open]}
          onPick={(v) => onChange(choices.map((c, j) => (j === open ? v : c)))}
          onClose={close}
        />
      )}
      {open === 'watch' && (
        <Choose title="Watchers" picks={WATCHING} value={watch} onPick={(v) => setNoWatch(room.game, room.code, v === 'off').catch(() => {})} onClose={close} />
      )}
      {open === 'stakes' && <StakeEditor room={room} onClose={close} />}
    </>
  )
}

function Tile({ label, value, lit, onClick, children }: { label: string; value: string; lit?: boolean; onClick: () => void; children: ReactNode }) {
  return (
    <button type="button" className={`lb-tile${lit ? ' lb-tile--lit' : ''}`} aria-haspopup="dialog" onClick={onClick}>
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
