import type { OpsMood } from '../components/OpsFace'
import { usePlayerFlair } from './flair'
import { usePlayerLook, usePlayerWear } from './looks'
import { useTaunt } from './Taunts'
import { useHit, useThrowAt } from './Throws'
import { FIRE_MOOD, useStruck, useUlt } from './Ultimates'
import type { Seated } from './types'

/** Everything a player's face can be up to, on their score card or on the stage at the end. */
export function useCardFace(p: Seated | null, active: boolean) {
  const look = usePlayerLook(p?.id)
  const wear = usePlayerWear(p?.id)
  const throwAt = useThrowAt(p?.id, active)
  const ult = useUlt(p?.id)
  const struck = useStruck(p?.id)
  const hit = useHit(p?.id) ?? struck
  const taunt = useTaunt(p?.id, active)
  const flair = usePlayerFlair(p)
  // what the face pulls whatever the score: firing its ultimate, glaring at a visitor, just hit
  const pulled: OpsMood | null = ult?.firing ? FIRE_MOOD[ult.firing] : taunt?.visitedBy ? 'angry' : hit ? 'ouch' : null
  const marks = [
    hit && `hit mt-score__ops--${hit.item}`,
    ult?.charged && 'charged',
    ult?.firing && `ult-${ult.firing}`,
    taunt?.away && 'away',
    taunt?.holding && 'holding',
    taunt?.visitedBy && 'taunted',
    // Thanops came to snap at them
    taunt?.visitedBy?.look === 'titan' && 'snapped',
    taunt?.pick && 'pick',
  ].filter(Boolean).map((m) => `mt-score__ops--${m}`).join(' ')
  return { look, wear, ult, hit, taunt, flair, pulled, marks, onTap: taunt?.pick ?? throwAt }
}
