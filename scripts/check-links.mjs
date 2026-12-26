// Asks for every game's room link the way WhatsApp does and checks it says which game it is.
// node scripts/check-links.mjs [site]   (the live site unless told otherwise)
import { GAMES } from '../src/games/registry.ts'

const site = process.argv[2] ?? 'https://lash-vs-seven.web.app'
const LIVE = 'https://lash-vs-seven.web.app'
const get = (path) => fetch(site + path, { headers: { 'user-agent': 'WhatsApp/2.23.20.0' }, signal: AbortSignal.timeout(20000) })
const tag = (html, p) => html.match(new RegExp(`<meta property="${p}" content="([^"]*)"`))?.[1]
const bad = []
const games = GAMES.filter((g) => g.status === 'live')
await Promise.all(
  games.map(async (g) => {
    const res = await get(`/${g.slug}?room=ABCD`)
    const html = await res.text()
    const title = tag(html, 'og:title')
    const image = tag(html, 'og:image') ?? ''
    if (!res.ok || res.redirected) bad.push(`${g.slug}: ${res.status} ${res.url}`)
    if (title !== `Let’s play ${g.name.replace('&', '&amp;')}`) bad.push(`${g.slug}: title "${title}"`)
    if (!html.includes('id="root"') || !/src="\/assets\/[^"]+\.js"/.test(html)) bad.push(`${g.slug}: the app isn't in the page`)
    if (tag(html, 'og:url')) bad.push(`${g.slug}: og:url would lose the room`)
    if (!g.hidden && !image.includes(`/invite/${g.slug}.jpg`)) bad.push(`${g.slug}: picture ${image}`)
    const pic = await get(image.replace(LIVE, ''))
    const size = (await pic.arrayBuffer()).byteLength
    if (pic.headers.get('content-type') !== 'image/jpeg' || size > 300_000) bad.push(`${g.slug}: picture is ${pic.headers.get('content-type')}, ${size} bytes`)
  }),
)
const home = await (await get('/')).text()
if (!tag(home, 'og:title')?.startsWith('Lash vs Seven')) bad.push('the homepage lost its own title')
console.log(bad.length ? bad.join('\n') : `${games.length} games' links are right, and the homepage's`)
process.exitCode = bad.length ? 1 : 0
