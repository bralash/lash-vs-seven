// A stand-in for the live database and its sign-in, on this computer, for testing with several players:
// it speaks enough of Firebase's protocol for this app and enforces database.rules.json as it is on disk.
//
//   node scripts/local-db.mjs [port]          (9000)
//   VITE_LOCAL_DB=9000 npx vite --port 5180   (the app, playing against it)
//   For several phones at once a built copy is much quicker (keep it out of dist/, which gets deployed):
//   VITE_LOCAL_DB=9000 npx vite build --outDir <somewhere else>, then vite preview --outDir <there> --port 5180
//
// Every rules check against it: TEST_DB=http://localhost:9000 node scripts/test-rules.mjs
// GET /__db/<path> reads anything; PUT and PATCH write it, past the rules, for setting up a test.
// Every refused write is printed. It's a copy of Firebase's behaviour, not Firebase: check new rules
// with scripts/test-rules.mjs too, once they're deployed.
import { createHash, randomUUID } from 'node:crypto'
import { readFileSync } from 'node:fs'
import { createServer } from 'node:http'
import WebSocket from 'faye-websocket'

const PORT = Number(process.argv[2] ?? 9000)
const RULES = JSON.parse(readFileSync(new URL('../database.rules.json', import.meta.url), 'utf8')).rules
let tree = null

/* ── the tree ── */
const parts = (p) => p.split('/').filter(Boolean).map(decodeURIComponent)
const read = (t, ps) => ps.reduce((n, k) => (n && typeof n === 'object' ? (n[k] ?? null) : null), t)
const clean = (v) => {
  if (v === null || v === undefined) return null
  if (typeof v !== 'object') return v
  const out = {}
  for (const [k, c] of Object.entries(v)) {
    const x = clean(c)
    if (x !== null) out[k] = x
  }
  return Object.keys(out).length ? out : null
}
const write = (t, ps, v) => {
  if (!ps.length) return clean(v)
  const base = t && typeof t === 'object' ? { ...t } : {}
  const c = write(base[ps[0]] ?? null, ps.slice(1), v)
  if (c === null) delete base[ps[0]]
  else base[ps[0]] = c
  return Object.keys(base).length ? base : null
}
const stamp = (v, now, old) => {
  if (!v || typeof v !== 'object') return v
  if ('.sv' in v) return v['.sv'] === 'timestamp' ? now : (Number(old) || 0) + v['.sv'].increment
  return Object.fromEntries(Object.entries(v).map(([k, c]) => [k, stamp(c, now, old && typeof old === 'object' ? old[k] : null)]))
}
/** the way Firebase sends lists back */
const wire = (v) => {
  if (!v || typeof v !== 'object') return v
  const ks = Object.keys(v)
  const out = Object.fromEntries(ks.map((k) => [k, wire(v[k])]))
  const max = Math.max(...ks.map(Number))
  if (ks.every((k) => /^(0|[1-9]\d*)$/.test(k)) && max < 2 * ks.length) return Array.from({ length: max + 1 }, (_, i) => out[i] ?? null)
  return out
}
const isInt = (k) => /^(0|-?[1-9]\d*)$/.test(k) && Math.abs(Number(k)) < 2 ** 31
const byKey = (a, b) => (isInt(a) ? (isInt(b) ? a - b : -1) : isInt(b) ? 1 : a < b ? -1 : 1)
const sha = (s) => createHash('sha1').update(s).digest('base64')
const hashOf = (v) => {
  if (v === null) return ''
  if (typeof v === 'object') {
    const s = Object.keys(v).sort(byKey).map((k) => `:${k}:${hashOf(v[k])}`).join('')
    return s && sha(s)
  }
  if (typeof v !== 'number') return sha(`${typeof v}:${v}`)
  const b = Buffer.alloc(8)
  b.writeDoubleBE(v)
  return sha(`number:${b.toString('hex')}`)
}

