import { useEffect, useRef, useState, type ReactNode } from 'react'
import type { RuleStep } from '../games/registry'
import { Modal } from './Modal'
import { PictureRules, type Pictures } from './Pictures'

/** A game's walk-through: plays above the rules and says which rule it's showing. */
export type RulesDemo = (onRule: (rule: number) => void) => ReactNode

/** `pictures`: shown first, with the written rules behind a link. */
export function HowToPlay({ rules, demo, pictures, onClose }: { rules: RuleStep[]; demo?: RulesDemo; pictures?: Pictures; onClose: () => void }) {
  const [all, setAll] = useState(!pictures)
  const [showing, setShowing] = useState<number | null>(null)
  const list = useRef<HTMLOListElement>(null)
  // keep the rule being shown in view (on phones the later rules sit below the fold)
  useEffect(() => {
    if (showing === null) return
    const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches
    list.current?.children[showing]?.scrollIntoView({ block: 'nearest', behavior: reduce ? 'auto' : 'smooth' })
  }, [showing])
  if (pictures && !all)
    return (
      <Modal title="How to play" onClose={onClose}>
        <PictureRules pictures={pictures} onDone={onClose} onAll={() => setAll(true)} />
      </Modal>
    )
  return (
    <Modal title={pictures ? 'All the rules' : 'How to play'} onClose={onClose}>
      {pictures && <button type="button" className="pics__all pics__all--back" onClick={() => setAll(false)}>Back to the pictures</button>}
      {demo && <div className="rules-demo">{demo(setShowing)}</div>}
      <ol className="steps" ref={list}>
        {rules.map((r, i) => (
          <li key={r.title} className={showing === i ? 'steps__on' : undefined}>
            <span className="num" aria-hidden="true">{i + 1}</span>
            <div>
              <h3>{r.title}</h3>
              <p>{r.body}</p>
            </div>
          </li>
        ))}
      </ol>
    </Modal>
  )
}
