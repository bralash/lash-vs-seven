// Checks the deployed Realtime Database rules for matches/ against the live project.
// Signs up three throwaway anonymous users (host, guest, stranger), walks a room through its
// lifecycle, and asserts every allowed / forbidden write. Cleans up the room and the users.
//
//   node scripts/test-rules.mjs
//
// Or against scripts/local-db.mjs, before deploying them: TEST_DB=http://localhost:9000 node scripts/test-rules.mjs
//
// Needs Anonymous sign-in enabled in Firebase Auth.

const API_KEY = 'AIzaSyByYiN4eBZtRSTwaB3H64djW_lXpifVaqY'
const DB = process.env.TEST_DB ?? 'https://lash-vs-seven-default-rtdb.firebaseio.com'
const SIGN_IN = process.env.TEST_DB ? `${process.env.TEST_DB}/` : 'https://'
const GAME = 'wordhunt'
const CODE = 'QZQZ'
const ROOM = `matches/${GAME}/${CODE}`

async function anon() {
  const r = await fetch(`${SIGN_IN}identitytoolkit.googleapis.com/v1/accounts:signUp?key=${API_KEY}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ returnSecureToken: true }),
  })
  const j = await r.json()
  if (j.error) throw new Error(`anonymous sign-up failed: ${j.error.message}`)
  return { uid: j.localId, token: j.idToken }
}

async function dropUser(u) {
  await fetch(`${SIGN_IN}identitytoolkit.googleapis.com/v1/accounts:delete?key=${API_KEY}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ idToken: u.token }),
  })
}

const SERVER_TS = { '.sv': 'timestamp' }

async function call(user, method, path, body, params = '') {
  const auth = user ? `auth=${user.token}` : ''
  const qs = [auth, params].filter(Boolean).join('&')
  const r = await fetch(`${DB}/${path}.json${qs ? `?${qs}` : ''}`, {
    method,
    body: body === undefined ? undefined : JSON.stringify(body),
  })
  return r.ok
}

let pass = 0
let fail = 0
async function expect(label, allowed, attempt) {
  const ok = await attempt
  const good = ok === allowed
  good ? pass++ : fail++
  console.log(`${good ? 'ok  ' : 'FAIL'}  ${allowed ? 'allow' : 'deny '}  ${label}${good ? '' : `  (got ${ok ? 'allowed' : 'denied'})`}`)
}

const [host, guest, stranger, third] = await Promise.all([anon(), anon(), anon(), anon()])
const H = host.uid
const G = guest.uid
const T = third.uid
// a drawn cup can't be deleted for a day, so each run makes its own
const CUPCODE = `QZ${Array.from({ length: 2 }, () => String.fromCharCode(65 + Math.floor(Math.random() * 26))).join('')}`
const CUP = `cups/${CUPCODE}`
const CROOM = `matches/football/${CUPCODE}` // a match in the cup
const MROOM = `matches/spar/QZQX` // a room for up to three

