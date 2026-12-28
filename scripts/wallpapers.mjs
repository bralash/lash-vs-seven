// Makes public/wallpapers/<id>.png (1440×3120, to save) and <id>.webp (small, to look at) from /dev/wallpapers?only=<id>.
// Start the dev server first, then: node scripts/wallpapers.mjs [id …]   (no names: all of them)
// OUT=<folder> puts them somewhere else and CLOCK=1 lays a clock on top, to check a new one.
// Uses the Chrome on this computer; set CHROME to its path if it's somewhere else, SITE for another port.
import { spawn } from 'node:child_process'
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

const SITE = process.env.SITE ?? 'http://localhost:5173'
const CHROME = process.env.CHROME ?? 'C:/Program Files/Google/Chrome/Application/chrome.exe'
const OUT = process.env.OUT ?? 'public/wallpapers'

mkdirSync(OUT, { recursive: true })
const profile = mkdtempSync(join(tmpdir(), 'wallpapers-'))
const chrome = spawn(CHROME, ['--headless=new', '--remote-debugging-port=0', `--user-data-dir=${profile}`, '--hide-scrollbars', 'about:blank'])
const closed = new Promise((r) => chrome.once('exit', r))
try {
  const base = await new Promise((ok, no) => {
    let said = ''
    chrome.once('error', no)
    chrome.stderr.on('data', (d) => {
      const at = (said += d).match(/ws:\/\/([^/]+)\//)
      if (at) ok(`http://${at[1]}`)
    })
  })
  /** a tab of its own for each worker: three pictures get made at once */
  const connect = async () => {
    const tab = await (await fetch(`${base}/json/new?about:blank`, { method: 'PUT' })).json()
    const ws = new WebSocket(tab.webSocketDebuggerUrl)
    await new Promise((r) => (ws.onopen = r))
    let n = 0
    const waiting = new Map()
    ws.onmessage = (e) => {
      const m = JSON.parse(e.data)
      waiting.get(m.id)?.(m)
      waiting.delete(m.id)
    }
    const send = (method, params = {}) => new Promise((r) => (waiting.set(++n, r), ws.send(JSON.stringify({ id: n, method, params }))))
    const run = async (expression) => (await send('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true })).result?.result?.value
    /** what's on the page once it holds `sel`; the page changing underneath ends a try */
    const open = async (path, sel) => {
      for (let k = 0; k < 100; k++) {
        // asked again now and then: the dev server reloading can swallow the first one
        if (k % 25 === 0) await send('Page.navigate', { url: SITE + path })
        const got = await run(`location.pathname + location.search === ${JSON.stringify(path)} && document.querySelector('${sel}') ? [...document.querySelectorAll('[data-wall]')].map((e) => e.dataset.wall) : null`)
        if (got) return got
        await new Promise((r) => setTimeout(r, 200))
      }
      throw new Error(`${path} never appeared at ${SITE}`)
    }
    const size = (deviceScaleFactor) => send('Emulation.setDeviceMetricsOverride', { width: 1080, height: 2340, deviceScaleFactor, mobile: false })
    return { open, size, send, run, close: () => ws.close() }
  }
  const first = await connect()
  const todo = process.argv.length > 2 ? process.argv.slice(2) : await first.open('/dev/wallpapers', '[data-wall]')
  await Promise.all([first, await connect(), await connect()].map(async ({ open, size, send, run, close }) => {
    for (let id; (id = todo.pop()); ) {
      await open(`/dev/wallpapers?only=${id}${process.env.CLOCK ? '&clock' : ''}`, `[data-wall="${id}"]`)
      for (const [scale, format] of [[4 / 3, 'png'], [0.5, 'webp']]) {
        await size(scale)
        await run(`Promise.all([600, 800].map((w) => document.fonts.load(w + ' 30px "Bricolage Grotesque"'))).then(() => new Promise((r) => setTimeout(r, 250)))`)
        const { result } = await send('Page.captureScreenshot', format === 'webp' ? { format, quality: 84 } : { format })
        writeFileSync(join(OUT, `${id}.${format}`), Buffer.from(result.data, 'base64'))
      }
      console.log(id)
    }
    close()
  }))
} finally {
  chrome.kill()
  await closed
  rmSync(profile, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 })
}
