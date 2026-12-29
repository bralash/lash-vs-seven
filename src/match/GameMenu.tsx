import { useState } from 'react'
import { Door, FullScreen, Menu, Rules, SoundOff, SoundOn } from '../components/Icons'
import { hangFrom, TopSheet, type Hang } from '../components/TopSheet'
import { useSound } from '../lib/sound'

interface Props {
  onRules?: () => void
  fullscreen?: { on: boolean; toggle: () => void }
  /** the one way out: leaving the match, or stopping watching */
  leave?: { label: string; go: () => void }
}

/** The menu at the end of the top bar during a match: everything you need once in a while, with its name. */
export function GameMenu({ onRules, fullscreen, leave }: Props) {
  const [at, setAt] = useState<Hang | null>(null)
  const { muted, toggle } = useSound()
  const close = () => setAt(null)
  const then = (go: () => void) => () => {
    close()
    go()
  }
  return (
    <>
      <button type="button" className="icon-btn" aria-label="Menu" aria-expanded={!!at} onClick={(e) => setAt(at ? null : hangFrom(e))}>
        <Menu />
      </button>
      {at && (
        <TopSheet at={at} label="Menu" onClose={close}>
          <button type="button" className="tsheet__row" role="switch" aria-checked={!muted} onClick={toggle}>
            {muted ? <SoundOff /> : <SoundOn />} Sound <small>{muted ? 'Off' : 'On'}</small>
          </button>
          {onRules && <button type="button" className="tsheet__row" onClick={then(onRules)}><Rules /> How to play</button>}
          {fullscreen && <button type="button" className="tsheet__row" onClick={then(fullscreen.toggle)}><FullScreen /> {fullscreen.on ? 'Exit full screen' : 'Full screen'}</button>}
          {leave && <button type="button" className="tsheet__row tsheet__row--leave" onClick={then(leave.go)}><Door /> {leave.label}</button>}
        </TopSheet>
      )}
    </>
  )
}