/* ── the rules ── */
class Snap {
  constructor(t, ps) { this.t = t; this.ps = ps }
  val() { const v = read(this.t, this.ps); return v && typeof v === 'object' ? v : v }
  exists() { return this.val() !== null }
  child(p) { return new Snap(this.t, [...this.ps, ...String(p).split('/').filter(Boolean)]) }
  parent() { return new Snap(this.t, this.ps.slice(0, -1)) }
  hasChild(p) { return this.child(p).exists() }
  hasChildren(ks) { const v = this.val(); return ks ? ks.every((k) => this.hasChild(k)) : !!v && typeof v === 'object' }
  isString() { return typeof this.val() === 'string' }
  isNumber() { return typeof this.val() === 'number' }
  isBoolean() { return typeof this.val() === 'boolean' }
}
Object.assign(String.prototype, { matches(r) { return r.test(this) }, beginsWith(s) { return this.startsWith(s) }, contains(s) { return this.includes(s) } })
const compiled = new Map()
const test = (expr, ctx, vars) => {
  if (typeof expr === 'boolean') return expr
  const names = Object.keys(vars)
  const key = names.join() + expr
  if (!compiled.has(key)) compiled.set(key, new Function('auth', 'now', 'root', 'data', 'newData', ...names, `return ${expr}`))
  try {
    return compiled.get(key)(ctx.auth, ctx.now, ctx.root, ctx.data, ctx.newData, ...names.map((n) => vars[n])) === true
  } catch {
    return false
  }
}
const step = (rule, k, vars) => {
  if (!rule || typeof rule !== 'object') return [null, vars]
  if (Object.hasOwn(rule, k) && !k.startsWith('.')) return [rule[k], vars]
  const wild = Object.keys(rule).find((r) => r.startsWith('$'))
  return wild ? [rule[wild], { ...vars, [wild]: k }] : [null, vars]
}
const canRead = (auth, ps) => {
  let rule = RULES, vars = {}
  for (let i = 0; ; i++) {
    const snap = new Snap(tree, ps.slice(0, i))
    if (rule?.['.read'] !== undefined && test(rule['.read'], { auth, now: Date.now(), root: new Snap(tree, []), data: snap, newData: snap }, vars)) return true
    if (i === ps.length) return false
    ;[rule, vars] = step(rule, ps[i], vars)
  }
}
/** why this write is refused, or null */
const refused = (auth, now, next, ps) => {
  const ctx = (at) => ({ auth, now, root: new Snap(tree, []), data: new Snap(tree, at), newData: new Snap(next, at) })
  let rule = RULES, vars = {}, ok = false
  for (let i = 0; ; i++) {
    const at = ps.slice(0, i)
    if (!ok && rule?.['.write'] !== undefined) ok = test(rule['.write'], ctx(at), vars)
    if (rule?.['.validate'] !== undefined && read(next, at) !== null && !test(rule['.validate'], ctx(at), vars)) return `invalid at /${at.join('/')}`
    if (i === ps.length) break
    ;[rule, vars] = step(rule, ps[i], vars)
  }
  if (!ok) return 'no .write allows it'
  const under = (r, v, at, vs) => {
    if (!v || typeof v !== 'object') return null
    for (const k of Object.keys(v)) {
      const [r2, v2] = step(r, k, vs)
      const here = [...at, k]
      if (r2?.['.validate'] !== undefined && !test(r2['.validate'], ctx(here), v2)) return `invalid at /${here.join('/')}`
      const deep = under(r2, v[k], here, v2)
      if (deep) return deep
    }
    return null
  }
  return under(rule, read(next, ps), ps, vars)
}

