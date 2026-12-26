import type { Group } from './rules'
import { colourOf } from './ways'

const BALLS: Record<Group, number[]> = { solid: [1, 2, 3, 4, 5, 6, 7], stripe: [9, 10, 11, 12, 13, 14, 15] }

/** On a player's plate: what they're on, and a rack that fills with their balls as they go down. */
export function Rack({ group, gone, says }: { group: Group | null; gone: (n: number) => boolean; says: string }) {
  const mine = group ? BALLS[group] : []
  const potted = mine.filter(gone)
  const left = 7 - potted.length
  return (
    <span className="poolm-rack">
      <span>{group && !left ? 'On the 8' : says}</span>
      <span className="poolm-rack__row" role="img" aria-label={group ? `${potted.length} potted, ${left} left` : 'none potted yet'}>
        {Array.from({ length: 7 }, (_, k) => {
          const n = potted[k]
          return <i key={n ?? `e${k}`} className={n ? `in${n > 8 ? ' in--stripe' : ''}` : undefined} style={n ? { '--b': colourOf(n) } as never : undefined} />
        })}
      </span>
    </span>
  )
}
