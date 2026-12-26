import { createHash } from 'node:crypto'
import { readdirSync, readFileSync, statSync } from 'node:fs'
import { join, relative } from 'node:path'
import { defineConfig, type Plugin } from 'vite'
import react from '@vitejs/plugin-react'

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
    (nor the full-size status pictures, left out below) */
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
      const files = ['/', ...Object.keys(bundle).map((f) => '/' + f), ...publicFiles('public')].filter((f) => !big[f] && !NOT_SAVED.includes(f) && !(f.startsWith('/status/') && f.endsWith('.png')))
      const version = hash(files.join('\n') + JSON.stringify(big))
      const source = readFileSync('src/sw.js', 'utf8')
        .replace('__VERSION__', version)
        .replace('__FILES__', JSON.stringify(files))
        .replace('__BIG_FILES__', JSON.stringify(big))
      this.emitFile({ type: 'asset', fileName: 'sw.js', source })
    },
  }
}

export default defineConfig({
  plugins: [react(), offline()],
})