try {
  await call(host, 'DELETE', ROOM) // leftovers from an aborted run

  // ── create / join ────────────────────────────────────────────────────
  await expect('signed-out visitor reads a room', false, call(null, 'GET', ROOM))
  await expect('stranger creates a room claiming to be someone else', false,
    call(stranger, 'PUT', ROOM, { game: GAME, code: CODE, status: 'waiting', hostId: H, createdAt: SERVER_TS, seats: { s0: H } }))
  await expect('host creates the room', true,
    call(host, 'PUT', ROOM, {
      game: GAME, code: CODE, status: 'waiting', hostId: H, createdAt: SERVER_TS,
      seats: { s0: H }, players: { [H]: { name: 'Lash', seat: 0, online: true, joinedAt: SERVER_TS } },
    }))
  await expect('host adds a junk field to the room', false, call(host, 'PUT', `${ROOM}/junk`, 1))
  await expect('stranger reads the room (has the code)', true, call(stranger, 'GET', ROOM))
  await expect('guest takes the empty seat', true, call(guest, 'PUT', `${ROOM}/seats/s1`, G))
  await expect('stranger steals the taken seat', false, call(stranger, 'PUT', `${ROOM}/seats/s1`, stranger.uid))
  await expect('stranger takes a third seat in a two-seat room', false, call(stranger, 'PUT', `${ROOM}/seats/s2`, stranger.uid))
  await expect('guest writes their own player entry', true,
    call(guest, 'PUT', `${ROOM}/players/${G}`, { name: 'Seven', seat: 1, online: true, joinedAt: SERVER_TS }))
  await expect('stranger adds themselves as a player', false,
    call(stranger, 'PUT', `${ROOM}/players/${stranger.uid}`, { name: 'Sneak', seat: 1, online: true }))
  await expect('guest renames the host', false, call(guest, 'PATCH', `${ROOM}/players/${H}`, { name: 'LOL' }))
  await expect('guest uses a 40-character name', false, call(guest, 'PATCH', `${ROOM}/players/${G}`, { name: 'x'.repeat(40) }))
  await expect('guest wears a crown and a kente scarf', true, call(guest, 'PATCH', `${ROOM}/players/${G}`, { look: 'bot', wear: 'crown,kente' }))
  await expect('guest wears Anansops without owning him', false, call(guest, 'PATCH', `${ROOM}/players/${G}`, { look: 'anansi' }))
  await expect('guest wears Trotrops without owning him', false, call(guest, 'PATCH', `${ROOM}/players/${G}`, { look: 'trotro' }))
  await expect('guest wears Batops without owning him', false, call(guest, 'PATCH', `${ROOM}/players/${G}`, { look: 'bat' }))
  await expect('guest wears Yaa Asantewops without owning her', false, call(guest, 'PATCH', `${ROOM}/players/${G}`, { look: 'queen' }))
  await expect('guest wears Addo D without owning him', false, call(guest, 'PATCH', `${ROOM}/players/${G}`, { look: 'addo' }))
  await expect('guest wears GOAT without owning him', false, call(guest, 'PATCH', `${ROOM}/players/${G}`, { look: 'goat' }))
  await expect('guest wears four things', false, call(guest, 'PATCH', `${ROOM}/players/${G}`, { wear: 'crown,kente,gold,tux' }))
  await expect('guest wears something odd', false, call(guest, 'PATCH', `${ROOM}/players/${G}`, { wear: '<script>' }))
  // buying: the chips must drop by exactly the item's price, one item per write, named in `bought`
  await expect('guest has 500 chips', true, call(guest, 'PUT', `wallets/${G}`, { chips: 500 }))
  await expect('guest buys a snapback for 200', true, call(guest, 'PUT', `wallets/${G}`, { chips: 300, bought: 'snapback', owned: { snapback: true } }))
  await expect('guest takes a crown without paying', false, call(guest, 'PUT', `wallets/${G}`, { chips: 300, bought: 'crown', owned: { snapback: true, crown: true } }))
  await expect('guest takes a crown without saying so', false, call(guest, 'PATCH', `wallets/${G}/owned`, { crown: true }))
  await expect('guest pays 100 for a 500 jersey', false, call(guest, 'PUT', `wallets/${G}`, { chips: 200, bought: 'jersey', owned: { snapback: true, jersey: true } }))
  await expect('guest pays for a kufi and slips in the Ghana pack', false, call(guest, 'PUT', `wallets/${G}`, { chips: 100, bought: 'kufi', owned: { snapback: true, kufi: true, ghana: true } }))
  await expect('guest buys a slipper for 250', true, call(guest, 'PUT', `wallets/${G}`, { chips: 50, bought: 'slipper', owned: { snapback: true, slipper: true } }))
  await expect('guest takes the Face pack free', false, call(guest, 'PATCH', `wallets/${G}/owned`, { faces: true }))
  await expect('guest takes Anansops free', false, call(guest, 'PATCH', `wallets/${G}/owned`, { anansi: true }))
  await expect('guest keeps Kratops they wore before the sale (that week is over)', false, call(guest, 'PATCH', `wallets/${G}/owned`, { warrior: true }))
  await expect('guest wears Bot (free)', true, call(guest, 'PATCH', `${ROOM}/players/${G}`, { look: 'bot' }))
  await expect('guest gets 500 chips', true, call(guest, 'PUT', `wallets/${G}`, { chips: 550, owned: { snapback: true, slipper: true } }))
  await expect('guest buys the Face pack at its old 400', false, call(guest, 'PUT', `wallets/${G}`, { chips: 150, bought: 'faces', owned: { snapback: true, slipper: true, faces: true } }))
  await expect('guest buys the Face pack for 200', true, call(guest, 'PUT', `wallets/${G}`, { chips: 350, bought: 'faces', owned: { snapback: true, slipper: true, faces: true } }))
  await expect('guest is back to 550 chips', true, call(guest, 'PUT', `wallets/${G}`, { chips: 550, owned: { snapback: true, slipper: true } }))
  await expect('guest wears Anansops once bought', true, call(guest, 'PUT', `wallets/${G}`, { chips: 50, bought: 'anansi', owned: { snapback: true, slipper: true, anansi: true } }).then(() => call(guest, 'PATCH', `${ROOM}/players/${G}`, { look: 'anansi' })))
  await expect('guest rewrites the wallet with what they own', true, call(guest, 'PUT', `wallets/${G}`, { chips: 50, bought: 'slipper', owned: { snapback: true, slipper: true } }))
  // wins and flair (2026-10-19)
  const base = { snapback: true, slipper: true }
  await expect('guest gets 600 chips', true, call(guest, 'PUT', `wallets/${G}`, { chips: 650, owned: base }))
  await expect('guest buys a Kente frame for 150', true, call(guest, 'PUT', `wallets/${G}`, { chips: 500, bought: 'fkente', owned: { ...base, fkente: true } }))
  await expect('guest buys a title for 300', true, call(guest, 'PUT', `wallets/${G}`, { chips: 200, bought: 'tchair', owned: { ...base, fkente: true, tchair: true } }))
  await expect('guest gets 600 more', true, call(guest, 'PUT', `wallets/${G}`, { chips: 800, owned: { ...base, fkente: true, tchair: true } }))
  await expect('guest buys fireworks for 450', true, call(guest, 'PUT', `wallets/${G}`, { chips: 350, bought: 'fireworks', owned: { ...base, fkente: true, tchair: true, fireworks: true } }))
  await expect('guest pays 150 for the 600 banner', false, call(guest, 'PUT', `wallets/${G}`, { chips: 200, bought: 'banner', owned: { ...base, fkente: true, tchair: true, fireworks: true, banner: true } }))
  await expect('guest takes the gold name free', false, call(guest, 'PATCH', `wallets/${G}/owned`, { goldname: true }))
  await expect('guest shows their flair in the room', true, call(guest, 'PATCH', `${ROOM}/players/${G}`, { flair: 'fkente,tchair' }))
  await expect('guest sends flair that isn’t a list of ids', false, call(guest, 'PATCH', `${ROOM}/players/${G}`, { flair: 'FKENTE; drop' }))
  await expect('guest owns something that isn’t sold', false, call(guest, 'PUT', `wallets/${G}`, { chips: 0, owned: { cheat: true } }))
  await expect('host gives the guest a crown', false, call(host, 'PUT', `wallets/${G}/owned/crown`, true))
  await expect('guest counts a mission', true, call(guest, 'PUT', `wallets/${G}`, { chips: 0, missions: { w: 2963, n: { win3: 2 }, s: { games3: { ludo: true, uno: true } } } }))
  await expect('guest collects a mission (+60)', true, call(guest, 'PUT', `wallets/${G}`, { chips: 60, missions: { w: 2963, n: { win3: 3 }, got: { win3: true } } }))
  await expect('guest collects a mission for 500', false, call(guest, 'PUT', `wallets/${G}`, { chips: 560, missions: { w: 2963, n: { win3: 3 }, got: { win3: true, play5: true } } }))
  await expect('guest writes something odd in missions', false, call(guest, 'PATCH', `wallets/${G}/missions`, { cheat: 1 }))
  await expect('guest clears Tower floor 1 (+10)', true, call(guest, 'PUT', `wallets/${G}`, { chips: 70, tower: { s: 681, at: 2, hearts: 3, best: 2, got: { 1: true }, k: '1791656313845:1' } }))
  await expect('guest loses a heart on floor 2', true, call(guest, 'PATCH', `wallets/${G}/tower`, { hearts: 2 }))
  await expect('guest pays themselves 500 for a Tower floor', false, call(guest, 'PUT', `wallets/${G}`, { chips: 570, tower: { s: 681, at: 3, hearts: 2, best: 3, got: { 1: true, 2: true } } }))
  await expect('guest skips to floor 11', false, call(guest, 'PATCH', `wallets/${G}/tower`, { at: 11 }))
  await expect('guest gives themselves 5 hearts', false, call(guest, 'PATCH', `wallets/${G}/tower`, { hearts: 5 }))
  await expect('guest gives themselves the Tower crown', false, call(guest, 'PATCH', `wallets/${G}/owned`, { towercrown: true }))
  await expect('guest calls themselves champion without beating Ops', false, call(guest, 'PATCH', `wallets/${G}/tower`, { champ: true }))
  await expect('guest beats Ops: champion and the crown (+300)', true, call(guest, 'PUT', `wallets/${G}`, { chips: 370, owned: { towercrown: true }, tower: { s: 681, at: 10, hearts: 2, best: 10, got: { 1: true, 10: true }, champ: true } }))
  await expect('next season: the crown stays without a title', true, call(guest, 'PUT', `wallets/${G}`, { chips: 370, owned: { towercrown: true }, tower: { s: 682, at: 1, hearts: 3, best: 1 } }))
  await expect('host changes the guest\'s climb', false, call(host, 'PATCH', `wallets/${G}/tower`, { at: 9 }))
  await expect('host counts the guest\'s mission', false, call(host, 'PATCH', `wallets/${G}/missions/n`, { win3: 3 }))
  await expect('stranger deletes a waiting room', false, call(stranger, 'DELETE', ROOM))
  await expect('guest closes the host\'s waiting room', false, call(guest, 'DELETE', ROOM))

  // ── stakes in the waiting room ───────────────────────────────────────
  await expect('guest sets the stake (host only)', false, call(guest, 'PUT', `${ROOM}/stake`, { text: '₵10', format: 'winner' }))
  await expect('host sets a stake', true, call(host, 'PUT', `${ROOM}/stake`, { text: '₵10', format: 'winner' }))
  await expect('host sets a 60-character stake', false, call(host, 'PUT', `${ROOM}/stake`, { text: 'x'.repeat(60), format: 'winner' }))
  await expect('host sets an unknown format', false, call(host, 'PUT', `${ROOM}/stake`, { text: '₵10', format: 'all' }))
  await expect('guest agrees to the stake', true, call(guest, 'PUT', `${ROOM}/stakeOk/${G}`, '₵10'))
  await expect('host agrees for the guest', false, call(host, 'PUT', `${ROOM}/stakeOk/${G}`, '₵20'))
  await expect('stranger agrees in the room', false, call(stranger, 'PUT', `${ROOM}/stakeOk/${stranger.uid}`, '₵10'))
  await expect('guest wipes everyone\'s agreement', false, call(guest, 'DELETE', `${ROOM}/stakeOk`))
  await expect('host changes the stake and clears agreement', true,
    call(host, 'PATCH', ROOM, { stake: { text: '₵20', format: 'winner' }, stakeOk: null }))
  await expect('guest agrees again', true, call(guest, 'PUT', `${ROOM}/stakeOk/${G}`, '₵20'))

  // ── match ────────────────────────────────────────────────────────────
  await expect('guest starts the match (host only)', false, call(guest, 'PATCH', ROOM, { status: 'playing' }))
  await expect('host starts the match', true,
    call(host, 'PATCH', ROOM, { status: 'playing', startedAt: SERVER_TS, state: { grid: ['A'], round: 1 } }))
  {
    const started = await (await fetch(`${DB}/${ROOM}/startedAt.json?auth=${host.token}`)).json()
    await expect('host changes the stake mid-match', false, call(host, 'PUT', `${ROOM}/stake`, { text: '₵1', format: 'winner' }))
    await expect('guest agrees mid-match', false, call(guest, 'PUT', `${ROOM}/stakeOk/${G}`, '₵1'))
    await expect('host marks the guest as having left', false, call(host, 'PUT', `${ROOM}/stakeLeft/${G}`, started))
    await expect('guest marks a wrong match as left', false, call(guest, 'PUT', `${ROOM}/stakeLeft/${G}`, 12345))
    await expect('stranger marks the stake settled', false, call(stranger, 'PUT', `${ROOM}/stakeDone`, started))
    await expect('host marks a wrong match settled', false, call(host, 'PUT', `${ROOM}/stakeDone`, 12345))
    await expect('host marks the stake settled', true, call(host, 'PUT', `${ROOM}/stakeDone`, started))

    // ── the debts ledger ─────────────────────────────────────────────────
    const DEBT = `debts/${GAME}_${CODE}_${started}_${G}_${H}`
    const debt = { from: G, to: H, fromName: 'Seven', toName: 'Lash', stake: '₵20', game: GAME, code: CODE, at: SERVER_TS }
    await expect('stranger writes a debt between two others', false, call(stranger, 'PUT', DEBT, debt))
    await expect('stranger writes a debt owed to themselves', false, call(stranger, 'PUT', `debts/x_${G}`, { ...debt, to: stranger.uid }))
    await expect('host writes a debt with a junk field', false, call(host, 'PUT', DEBT, { ...debt, junk: 1 }))
    await expect('host writes the debt', true, call(host, 'PUT', DEBT, debt))
    await expect('guest overwrites the debt', false, call(guest, 'PUT', DEBT, { ...debt, stake: '₵0' }))
    await expect('guest reads the debt', true, call(guest, 'GET', DEBT))
    await expect('stranger reads the debt', false, call(stranger, 'GET', DEBT))
    const id = DEBT.slice('debts/'.length)
    await expect('host indexes the debt for the guest', true, call(host, 'PUT', `owes/${G}/${id}`, true))
    await expect('host indexes it for themselves', true, call(host, 'PUT', `owes/${H}/${id}`, true))
    await expect('stranger indexes it for themselves', false, call(stranger, 'PUT', `owes/${stranger.uid}/${id}`, true))
    await expect('host reads the guest\'s list', false, call(host, 'GET', `owes/${G}`))
    await expect('guest reads their own list', true, call(guest, 'GET', `owes/${G}`))
    await expect('host ticks paid for the guest', false, call(host, 'PUT', `${DEBT}/paid/${G}`, true))
    await expect('stranger ticks paid', false, call(stranger, 'PUT', `${DEBT}/paid/${stranger.uid}`, true))
    await expect('guest ticks they paid', true, call(guest, 'PUT', `${DEBT}/paid/${G}`, true))
    await expect('host ticks they got it', true, call(host, 'PUT', `${DEBT}/paid/${H}`, true))
    await expect('host removes the guest\'s index entry', false, call(host, 'DELETE', `owes/${G}/${id}`))
    await expect('guest tidies a settled debt from their list', true, call(guest, 'DELETE', `owes/${G}/${id}`))
    await call(host, 'DELETE', `owes/${H}/${id}`)
    // nobody can delete a debt through the rules; clean up with the CLI if needed
    globalThis.leftoverDebt = DEBT
  }
  await expect('guest records their own words', true, call(guest, 'PUT', `${ROOM}/state/found/${G}`, ['TEA']))
  await expect('guest edits the host\'s words', false, call(guest, 'PUT', `${ROOM}/state/found/${H}`, []))
  await expect('host edits the guest\'s words', false, call(host, 'PUT', `${ROOM}/state/found/${G}`, ['ZZZ']))
  await expect('host "resets" state with fake words for the guest', false,
    call(host, 'PUT', `${ROOM}/state`, { grid: ['B'], round: 2, found: { [G]: ['FAKE'] } }))
  await expect('host deals a clean rematch', true, call(host, 'PUT', `${ROOM}/state`, { grid: ['B'], round: 2 }))
  await expect('guest claims round 1', true, call(guest, 'PUT', `${ROOM}/state/solved/r0`, { by: G, word: 'TEA', at: 1 }))
  await expect('host overwrites the guest\'s round', false, call(host, 'PUT', `${ROOM}/state/solved/r0`, { by: H, word: 'TEA', at: 0 }))
  await expect('host claims a round in the guest\'s name', false, call(host, 'PUT', `${ROOM}/state/solved/r1`, { by: G, word: 'X', at: 1 }))
  await expect('guest sends a reaction', true, call(guest, 'PUT', `${ROOM}/react/${G}`, { k: 'fire', n: 1 }))
  await expect('host sends a reaction as the guest', false, call(host, 'PUT', `${ROOM}/react/${G}`, { k: 'gg', n: 2 }))
  await expect('guest sends a reaction with a junk field', false, call(guest, 'PUT', `${ROOM}/react/${G}`, { k: 'gg', n: 3, x: 1 }))
  await expect('guest sends an essay as a reaction', false, call(guest, 'PUT', `${ROOM}/react/${G}`, { k: 'x'.repeat(40), n: 4 }))
  await expect('guest throws a tomato at the host', true, call(guest, 'PUT', `${ROOM}/react/${G}`, { k: 'tomato', n: 6, at: H }))
  await expect('guest throws at someone not in the room', false, call(guest, 'PUT', `${ROOM}/react/${G}`, { k: 'rock', n: 7, at: 'nobody' }))
  const clip = { a: 'AAAA', t: 'audio/mp4', n: 1, d: 2000 }
  const VOICE = `${ROOM}/voice`
  await expect('guest sends a voice note', true, call(guest, 'PUT', `${VOICE}/${G}`, clip))
  await expect('host sends a voice note as the guest', false, call(host, 'PUT', `${VOICE}/${G}`, clip))
  await expect('guest sends a voice note that isn\'t audio', false, call(guest, 'PUT', `${VOICE}/${G}`, { ...clip, t: 'text/html' }))
  await expect('guest sends a voice note far too big', false, call(guest, 'PUT', `${VOICE}/${G}`, { ...clip, a: 'A'.repeat(160004) }))
  await expect('guest sends a voice note a minute long', false, call(guest, 'PUT', `${VOICE}/${G}`, { ...clip, d: 60000 }))
  await expect('guest sends a voice note with a junk field', false, call(guest, 'PUT', `${VOICE}/${G}`, { ...clip, x: 1 }))
  await expect('stranger sends a voice note', false, call(stranger, 'PUT', `${VOICE}/${stranger.uid}`, clip))
  await expect('guest clears everyone\'s voice notes', false, call(guest, 'DELETE', VOICE))
  await expect('guest deletes their own voice note', true, call(guest, 'DELETE', `${VOICE}/${G}`))
  await call(guest, 'PUT', `${VOICE}/${G}`, clip)
  await expect('host clears the room\'s voice notes', true, call(host, 'DELETE', VOICE))
  await expect('stranger sends a reaction', false, call(stranger, 'PUT', `${ROOM}/react/${stranger.uid}`, { k: 'lol', n: 5 }))
  await expect('stranger readies up', false, call(stranger, 'PUT', `${ROOM}/state/ready/${stranger.uid}`, true))
  await expect('stranger ends the match', false, call(stranger, 'PATCH', ROOM, { status: 'abandoned' }))
  await expect('stranger deletes a live match', false, call(stranger, 'DELETE', ROOM))

  // ── leaving ──────────────────────────────────────────────────────────
  await expect('guest leaves → match abandoned', true,
    call(guest, 'PATCH', ROOM, { status: 'abandoned', leftBy: G, endReason: 'left', endedAt: SERVER_TS }))
  await expect('host flips it back to playing', false, call(host, 'PATCH', ROOM, { status: 'playing' }))
  await expect('host rewrites who left', false, call(host, 'PATCH', ROOM, { leftBy: H }))
  await expect('stranger deletes the abandoned room', false, call(stranger, 'DELETE', ROOM))
  await expect('host (a player) deletes the abandoned room', true, call(host, 'DELETE', ROOM))

  // ── listing & stale rooms ────────────────────────────────────────────
  await expect('stranger lists every room', false, call(stranger, 'GET', `matches/${GAME}`))
  await expect('stranger lists rooms with a query', false,
    call(stranger, 'GET', `matches/${GAME}`, undefined, `orderBy="createdAt"&limitToFirst=20`))
  const OLD = `matches/${GAME}/QZQY`
  await call(host, 'PUT', OLD, {
    game: GAME, code: 'QZQY', status: 'waiting', hostId: H, createdAt: Date.now() - 2 * 86400000,
    seats: { s0: H }, players: { [H]: { name: 'Lash', seat: 0, online: false, joinedAt: 1 } },
  })
  await expect('stranger deletes a fresh waiting room', false, call(stranger, 'DELETE', ROOM))
  await expect('anyone cleans up a room over a day old', true, call(stranger, 'DELETE', OLD))

  // ── more than two: seats, carrying on after someone leaves, host handover ──
  await call(host, 'DELETE', MROOM)
  await expect('host creates a room with a silly seat count', false,
    call(host, 'PUT', MROOM, { game: 'spar', code: 'QZQX', status: 'waiting', hostId: H, createdAt: SERVER_TS, seatCount: 9, seats: { s0: H } }))
  await expect('host creates a room for three', true,
    call(host, 'PUT', MROOM, {
      game: 'spar', code: 'QZQX', status: 'waiting', hostId: H, createdAt: SERVER_TS, seatCount: 3,
      seats: { s0: H }, players: { [H]: { name: 'Lash', seat: 0, online: true, joinedAt: SERVER_TS } },
    }))
  await expect('guest takes seat 1', true, call(guest, 'PUT', `${MROOM}/seats/s1`, G))
  await expect('guest grabs seat 2 as well', false, call(guest, 'PUT', `${MROOM}/seats/s2`, G))
  await expect('third player takes seat 2', true, call(third, 'PUT', `${MROOM}/seats/s2`, T))
  await expect('stranger takes a fourth seat in a room for three', false, call(stranger, 'PUT', `${MROOM}/seats/s3`, stranger.uid))
  await expect('guest joins as a player', true, call(guest, 'PUT', `${MROOM}/players/${G}`, { name: 'Seven', seat: 1, online: true, joinedAt: SERVER_TS }))
  await expect('guest says which device they play on', true, call(guest, 'PUT', `${MROOM}/players/${G}/dev`, 'abc123def456'))
  await expect('guest’s device is something odd', false, call(guest, 'PUT', `${MROOM}/players/${G}/dev`, 'not a device!'))
  await expect('third moves the guest’s seat', false, call(third, 'PUT', `${MROOM}/players/${G}/dev`, 'abc123def456'))
  await expect('third joins claiming seat 1', false, call(third, 'PUT', `${MROOM}/players/${T}`, { name: 'Esi', seat: 1, online: true, joinedAt: SERVER_TS }))
  await expect('third joins as a player in seat 2', true, call(third, 'PUT', `${MROOM}/players/${T}`, { name: 'Esi', seat: 2, online: true, joinedAt: SERVER_TS }))
  await expect('someone marks a player out before the match', false, call(guest, 'PUT', `${MROOM}/out/${T}`, 'left'))
  await expect('host starts the match', true, call(host, 'PATCH', MROOM, { status: 'playing', startedAt: SERVER_TS, state: { live: { n: 1 } } }))
  await expect('host changes the seat count mid-match', false, call(host, 'PUT', `${MROOM}/seatCount`, 4))
  await expect('third player makes a move', true, call(third, 'PUT', `${MROOM}/state/live`, { n: 2 }))
  await expect('stranger marks someone out', false, call(stranger, 'PUT', `${MROOM}/out/${T}`, 'left'))
  await expect('guest takes over hosting while the host is in', false, call(guest, 'PUT', `${MROOM}/hostId`, G))
  await expect('host leaves; the match carries on', true, call(host, 'PATCH', MROOM, { [`out/${H}`]: 'left', [`players/${H}/online`]: false }))
  await expect('someone un-leaves the host', false, call(guest, 'PUT', `${MROOM}/out/${H}`, 'dropped'))
  await expect('out with a made-up reason', false, call(guest, 'PUT', `${MROOM}/out/${T}`, 'bored'))
  await expect('guest makes the third player the host', false, call(guest, 'PUT', `${MROOM}/hostId`, T))
  await expect('guest takes over hosting once the host is out', true, call(guest, 'PUT', `${MROOM}/hostId`, G))
  await expect('new host deals a rematch', true, call(guest, 'PATCH', MROOM, { status: 'playing', startedAt: SERVER_TS, state: { live: { n: 0 } } }))
  await expect('old host takes hosting back', false, call(host, 'PUT', `${MROOM}/hostId`, H))
  await expect('third drops out; the last one ends it', true, call(guest, 'PUT', `${MROOM}/out/${T}`, 'dropped'))
  await expect('guest ends the match', true, call(guest, 'PATCH', MROOM, { status: 'abandoned', leftBy: T, endReason: 'disconnected', endedAt: SERVER_TS }))
  await expect('a player deletes the abandoned room', true, call(third, 'DELETE', MROOM))

  // ── the Peka Cup: joining, the draw, matches, results ─────────────────
  const entry = (name, seat) => ({ name, seat, online: true, at: SERVER_TS })
  const join = (u, name, seat) => call(u, 'PATCH', CUP, { [`seats/${seat}`]: u.uid, [`players/${u.uid}`]: entry(name, seat) })
  const tie = (a, b) => ({ a, b, at: SERVER_TS })
  await expect('someone makes a cup in another name', false, call(stranger, 'PUT', CUP, { code: CUPCODE, hostId: H, createdAt: SERVER_TS, seats: { 0: H }, players: { [H]: entry('Lash', 0) } }))
  await expect('host makes a cup', true, call(host, 'PUT', CUP, { code: CUPCODE, hostId: H, createdAt: SERVER_TS, seats: { 0: H }, players: { [H]: entry('Lash', 0) } }))
  await expect('guest takes a taken place', false, join(guest, 'Seven', 0))
  await expect('guest joins', true, join(guest, 'Seven', 1))
  await expect('guest takes a second place', false, call(guest, 'PUT', `${CUP}/seats/2`, G))
  await expect('guest makes the draw', false, call(guest, 'PATCH', CUP, { slots: [G, 'ops1', H, 'ops2'], drawnAt: SERVER_TS }))
  await expect('host draws somebody who never joined', false, call(host, 'PATCH', CUP, { slots: [G, 'ops1', H, T], drawnAt: SERVER_TS }))
  await expect('third joins', true, join(third, 'Esi', 2))
  await expect('a match before the draw', false, call(host, 'PUT', `${CUP}/ties/r0m0`, tie(H, G)))
  await expect('guest closes the cup', false, call(guest, 'DELETE', CUP))
  await expect('host makes the draw', true, call(host, 'PATCH', CUP, { slots: [H, G, T, 'ops1'], drawnAt: SERVER_TS }))
  await expect('host draws again', false, call(host, 'PATCH', CUP, { slots: [G, 'ops1', H, T], drawnAt: SERVER_TS }))
  await expect('stranger joins after the draw', false, join(stranger, 'Kofi', 3))
  await expect('guest gives up their place after the draw', false, call(guest, 'PATCH', CUP, { 'seats/1': null, [`players/${G}`]: null }))
  await expect('host closes the cup after the draw', false, call(host, 'DELETE', CUP))
  await expect('stranger writes a match down', false, call(stranger, 'PUT', `${CUP}/ties/r0m0`, tie(H, G)))
  await expect('a match written down with its winner', false, call(guest, 'PUT', `${CUP}/ties/r0m0`, { ...tie(H, G), w: G, s: [0, 3], how: 'played' }))
  await expect('any player writes a match down', true, call(third, 'PUT', `${CUP}/ties/r0m0`, tie(H, G)))
  await expect('guest says they won before playing', false, call(guest, 'PATCH', `${CUP}/ties/r0m0`, { w: G, s: [0, 3], how: 'played' }))
  await expect('guest says nobody turned up, straight away', false, call(guest, 'PATCH', `${CUP}/ties/r0m0`, { w: G, s: [0, 0], how: 'toss' }))
  await call(host, 'PUT', CROOM, { game: 'football', code: CUPCODE, status: 'waiting', hostId: H, createdAt: SERVER_TS, seats: { s0: H }, players: { [H]: { name: 'Lash', seat: 0, online: true, joinedAt: SERVER_TS } } })
  await expect('guest points the match at a room that isn’t theirs', false, call(guest, 'PUT', `${CUP}/ties/r0m0/room`, CUPCODE))
  await expect('third (not in this match) sets its room', false, call(third, 'PUT', `${CUP}/ties/r0m0/room`, CUPCODE))
  await expect('host sets the match’s room', true, call(host, 'PUT', `${CUP}/ties/r0m0/room`, CUPCODE))
  await expect('host claims a no-show before three minutes', false, call(host, 'PATCH', `${CUP}/ties/r0m0`, { w: H, s: [0, 0], how: 'walk' }))
  await call(guest, 'PUT', `${CROOM}/seats/s1`, G)
  await call(guest, 'PUT', `${CROOM}/players/${G}`, { name: 'Seven', seat: 1, online: true, joinedAt: SERVER_TS })
  await call(host, 'PATCH', CROOM, { status: 'playing', startedAt: SERVER_TS, state: { live: { scores: { s0: 0, s1: 3 }, result: { winner: 1 } } } })
  await expect('host says they won a match they lost', false, call(host, 'PATCH', `${CUP}/ties/r0m0`, { w: H, s: [3, 0], how: 'played' }))
  await expect('stranger writes the result', false, call(stranger, 'PATCH', `${CUP}/ties/r0m0`, { w: G, s: [0, 3], how: 'played' }))
  await expect('third puts themself through in it', false, call(third, 'PATCH', `${CUP}/ties/r0m0`, { w: T, s: [0, 3], how: 'played' }))
  await expect('any player writes the real result', true, call(third, 'PATCH', `${CUP}/ties/r0m0`, { w: G, s: [0, 3], how: 'played' }))
  await expect('host changes the result', false, call(host, 'PATCH', `${CUP}/ties/r0m0`, { w: H, s: [3, 0], how: 'played' }))
  await expect('host deletes a match', false, call(host, 'DELETE', `${CUP}/ties/r0m0`))
  await expect('host adds a junk field to the cup', false, call(host, 'PUT', `${CUP}/junk`, 1))
  await expect('stranger with the code watches the cup', true, call(stranger, 'GET', CUP))
  await expect('stranger lists every cup', false, call(stranger, 'GET', 'cups'))

  // ── the host takes a guest out before the match ──
  const OUT = 'matches/spar/QZQW'
  const seat = (u, s) => ({ [`seats/s${s}`]: u.uid, [`players/${u.uid}`]: { name: 'P', seat: s, online: true, joinedAt: SERVER_TS } })
  const gone = (u, s) => ({ [`players/${u.uid}`]: null, [`seats/s${s}`]: null })
  await call(host, 'PUT', OUT, { game: 'spar', code: 'QZQW', status: 'waiting', hostId: H, createdAt: SERVER_TS, seatCount: 4, seats: { s0: H }, players: { [H]: { name: 'H', seat: 0, online: true, joinedAt: SERVER_TS } } })
  await call(guest, 'PATCH', OUT, seat(guest, 1))
  await call(stranger, 'PATCH', OUT, seat(stranger, 2))
  await expect('guest takes another guest out', false, call(guest, 'PATCH', OUT, gone(stranger, 2)))
  await expect('guest takes the host out', false, call(guest, 'PATCH', OUT, gone(host, 0)))
  await expect('host frees a seat but leaves the player', false, call(host, 'PUT', `${OUT}/seats/s1`, null))
  await expect('host gives a seat to someone else', false, call(host, 'PUT', `${OUT}/seats/s1`, stranger.uid))
  await expect('host renames a guest', false, call(host, 'PUT', `${OUT}/players/${G}/name`, 'X'))
  await expect('host takes a guest out', true, call(host, 'PATCH', OUT, gone(stranger, 2)))
  await expect('the one taken out comes back', true, call(stranger, 'PATCH', OUT, seat(stranger, 2)))
  await call(host, 'PATCH', OUT, { status: 'playing', startedAt: SERVER_TS })
  await expect('host takes a guest out mid-match', false, call(host, 'PATCH', OUT, gone(stranger, 2)))
  await call(host, 'PATCH', OUT, { status: 'abandoned', leftBy: H, endReason: 'left', endedAt: SERVER_TS })
  await call(host, 'DELETE', OUT)
  // (a code of its own each time: once it's drawn nobody can delete it, so the last run's is still there. Clear it by hand: firebase database:remove)
  const OUTCODE = 'QZ' + [0, 0].map(() => String.fromCharCode(65 + Math.floor(Math.random() * 26))).join('')
  const OUTCUP = 'cups/' + OUTCODE
  console.log('leaves behind', OUTCUP)
  const inCup = (u, s) => ({ [`seats/${s}`]: u.uid, [`players/${u.uid}`]: { name: 'P', seat: s, online: true, at: SERVER_TS } })
  const outCup = (u, s) => ({ [`seats/${s}`]: null, [`players/${u.uid}`]: null })
  await call(host, 'PUT', OUTCUP, { code: OUTCODE, hostId: H, createdAt: SERVER_TS, seats: { 0: H }, players: { [H]: { name: 'H', seat: 0, online: true, at: SERVER_TS } } })
  await call(guest, 'PATCH', OUTCUP, inCup(guest, 1))
  await call(stranger, 'PATCH', OUTCUP, inCup(stranger, 2))
  await expect('cup: guest takes another out', false, call(guest, 'PATCH', OUTCUP, outCup(stranger, 2)))
  await expect('cup: host takes a guest out', true, call(host, 'PATCH', OUTCUP, outCup(stranger, 2)))
  await expect('cup: they come back', true, call(stranger, 'PATCH', OUTCUP, inCup(stranger, 2)))
  await call(host, 'PATCH', OUTCUP, { slots: [H, G, stranger.uid, 'ops1'], drawnAt: SERVER_TS })
  await expect('cup: host takes a guest out after the draw', false, call(host, 'PATCH', OUTCUP, outCup(stranger, 2)))

  // ── one player on two devices: the third's wallet joins the stranger's ──
  const O = stranger.uid
  await call(third, 'PUT', `wallets/${T}`, { chips: 600, first: 1000 })
  await call(third, 'PUT', `wallets/${T}`, { chips: 350, first: 1000, bought: 'slipper', owned: { slipper: true } })
  await call(stranger, 'PUT', `wallets/${O}`, { chips: 500, first: 2000 })
  await expect('stranger was here earlier than they were', false, call(stranger, 'PUT', `wallets/${O}/first`, 1000))
  await expect('stranger says they have Google', true, call(stranger, 'PUT', `wallets/${O}/google`, true))
  await expect('stranger writes something else there', false, call(stranger, 'PUT', `wallets/${O}/google`, 'x'))
  await call(stranger, 'PUT', `wallets/${O}`, { chips: 300, first: 2000, google: true, bought: 'kufi', owned: { kufi: true } })
  const both = { chips: 650, first: 1000, google: true, bought: 'kufi', owned: { kufi: true, slipper: true }, took: T }
  const joinUp = (w = both, more = {}, who = stranger) => call(who, 'PATCH', '', { [`wallets/${who.uid}`]: w, [`wallets/${T}`]: null, [`joined/${T}/done`]: true, ...more })
  await expect('stranger reads the third’s wallet uninvited', false, call(stranger, 'GET', `wallets/${T}`))
  await expect('stranger takes the third’s wallet uninvited', false, joinUp())
  await expect('stranger says the third is joining them', false, call(stranger, 'PUT', `joined/${T}`, { to: O, at: SERVER_TS }))
  await expect('third says they’ve already joined', false, call(third, 'PUT', `joined/${T}`, { to: O, at: SERVER_TS, done: true }))
  await expect('third joins themself', false, call(third, 'PUT', `joined/${T}`, { to: T, at: SERVER_TS }))
  await expect('third says whom they’re joining', true, call(third, 'PUT', `joined/${T}`, { to: O, at: SERVER_TS }))
  await expect('stranger reads the wallet that’s coming', true, call(stranger, 'GET', `wallets/${T}`))
  await expect('guest takes it instead', false, joinUp({ chips: 350, took: T }, {}, guest))
  await expect('stranger takes a chip too many', false, joinUp({ ...both, chips: 651 }))
  await expect('stranger works from an old balance', false, joinUp({ ...both, chips: 649 }))
  await expect('stranger makes up an even earlier day', false, joinUp({ ...both, first: 500 }))
  await expect('stranger slips in a crown', false, joinUp({ ...both, owned: { ...both.owned, crown: true } }))
  await expect('stranger takes the chips and leaves the wallet there', false, call(stranger, 'PATCH', '', { [`wallets/${O}`]: both, [`joined/${T}/done`]: true }))
  await expect('stranger joins the two', true, joinUp(both, { [`kept/${O}/was/${T}`]: '{}' }))
  await expect('stranger takes it a second time', false, call(stranger, 'PUT', `wallets/${O}`, { ...both, chips: 1300 }))
  await expect('third starts a new wallet under the old id', false, call(third, 'PUT', `wallets/${T}`, { chips: 5 }))
  await expect('third joins someone else after that', false, call(third, 'PUT', `joined/${T}`, { to: G, at: SERVER_TS }))
  await expect('stranger is paid as usual afterwards', true, call(stranger, 'PUT', `wallets/${O}`, { ...both, chips: 675 }))
  await expect('guest sees that the third changed id', true, call(guest, 'GET', `joined/${T}`))
  await expect('guest lists everyone who has', false, call(guest, 'GET', 'joined'))
  await expect('stranger keeps a device’s record', true, call(stranger, 'PUT', `kept/${O}/d/abc123def456`, { r: '{}', c: '{}', at: SERVER_TS }))
  await expect('guest reads what the stranger keeps', false, call(guest, 'GET', `kept/${O}`))
  await expect('stranger keeps something odd', false, call(stranger, 'PUT', `kept/${O}/junk`, 1))
  const LIVE = { g: 'spar', at: SERVER_TS, s: '{}' }
  await expect('stranger keeps a match to carry on with', true, call(stranger, 'PUT', `kept/${O}/live/ABCD`, LIVE))
  await expect('stranger hands it to another device', true, call(stranger, 'PATCH', `kept/${O}/live/ABCD`, { to: 'abc123def456', end: '{}' }))
  await expect('guest reads the stranger’s cards', false, call(guest, 'GET', `kept/${O}/live/ABCD`))
  await expect('guest writes the stranger’s cards', false, call(guest, 'PUT', `kept/${O}/live/ABCD`, LIVE))
  await expect('stranger keeps far too much', false, call(stranger, 'PUT', `kept/${O}/live/ABCD`, { ...LIVE, s: 'x'.repeat(200001) }))
  await call(stranger, 'DELETE', `kept/${O}`)
  await call(stranger, 'DELETE', `wallets/${O}`)
} finally {
  await call(guest, 'PATCH', CROOM, { status: 'abandoned', leftBy: G, endReason: 'left', endedAt: SERVER_TS }).catch(() => {})
  await call(host, 'DELETE', CROOM).catch(() => {})
  await call(host, 'DELETE', ROOM).catch(() => {})
  await call(host, 'DELETE', `matches/${GAME}/QZQY`).catch(() => {})
  await call(host, 'DELETE', MROOM).catch(() => {})
  await call(guest, 'DELETE', `wallets/${G}`).catch(() => {})
  await Promise.all([host, guest, stranger, third].map(dropUser))
}

console.log(`\n${pass} passed, ${fail} failed`)
process.exit(fail ? 1 : 0)
