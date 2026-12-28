import { useState } from 'react'
import { Close } from '../components/Icons'
import { Modal } from '../components/Modal'
import { useSound } from '../lib/sound'

/**
 * The host's way to free a place before the match: somebody joined twice, or wandered off. A small cross on them, and a
 * question first. It's not a ban: the link still lets them back in.
 */
export function TakeOut({ name, away, onOut }: { name: string; away: boolean; onOut: () => Promise<unknown> }) {
  const { play } = useSound()
  const [asking, setAsking] = useState(false)
  const [state, setState] = useState<'busy' | 'failed' | null>(null)
  const out = () => {
    play('tap')
    setState('busy')
    // when it works they go, and this with them
    onOut().catch(() => setState('failed'))
  }
  const ask = () => {
    play('tap')
    setState(null)
    setAsking(true)
  }
  return (
    <>
      <button type="button" className="lb-out" aria-label={`Take ${name} out`} aria-haspopup="dialog" onClick={ask}>
        <span><Close /></span>
      </button>
      {asking && (
        <Modal title={`Take ${name} out?`} onClose={() => setAsking(false)}>
          <p className="confirm__body">
            {state === 'failed' ? 'That didn’t work. Check your connection and try again.' : `${away ? 'They’re away right now. ' : ''}This frees their place. They can come back with the link.`}
          </p>
          <div className="confirm__actions">
            <button type="button" className="btn btn--primary" onClick={() => setAsking(false)} data-autofocus>Keep them</button>
            <button type="button" className="btn btn--danger" onClick={out} disabled={state === 'busy'}>{state === 'busy' ? 'One moment…' : 'Take them out'}</button>
          </div>
        </Modal>
      )}
    </>
  )
}
