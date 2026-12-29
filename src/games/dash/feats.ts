import type { FeatDef } from '../../match/feats'

/** Flag Dash is retired: these name what people earned in it */
export const DASH_FEATS: FeatDef[] = [
  { id: 'dash:clean', game: 'dash', name: 'Clean run', blurb: 'Reached the flag without a single restart.' },
  { id: 'dash:stars', game: 'dash', name: 'Star collector', blurb: 'Took every star in a race and reached the flag.' },
]
