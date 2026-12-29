import type { ReactNode } from 'react'
import { useSound } from '../lib/sound'
import { SoundOff, SoundOn } from './Icons'

interface Props {
  left: ReactNode
  /** extra buttons rendered before the sound toggle */
  right?: ReactNode
  /** during a match: the game's menu (match/GameMenu.tsx), which has the sound in it, in place of the sound toggle */
  menu?: ReactNode
}

export function TopBar({ left, right, menu }: Props) {
  const { muted, toggle } = useSound()
  return (
    <header className="topbar">
      <div className="topbar__side">{left}</div>
      <div className="topbar__side">
        {/* match/Spectators.tsx puts who's watching here */}
        <span id="watch-slot" className="topbar__slot" />
        {right}
        {menu ?? <button
          type="button"
          className="icon-btn"
          onClick={toggle}
          aria-label={muted ? 'Sound off' : 'Sound on'}
          aria-pressed={!muted}
        >
          {muted ? <SoundOff /> : <SoundOn />}
        </button>}
      </div>
    </header>
  )
}