/* ── phones ── */
/** Google accounts → the player each belongs to */
const google = new Map()
const phones = new Set()
const tell = (before) => {
  for (const c of phones) for (const [p, ps] of c.listening) if (JSON.stringify(read(before, ps)) !== JSON.stringify(read(tree, ps))) c.push(p, read(tree, ps))
}
const apply = (auth, writes, free) => {
  const now = Date.now()
  let next = tree
  const at = writes.map(([p, v]) => [parts(p), v])
  for (const [ps, v] of at) next = write(next, ps, stamp(v, now, read(tree, ps)))
  if (!free) for (const [ps] of at) {
    const why = refused(auth, now, next, ps)
    if (why) {
      console.log(`refused ${auth?.uid?.slice(0, 6)} /${ps.join('/')}: ${why}`)
      return false
    }
  }
  const before = tree
  tree = next
  tell(before)
  return true
}
const under = (p, d) => Object.entries(d).map(([k, v]) => [`${p}/${k}`, v])

const server = createServer((req, res) => {
  let body = ''
  req.on('data', (d) => (body += d)).on('end', () => {
    res.setHeader('Access-Control-Allow-Origin', '*')
    res.setHeader('Access-Control-Allow-Headers', '*')
    res.setHeader('Access-Control-Allow-Methods', '*')
    const send = (x) => (res.setHeader('Content-Type', 'application/json'), res.end(JSON.stringify(x)))
    const url = req.url.split('?')[0]
    if (req.method === 'OPTIONS') return res.end()
    if (url.startsWith('/__db')) {
      const p = url.slice(5)
      if (req.method === 'PUT') apply(null, [[p, JSON.parse(body)]], true)
      if (req.method === 'PATCH') apply(null, under(p, JSON.parse(body)), true)
      return send(read(tree, parts(p)))
    }
    if (url.endsWith('.json')) {
      const token = new URLSearchParams(req.url.split('?')[1]).get('auth')
      const auth = token && { uid: JSON.parse(Buffer.from(token.split('.')[1], 'base64url')).sub, token: {} }
      const p = url.slice(1, -5)
      const ok = req.method === 'GET' ? canRead(auth, parts(p)) : apply(auth, req.method === 'PATCH' ? under(p, JSON.parse(body)) : [[p, req.method === 'DELETE' ? null : JSON.parse(body)]])
      res.statusCode = ok ? 200 : 401
      return send(ok ? wire(read(tree, parts(p))) : { error: 'Permission denied' })
    }
    const tokenFor = (uid) => {
      const b = (x) => Buffer.from(JSON.stringify(x)).toString('base64url')
      const now = Math.floor(Date.now() / 1000)
      return `${b({ alg: 'none', typ: 'JWT' })}.${b({ sub: uid, user_id: uid, iat: now, exp: now + 3600, firebase: { sign_in_provider: 'anonymous' } })}.`
    }
    const uidIn = (t) => JSON.parse(Buffer.from(t.split('.')[1], 'base64url')).sub
    // "Google": the id token is {"sub", "email"} as plain JSON (the app takes it from lvs_test_google)
    if (url.endsWith('accounts:signInWithIdp')) {
      const b = JSON.parse(body)
      const idToken = new URLSearchParams(b.postBody).get('id_token')
      const who = JSON.parse(idToken)
      const has = google.get(who.sub)
      const mine = b.idToken && uidIn(b.idToken)
      const about = { providerId: 'google.com', federatedId: who.sub, rawId: who.sub, email: who.email, emailVerified: true, oauthIdToken: idToken }
      if (mine && has && has.uid !== mine) return send({ ...about, errorMessage: 'FEDERATED_USER_ID_ALREADY_LINKED' })
      const uid = has?.uid ?? mine ?? randomUUID().replaceAll('-', '').slice(0, 28)
      google.set(who.sub, { uid, ...who })
      return send({ ...about, localId: uid, idToken: tokenFor(uid), refreshToken: uid, expiresIn: '3600' })
    }
    if (url.endsWith('accounts:signUp')) {
      const uid = randomUUID().replaceAll('-', '').slice(0, 28)
      return send({ idToken: tokenFor(uid), refreshToken: uid, localId: uid, expiresIn: '3600' })
    }
    if (url.endsWith('accounts:delete')) return send({})
    if (url.endsWith('accounts:lookup')) {
      const uid = JSON.parse(Buffer.from(JSON.parse(body).idToken.split('.')[1], 'base64url')).sub
      const g = [...google.values()].find((x) => x.uid === uid)
      return send({ users: [{ localId: uid, createdAt: '1', lastLoginAt: '1', ...(g ? { email: g.email, emailVerified: true, providerUserInfo: [{ providerId: 'google.com', rawId: g.sub, federatedId: g.sub, email: g.email }] } : {}) }] })
    }
    if (url.endsWith('/token')) {
      const uid = new URLSearchParams(body).get('refresh_token')
      return send({ id_token: tokenFor(uid), access_token: tokenFor(uid), refresh_token: uid, user_id: uid, expires_in: '3600' })
    }
    res.statusCode = 404
    res.end()
  })
})
server.on('upgrade', (req, socket, head) => {
  const ws = new WebSocket(req, socket, head)
  const c = { auth: null, listening: new Map(), gone: [], push: (p, v) => out({ t: 'd', d: { a: 'd', b: { p, d: wire(v) } } }) }
  const out = (m) => {
    const s = JSON.stringify(m)
    if (s.length <= 16000) return ws.send(s)
    const bits = s.match(/[^]{1,16000}/g)
    ws.send(String(bits.length))
    bits.forEach((b) => ws.send(b))
  }
  phones.add(c)
  out({ t: 'c', d: { t: 'h', d: { ts: Date.now(), v: '5', h: `localhost:${PORT}`, s: randomUUID() } } })
  let due = 0, buf = ''
  ws.on('message', ({ data }) => {
    if (due) {
      buf += data
      if (--due) return
      data = buf
      buf = ''
    } else if (/^\d{1,6}$/.test(data)) return void (due = Number(data)) // how many pieces follow (0: still here)
    const m = JSON.parse(data)
    if (m.t !== 'd') return
    const { r, a, b } = m.d
    const say = (s, d = {}) => out({ t: 'd', d: { r, b: { s, d } } })
    const ps = b.p !== undefined ? parts(b.p) : null
    const key = ps?.join('/')
    if (a === 'auth') return (c.auth = { uid: JSON.parse(Buffer.from(b.cred.split('.')[1], 'base64url')).sub, token: {} }), say('ok', { auth: c.auth })
    if (a === 'unauth') return (c.auth = null), say('ok')
    if (a === 'q') {
      if (!canRead(c.auth, ps)) return say('permission_denied', 'Permission denied')
      c.listening.set(key, ps)
      c.push(key, read(tree, ps))
      return say('ok')
    }
    if (a === 'g') return canRead(c.auth, ps) ? say('ok', wire(read(tree, ps))) : say('permission_denied', 'Permission denied')
    if (a === 'n') return c.listening.delete(key), say('ok')
    if (a === 'p' || a === 'm') {
      if (b.h !== undefined && b.h !== hashOf(read(tree, ps))) return c.push(key, read(tree, ps)), say('datastale', 'Data is stale')
      return apply(c.auth, a === 'p' ? [[b.p, b.d]] : under(b.p, b.d)) ? say('ok') : say('permission_denied', 'Permission denied')
    }
    if (a === 'o') return c.gone.push([key, b.d]), say('ok')
    if (a === 'om') return c.gone.push(...under(key, b.d)), say('ok')
    if (a === 'oc') return (c.gone = c.gone.filter(([p]) => p !== key && !p.startsWith(`${key}/`))), say('ok')
    say('ok')
  })
  ws.on('close', () => {
    phones.delete(c)
    for (const w of new Map(c.gone)) apply(c.auth, [w])
  })
})
server.listen(PORT, () => console.log(`local database on ${PORT}`))
