// Measures Mini Golf's holes: can one be beaten by just hitting it as hard as you can, and is its par fair?
//
//   node scripts/golf-holes.mjs [--shots] [hole ids…]      (all of them; --shots leaves Ops out, which is much quicker)
//
// straight:  full power straight at the cup. Under 2%.
// best:      the best full-power angle, with aim off by up to 1° and the moment by up to 0.1 s. Under 30%.
// ops:       her average on each level (a careful player is about Medium), and aces on Hard.
import { mkdtempSync, rmSync } from 'node:fs'
import { availableParallelism, tmpdir } from 'node:os'
import { join } from 'node:path'
import { pathToFileURL } from 'node:url'
import { Worker, isMainThread, parentPort, workerData } from 'node:worker_threads'

const ROUNDS = 24

if (isMainThread) {
  const { build } = await import('vite')
  const dir = mkdtempSync(join(tmpdir(), 'golf-'))
  const entry = '\0golf'
  await build({
    configFile: false, logLevel: 'error',
    plugins: [{ name: 'golf', resolveId: (id) => (id === 'golf' ? entry : null), load: (id) => (id === entry ? `export * from '${root('physics')}'; export * from '${root('holes')}'; export * from '${root('bot')}'` : null) }],
    build: { ssr: true, outDir: dir, emptyOutDir: false, minify: false, rollupOptions: { input: { golf: 'golf' }, output: { entryFileNames: 'golf.mjs' } } },
  })
  const lib = pathToFileURL(join(dir, 'golf.mjs')).href
  const { HOLES } = await import(lib)
  const only = process.argv.slice(2).filter((a) => a !== '--shots')
  const jobs = process.argv.includes('--shots') ? ['shots'] : ['hard', 'medium', 'shots', 'easy']
  const found = new Map(HOLES.filter((h) => !only.length || only.includes(h.id)).map((h) => [h.id, { hole: h.id, tier: h.tier, par: h.par }]))
  const todo = jobs.flatMap((job) => [...found.keys()].map((id) => ({ id, job })))
  const run = () => new Promise((done, fail) => {
    const t = todo.shift()
    if (!t) return done()
    new Worker(new URL(import.meta.url), { workerData: { lib, ...t } }).on('message', (r) => Object.assign(found.get(t.id), r)).on('error', fail).on('exit', () => run().then(done, fail))
  })
  await Promise.all(Array.from({ length: Math.max(1, availableParallelism() - 2) }, run))
  const rows = [...found.values()].sort((a, b) => a.tier - b.tier || a.hole.localeCompare(b.hole))
  console.table(rows)
  const bad = rows.filter((r) => r.straight >= 2 || r.best >= 30)
  console.log(bad.length ? `Too easy at full power: ${bad.map((r) => r.hole).join(', ')}` : 'All pass.')
  rmSync(dir, { recursive: true, force: true })
  process.exitCode = bad.length ? 1 : 0
} else {
  const { HOLES, simulate, opsShot } = await import(workerData.lib)
  const h = HOLES.find((x) => x.id === workerData.id)
  const DEG = Math.PI / 180
  const moving = !!(h.movers || h.spinners || h.pushes?.some((p) => p.gust))
  const [STEP, MOMENTS, GAP] = [0.5, moving ? 120 : 1, 0.1]
  if (workerData.job !== 'shots') {
    const { mean, aces } = play(workerData.job)
    parentPort.postMessage(workerData.job === 'hard' ? { hard: mean, 'hard aces': `${aces}/${ROUNDS}` } : { [workerData.job]: mean })
  } else {
  const n = 360 / STEP
  const inAt = (deg, t) => (simulate(h, h.tee, { angle: deg * DEG, power: 1, phase: t }, false).holed ? 1 : 0)
  // every angle at every moment once, then look at each with its neighbours
  const grid = Array.from({ length: MOMENTS }, (_, m) => Uint8Array.from({ length: n }, (_, a) => inAt(a * STEP, m * GAP)))
  const [dm, da] = [moving ? 1 : 0, 1 / STEP]
  let best = 0
  let where = ''
  for (let m = dm; m < MOMENTS - dm; m++)
    for (let a = 0; a < n; a++) {
      let k = 0
      for (let i = -dm; i <= dm; i++) for (let j = -da; j <= da; j++) k += grid[m + i][(a + j + n) % n]
      const r = k / ((2 * dm + 1) * (2 * da + 1))
      if (r > best) (best = r), (where = `${a * STEP}° at ${(m * GAP).toFixed(1)}s`)
    }
  const direct = Math.atan2(h.cup[1] - h.tee[1], h.cup[0] - h.tee[0]) / DEG
  let s = 0
  for (let m = 0; m < MOMENTS; m++) for (let j = -4; j <= 4; j++) s += inAt(direct + j / 4, m * GAP)
    parentPort.postMessage({ straight: Math.round((100 * s) / (MOMENTS * 9)), best: Math.round(best * 100), where })
  }
  function play(level) {
    let sum = 0
    let aces = 0
    for (let i = 0; i < ROUNDS; i++) {
      let at = [...h.tee]
      let k = 0
      for (;;) {
        const o = simulate(h, at, opsShot(h, at, Math.random() * 20, level), false)
        k += o.wet ? 2 : 1
        if (o.holed) break
        at = o.end
        if (k >= 6) {
          k = 7
          break
        }
      }
      if (k === 1) aces++
      sum += k
    }
    return { mean: +(sum / ROUNDS).toFixed(2), aces }
  }
}
/** a file of the game, as vite wants it */
function root(f) {
  return new URL(`../src/games/golf/${f}.ts`, import.meta.url).pathname.replace(/^\/([A-Z]:)/, '$1')
}
