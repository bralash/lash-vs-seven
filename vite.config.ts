import { createHash } from 'node:crypto'
import { existsSync, readdirSync, readFileSync, statSync, writeFileSync } from 'node:fs'
import { join, relative } from 'node:path'
import { defineConfig, type Plugin } from 'vite'
import react from '@vitejs/plugin-react'
import { GAMES } from './src/games/registry'

/** Every file in public/, as site paths (/dict/…, /favicon.svg). */
function publicFiles(dir: string, root = dir): string[] {
  return readdirSync(dir).flatMap((f) => {
    const p = join(dir, f)
    return statSync(p).isDirectory() ? publicFiles(p, root) : ['/' + relative(root, p).replaceAll('\\', '/')]
  })
}

/** Pictures over this size are saved when a game first shows them, not on the first visit. */
const BIG_PICTURE = 60_000
/** in public/ but never needed offline: the picture in link previews, and the big app icon
    (nor the games' own link pictures, the wallpapers and the full-size status pictures, left out below) */
const NOT_SAVED = ['/share.jpg', '/icon-512.png']

const hash = (data: string | Uint8Array) => createHash('sha256').update(data).digest('hex').slice(0, 10)

/**
 * Writes /sw.js at build time with this build's files baked in, so the first visit saves the
 * whole app on the phone and Ops and pass & play still open with no internet. The word list, the
 * 3D code and the big player pictures are left for the first time a game needs them.
 * The template is src/sw.js; its cache name changes with every build that changes a file.
 */
function offline(): Plugin {
  return {
    name: 'offline',
    apply: 'build',
    generateBundle(_, bundle) {
      const big: Record<string, string> = {}
      for (const [f, o] of Object.entries(bundle)) if (o.type === 'asset' && /\.(webp|png|jpe?g)$/.test(f) && o.source.length > BIG_PICTURE) big['/' + f] = '/' + f
      // the 3D code: only a few games use it (chess, the letter tiles)
      for (const [f, o] of Object.entries(bundle)) if (o.type === 'chunk' && o.moduleIds.some((m) => /node_modules.three\W/.test(m))) big['/' + f] = '/' + f
      for (const f of publicFiles('public')) if (f.startsWith('/dict/')) big[f] = `${f}?v=${hash(readFileSync('public' + f))}`
      const files = ['/', ...Object.keys(bundle).map((f) => '/' + f), ...publicFiles('public')].filter((f) => !big[f] && !NOT_SAVED.includes(f) && !f.startsWith('/invite/') && !f.startsWith('/wallpapers/') && !(f.startsWith('/status/') && f.endsWith('.png')))
      const version = hash(files.join('\n') + JSON.stringify(big))
      const source = readFileSync('src/sw.js', 'utf8')
        .replace('__VERSION__', version)
        .replace('__FILES__', JSON.stringify(files))
        .replace('__BIG_FILES__', JSON.stringify(big))
      this.emitFile({ type: 'asset', fileName: 'sw.js', source })
    },
  }
}

const attr = (s: string) => s.replaceAll('&', '&amp;').replaceAll('"', '&quot;').replaceAll('<', '&lt;')

/**
 * WhatsApp and the rest read a link's title and picture from the page itself and never run the app, so each game
 * gets a copy of index.html (/ludo.html, which hosting serves for /ludo?room=…) that says which game it is.
 * The pictures are public/invite/<game>.jpg, made by scripts/invite-pics.mjs.
 */
function gamePages(): Plugin {
  let out = 'dist'
  return {
    name: 'game-pages',
    apply: 'build',
    configResolved: (c) => void (out = c.build.outDir),
    writeBundle() {
      const home = readFileSync(join(out, 'index.html'), 'utf8')
      const cup = { slug: 'pekacup', name: 'The Peka Cup', title: 'You’re wanted in the Peka Cup', blurb: 'A football knockout for you and your friends. Tap to join, no sign-up.', status: 'live', tagline: '', hidden: false }
      for (const g of [...GAMES, cup]) {
        if (g.status !== 'live') continue
        let html = home
        const set = (prop: string, value: string) => {
          const next = html.replace(new RegExp(`(<meta property="${prop}" content=")[^"]*`), (_, a: string) => a + attr(value))
          if (next === html) throw new Error(`index.html has no ${prop} to change for ${g.slug}`)
          html = next
        }
        set('og:title', 'title' in g ? g.title : `Let’s play ${g.name}`)
        set('og:description', g.tagline ? `${g.tagline}. Tap to play, no sign-up.` : g.blurb)
        const pic = `invite/${g.slug}.jpg`
        if (existsSync(join('public', pic))) {
          // the hash makes WhatsApp fetch it again when it's redrawn
          set('og:image', `https://lash-vs-seven.web.app/${pic}?v=${hash(readFileSync(join('public', pic)))}`)
          set('og:image:alt', g.name)
        } else if (!g.hidden) this.warn(`${g.slug} has no link picture: run scripts/invite-pics.mjs`)
        // no og:url: some apps open that instead of the link that was sent, which would lose the room
        html = html.replace(/\s*<meta property="og:url"[^>]*>/, '')
        writeFileSync(join(out, `${g.slug}.html`), html)
      }
    },
  }
}

export default defineConfig({
  // the adverts' footage: thousands of folders, enough to hang the dev server while it watches them
  server: { watch: { ignored: ['**/brag-output*/**', '**/dist/**'] } },
  plugins: [react(), offline(), gamePages()],
})
