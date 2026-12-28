import { useEffect, useRef } from 'react'
import { PAPER } from '../../components/crew/paper'
import type { Look } from '../../components/crew/paper/faces'
import { PaperHead } from '../../components/crew/paper/kit'
import { imageOf } from '../../lib/svgImage'
import { usePlayerLook, usePlayerWear } from '../looks'
import type { Seated } from '../types'
import type { Costume, Face } from './figure'

const MOODS: [Face, Look][] = [['back', 'idle'], ['idle', 'idle'], ['win', 'win'], ['sulk', 'sulk'], ['ouch', 'ouch'], ['shock', 'shock']]

/**
 * Dresses the two players of a 3D place as the characters they picked: the scene's `dress` gets each one's colours
 * and faces, again whenever they change. Put what this returns anywhere on the page (nobody sees it: the heads are
 * drawn from there).
 */
export function useCostumes(players: readonly [Seated | null, Seated | null], scene: { dress(side: 0 | 1, on: Costume): void } | null) {
  const looks = [usePlayerLook(players[0]?.id) ?? 'bot', usePlayerLook(players[1]?.id) ?? 'bot'] as const
  const wears = [usePlayerWear(players[0]?.id), usePlayerWear(players[1]?.id)] as const
  const faces = useRef<HTMLDivElement>(null)
  const drawn = JSON.stringify([looks, wears])
  useEffect(() => {
    if (!scene) return
    let alive = true
    for (const s of [0, 1] as const) {
      const svgs = [...(faces.current?.querySelectorAll<SVGSVGElement>(`[data-side="${s}"] svg.crew-face`) ?? [])]
      Promise.all(svgs.map((svg) => imageOf(svg))).then(
        (all) => {
          if (alive) scene.dress(s, { shades: PAPER[looks[s]].shades, hand: PAPER[looks[s]].hand?.[0], heads: Object.fromEntries(MOODS.map(([f], i) => [f, all[i]])) as Costume['heads'] })
        },
        () => {},
      )
    }
    return () => void (alive = false)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [scene, drawn])
  return (
    <div ref={faces} className="crew3d-faces" aria-hidden="true">
      {([0, 1] as const).map((s) => (
        <div key={s} data-side={s}>
          {MOODS.map(([f, mood]) => (
            <span key={f} data-face={f}><PaperHead who={PAPER[looks[s]]} wear={wears[s]} mood={mood} size={64} /></span>
          ))}
        </div>
      ))}
    </div>
  )
}
