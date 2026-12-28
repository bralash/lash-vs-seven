import type { ReactNode } from 'react'
import { Splat } from './Throws'
import { ULTS, ultOf } from './Ultimates'
import type { Seated } from './types'
import type { useCardFace } from './useCardFace'

/**
 * The part of a paper figure you can touch, laid over their head: tap to throw something at them or fire
 * your ultimate, hold your own to taunt. What's thrown lands here too. `box` is the character's headBox.
 */
export function HeadSpot({ p, face, box, active, className }: { p: Seated; face: ReturnType<typeof useCardFace>; box: string; /** whose go it is, on a shared phone */ active?: boolean; className: string }): ReactNode {
  const { look = 'bot', wear, ult, hit, taunt, onTap } = face
  const [x, y, w, h] = box.split(' ').map(Number)
  return (
    <div
      className={className}
      style={{ left: `${x / 3}%`, top: `${y / 3.6}%`, width: `${w / 3}%`, height: `${h / 3.6}%` }}
      data-ops-face={p.id}
      data-ops-look={look}
      data-ops-wear={wear.join(',') || undefined}
      data-ops-name={p.name}
      data-ops-turn={active || undefined}
      data-ops-paper=""
      {...taunt?.hold}
    >
      {ult?.fire && !taunt?.pick ? (
        <button type="button" onClick={ult.fire} aria-label={`Fire ${ULTS[ultOf(look, ult.second)].name}`} />
      ) : (
        onTap && <button type="button" onClick={onTap} aria-label={taunt?.pick ? `Send your character to ${p.name}` : `Throw something at ${p.name}`} />
      )}
      {hit && <Splat key={hit.n} hit={hit} />}
    </div>
  )
}
