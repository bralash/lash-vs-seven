import { useState } from 'react'
import { Modal } from '../components/Modal'
import { playerId } from '../lib/firebase'
import { useSound } from '../lib/sound'
import { STAKE_IDEAS, STAKE_MAX, type StakeFormat } from '../match/stakes'
import { acceptStake, seatedPlayers, setStake, type Room } from './rooms'

const FORMATS: { value: StakeFormat; label: string; blurb: string }[] = [
  { value: 'winner', label: 'Winner takes all', blurb: 'Everyone else owes the winner' },
  { value: 'last', label: 'Last place pays', blurb: 'Last place owes everyone else' },
]

/**
 * The waiting room's stakes, as everyone but the host sees them: they have to agree before the match
 * can start. The app only keeps score of who owes whom.
 */
export function StakePanel({ room }: { room: Room }) {
  const pid = playerId()
  const stake = room.stake
  const { play } = useSound()
  if (!stake || room.hostId === pid) return null
  const agreed = room.stakeOk?.[pid] === stake.text
  return (
    <div className="stake stake--guest" role="group" aria-label="Stakes">
      <span className="label">Playing for</span>
      <p className="stake__text">{stake.text}</p>
      {seatedPlayers(room).length > 2 && <p className="hint">{FORMATS.find((f) => f.value === stake.format)?.blurb}</p>}
      <p className="hint">Pressing Leave mid-match counts as a loss</p>
      <button
        type="button"
        className={`btn btn--block${agreed ? '' : ' btn--primary'}`}
        disabled={agreed}
        onClick={() => {
          play('tap')
          acceptStake(room.game, room.code, stake.text).catch(() => {})
        }}
      >
        {agreed ? '✓ You’re in' : 'I’m in'}
      </button>
    </div>
  )
}

/** The host picks what the room plays for (nothing, unless they choose something). */
export function StakeEditor({ room, onClose }: { room: Room; onClose: () => void }) {
  const stake = room.stake
  const many = seatedPlayers(room).length > 2
  const { play } = useSound()
  const [draft, setDraft] = useState(stake && !STAKE_IDEAS.includes(stake.text) ? stake.text : '')
  const [format, setFormat] = useState<StakeFormat>(stake?.format ?? 'winner')

  const save = (text: string, f = format) => {
    const clean = text.trim().slice(0, STAKE_MAX)
    if (!clean || (clean === stake?.text && f === stake.format)) return
    setStake(room.game, room.code, { text: clean, format: f }).catch(() => {})
  }
  const pick = (text: string) => {
    play('tap')
    save(text)
    onClose()
  }

  return (
    // something typed counts, however the sheet is closed
    <Modal title="Playing for" onClose={() => { save(draft); onClose() }}>
      <div className="lb-stake">
        <p>Everyone has to agree before you start.</p>
        {many && (
          <div className="lb-picks lb-picks--two" role="group" aria-label="Who pays">
            {FORMATS.map((f) => (
              <button
                key={f.value}
                type="button"
                className="lb-pick"
                aria-pressed={format === f.value}
                onClick={() => {
                  play('tap')
                  setFormat(f.value)
                  if (stake) save(stake.text, f.value)
                }}
              >
                <span>{f.label}<small>{f.blurb}</small></span>
              </button>
            ))}
          </div>
        )}
        <div className="lb-picks lb-picks--three" role="group" aria-label="Stakes">
          {STAKE_IDEAS.map((t) => (
            <button key={t} type="button" className="lb-pick" aria-pressed={stake?.text === t} onClick={() => pick(t)}><span>{t}</span></button>
          ))}
        </div>
        <form
          className="stake__field"
          onSubmit={(e) => {
            e.preventDefault()
            pick(draft)
          }}
        >
          <input
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            placeholder="Something else…"
            aria-label="Something else to play for"
            maxLength={STAKE_MAX}
            autoComplete="off"
            enterKeyHint="done"
          />
          <button type="submit" disabled={!draft.trim()}>Set</button>
        </form>
        <button
          type="button"
          className="lb-pick"
          aria-pressed={!stake}
          onClick={() => {
            play('tap')
            if (stake) setStake(room.game, room.code, null).catch(() => {})
            onClose()
          }}
        >
          <span>Just for fun</span>
        </button>
      </div>
    </Modal>
  )
}
