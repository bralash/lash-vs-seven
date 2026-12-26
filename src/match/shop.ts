/*
 * What's new in the shop (pages/Dresser.tsx). Prices live with the things themselves: OpsFace.tsx,
 * faces/wardrobe.tsx, Throws.tsx, Reactions.tsx, flair.tsx. Still planned: skins, card backs and boards
 * one game at a time (promo/store-plan.html). Chips only buy looks: nothing here helps anyone win.
 */

/**
 * When each item came into the shop (its id → the day, YYYY-MM-DD): for its first three days it wears
 * a New tag, and its shelf gets a dot, until you own it. Add a line here with every new item.
 */
export const ADDED: Record<string, string> = {
  // the Wins and Flair shelves opened
  chiprain: '2026-10-19',
  akwaaba: '2026-10-19',
  fireworks: '2026-10-19',
  banner: '2026-10-19',
  fkente: '2026-10-19',
  fflag: '2026-10-19',
  fneon: '2026-10-19',
  tchair: '2026-10-19',
  todogwu: '2026-10-19',
  tmenace: '2026-10-19',
  tboss: '2026-10-19',
  twizard: '2026-10-19',
  tnomercy: '2026-10-19',
  goldname: '2026-10-19',
  // four more throwables (move these to the day they go live)
  egg: '2026-12-26',
  tilapia: '2026-12-26',
  ball: '2026-12-26',
  fufu: '2026-12-26',
  // a new character
  goat: '2026-12-26',
}
const NEW_DAYS = 3

/** is this item still new (in its first three days in the shop) */
export function isNew(id: string, now = Date.now()) {
  const day = ADDED[id]
  if (!day) return false
  const from = new Date(`${day}T00:00:00`).getTime()
  return now >= from && now < from + NEW_DAYS * 86_400_000
}
