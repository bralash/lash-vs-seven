// The offline worker. vite.config.ts fills in VERSION and FILES at build time and serves this as /sw.js.
// Pages: the network first (so a new deploy shows up straight away), the saved app when there's
// no connection. Built files: the saved copy first, since their names change whenever they do.
// The database, sign-in and voice notes go straight to the network, as before.

const CACHE = 'lvs-__VERSION__'
const FONTS = 'lvs-fonts'
const FILES = __FILES__
// Big things only one or two games need (player pictures, the word list, the 3D code): saved the first time a game asks
// for them, and kept from one deploy to the next. Path → the name it's kept under, which changes with its contents.
const BIG = 'lvs-big'
const BIG_FILES = __BIG_FILES__
const PAGE_WAIT_MS = 4000

self.addEventListener('install', (e) => {
  e.waitUntil(
    caches
      .open(CACHE)
      .then((c) => c.addAll(FILES))
      .then(() => self.skipWaiting()),
  )
})

self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches
      .keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== CACHE && k !== FONTS && k !== BIG).map((k) => caches.delete(k))))
      .then(tidyBig)
      .then(() => self.clients.claim()),
  )
})

self.addEventListener('fetch', (e) => {
  const req = e.request
  if (req.method !== 'GET') return
  const url = new URL(req.url)

  if (url.origin === location.origin) {
    if (req.mode === 'navigate') e.respondWith(page(req))
    else if (BIG_FILES[url.pathname]) e.respondWith(saved(req, BIG, BIG_FILES[url.pathname]))
    else e.respondWith(saved(req, CACHE))
  } else if (url.hostname === 'fonts.googleapis.com' || url.hostname === 'fonts.gstatic.com') {
    e.respondWith(saved(req, FONTS))
  }
})

/** Every route is the same app (index.html): fetch it, or fall back to the saved one when offline or slow. */
async function page(req) {
  const cache = await caches.open(CACHE)
  const net = fetch(req).then((res) => {
    if (res.ok) cache.put('/', res.clone())
    return res
  })
  net.catch(() => {}) // offline is handled below
  const late = new Promise((r) => setTimeout(r, PAGE_WAIT_MS))
  try {
    const res = await Promise.race([net, late])
    if (res) return res
  } catch {
    // offline: fall through to the saved page
  }
  return (await cache.match('/')) ?? net
}

/** The saved copy if there is one, otherwise fetch it and save it for next time. */
async function saved(req, name, key = req) {
  const cache = await caches.open(name)
  // ignoreVary: a game's code is asked for with an Origin header it was saved without; it's the same file
  const hit = await cache.match(key, { ignoreSearch: name === CACHE, ignoreVary: true })
  if (hit) return hit
  const res = await fetch(req)
  // a file from an older deploy: hosting answers with the home page instead, which mustn't be saved as that file
  if (name !== FONTS && res.headers.get('content-type')?.includes('text/html')) return new Response(null, { status: 404 })
  if (res.ok || res.type === 'opaque') cache.put(key, res.clone())
  return res
}

/** Drops big files this build no longer uses. */
async function tidyBig() {
  const cache = await caches.open(BIG)
  const keep = new Set(Object.values(BIG_FILES).map((k) => new URL(k, location.origin).href))
  await Promise.all((await cache.keys()).filter((r) => !keep.has(r.url)).map((r) => cache.delete(r)))
}
