// Makes public/invite/<game>.jpg, the picture WhatsApp shows with a link to that game, from /dev/sharepic?game=<game>.
// Start the dev server first, then: node scripts/invite-pics.mjs [game …]   (no names: every game on the shelf)
// Uses the Chrome on this computer; set CHROME to its path if it's somewhere else, SITE for another port.
import { spawn } from 'node:child_process'
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { GAMES } from '../src/games/registry.ts'

const SITE = process.env.SITE ?? 'http://localhost:5173'
const CHROME = process.env.CHROME ?? 'C:/Program Files/Google/Chrome/Application/chrome.exe'
const asked = process.argv.slice(2)
const todo = GAMES.filter((g) => (asked.length ? asked.includes(g.slug) : g.status === 'live' && !g.hidden)).map((g) => g.slug)
if (!asked.length || asked.includes('pekacup')) todo.push('pekacup')

mkdirSync('public/invite', { recursive: true })
const profile = mkdtempSync(join(tmpdir(), 'invite-pics-'))
const chrome = spawn(CHROME, ['--headless=new', '--remote-debugging-port=0', `--user-data-dir=${profile}`, '--hide-scrollbars', 'about:blank'])
const closed = new Promise((r) => chrome.once('exit', r))
const base = await new Promise((ok, no) => {
  let said = ''
  chrome.once('error', no)
  chrome.stderr.on('data', (d) => {
    const at = (said += d).match(/ws:\/\/([^/]+)\//)
    if (at) ok(`http://${at[1]}`)
  })
})

async function worker() {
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
  await send('Emulation.setDeviceMetricsOverride', { width: 1200, height: 630, deviceScaleFactor: 1, mobile: false })
  for (let slug; (slug = todo.pop()); ) {
    await send('Page.navigate', { url: `${SITE}/dev/sharepic?game=${slug}` })
    const ready = `(async () => { for (let k = 0; k < 250; k++) { if (location.search === '?game=${slug}' && document.querySelector('[data-ready]')) { await document.fonts.load('800 90px "Bricolage Grotesque"'); await document.fonts.ready; await new Promise((r) => setTimeout(r, 300)); return document.fonts.check('800 90px "Bricolage Grotesque"') } await new Promise((r) => setTimeout(r, 100)) } return false })()`
    let ok
    // the page changing underneath ends the first try
    for (let k = 0; k < 5 && ok === undefined; k++) ok = (await send('Runtime.evaluate', { expression: ready, awaitPromise: true, returnByValue: true })).result?.result?.value
    if (!ok) throw new Error(`${slug}: the picture never appeared at ${SITE}`)
    const { result } = await send('Page.captureScreenshot', { format: 'jpeg', quality: 86 })
    writeFileSync(`public/invite/${slug}.jpg`, Buffer.from(result.data, 'base64'))
    console.log(slug)
  }
  ws.close()
}
try {
  await Promise.all([worker(), worker(), worker()])
} finally {
  chrome.kill()
  await closed
  rmSync(profile, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 })
}
