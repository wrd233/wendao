// Node 24, from the repo root. PW_PATH and CHROME follow browser.mjs.
// Supplemental semantic check, NOT the production visual walkthrough. The
// in-memory fixture mounts only the real V21 writer and real dialogue stage.
import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { mkdtemp, readFile, writeFile } from 'node:fs/promises'
import { createServer } from 'node:http'
import { createRequire } from 'node:module'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { playNight } from '../../../src/engine/marketDao/balance.ts'

const require = createRequire(import.meta.url)
const { chromium } = require(process.env.PW_PATH || 'playwright')
// Resolve Vite's locked transformer, not a new project dependency.
const { build } = createRequire(require.resolve('vite'))('esbuild')
const bundle = await build({
  bundle: true, platform: 'browser', format: 'esm', write: false, jsx: 'automatic',
  outdir: 'in-memory', define: { 'import.meta.env': JSON.stringify({ DEV: false, BASE_URL: '/' }) },
  stdin: { resolveDir: process.cwd(), loader: 'tsx', contents: `
    import { createRoot } from 'react-dom/client'
    import MarketTale from './src/components/panels/market/MarketTale'
    import { marketScenes } from './src/data/marketDao/story'
    import { readMarketBook, writeMarketBook, marketKey } from './src/engine/marketDao/world'
    import { useWorldStore as store } from './src/store/worldStore'
    import { createInitialState, serializeSave, SAVE_KEY } from './src/engine/saveEngine'
    import { saveSession } from './src/store/saveSession'
    Date.now = () => 1798471800000
    const stage = createRoot(document.getElementById('stage'))
    let book
    window.setup = (first = false) => {
      if (first) {
        const fresh = createInitialState()
        localStorage.setItem(SAVE_KEY, serializeSave({ ...fresh, realmIndex: 3,
          unlockedSystems: [...fresh.unlockedSystems, 'market'], spiritStones: 100, soundEnabled: false,
          idleClock: { seed: 0, farms: 0, furnace: 0, bountySec: 0, sweepRuns: 0, dropSec: 0, drops: 0 } }))
      }
      const { state, saveStatus } = saveSession.load()
      store.setState({ ...state, saveStatus })
      book = readMarketBook()
      return { locks: !!navigator.locks, phase: book.run?.phase, prizes: state.ownedCurios,
        stones: state.spiritStones, wins: book.wins, marks: book.marks }
    }
    window.command = async action => {
      const answer = await writeMarketBook(book, action)
      if (!answer.ok) return answer
      book = answer.book
      return { ok: true, phase: book.run?.phase, stones: book.reward?.stones }
    }
    window.tale = n => {
      stage.render(<MarketTale key={n} book={book} act={n} onClose={() => stage.render(null)}
        onChoice={async (act, choice) => (await window.command({type: 'choose', act, choice})).ok} />)
      return marketScenes[n].beats.map(beat => beat.text)
    }
    window.edition = () => ({ main: localStorage.getItem(SAVE_KEY), page: localStorage.getItem(marketKey) })
  ` },
})

const server = createServer(async (request, response) => {
  const path = request.url
  if (path === '/') {
    response.setHeader('content-type', 'text/html; charset=utf-8')
    return response.end('<link rel="stylesheet" href="/bridge.css"><div id="stage"></div><script type="module" src="/bridge.js"></script>')
  }
  if (path === '/bridge.js' || path === '/bridge.css') {
    response.setHeader('content-type', path.endsWith('.js') ? 'text/javascript' : 'text/css')
    return response.end(bundle.outputFiles.find(f => f.path.endsWith(path.slice(7))).contents)
  }
  if (/^\/art\/[a-z0-9/-]+\.webp$/.test(path)) {
    const file = await readFile('public' + path).catch(() => null)
    if (file) {
      response.setHeader('content-type', 'image/webp')
      return response.end(file)
    }
  }
  response.statusCode = 404
  response.end()
})

const school = '血契豪赌'
const start = { type: 'start', difficulty: 1, school }
const nights = [0, 1, 2].map(i => {
  const actions = [start]
  let box = -1
  const seed = Math.imul(i, 0x9e3779b9) >>> 0
  const result = playNight(seed, 1, school, (s, a) => {
    if (box < 0 && s.treasures > 0) box = actions.length - 1
    actions.push(a)
  })
  assert(result.won)
  return { seed, actions, box }
})
const send = (page, command) => page.evaluate(c => window.command(c), command)
async function play(page, actions) {
  for (const action of actions) assert((await send(page, action)).ok, action.type)
}

async function race(a, b, action) {
  const answers = await Promise.all([send(a, action), send(b, action)])
  assert.equal(answers.filter(v => v.ok).length, 1)
  assert.match(answers.find(v => !v.ok).error, /另一刻/)
  return { accepted: 1, stale: 1 }
}

async function readAct(page, n, skip) {
  const before = await page.evaluate(() => window.edition())
  const lines = await page.evaluate(act => window.tale(act), n)
  const click = selector => page.locator(selector).click({ timeout: 4500 })
  if (skip) await click('[data-avg=skip]')
  else {
    for (const [i, text] of lines.entries()) {
      const selector = '[data-avg=stage][data-beat="' + i + '"] [data-avg=line]'
      assert.equal(await page.locator(selector).textContent({ timeout: 4500 }), text)
      if (i < lines.length - 1) await click('[data-avg=advance]')
    }
  }
  const choice = ['sign', 'wait', 'coin'][n - 1]
  await click('[data-market-choice=' + choice + ']')
  await click('[data-market-return]')
  await page.locator('[data-avg=stage]').waitFor({ state: 'detached' })
  const after = await page.evaluate(() => window.edition())
  assert.equal(after.main, before.main)
  assert.equal(JSON.parse(after.page).choices[n], choice)
  await page.evaluate(act => window.tale(act), n)
  await click('[data-avg=skip]')
  await click('[data-market-return]')
  await page.locator('[data-avg=stage]').waitFor({ state: 'detached' })
  assert.deepEqual(await page.evaluate(() => window.edition()), after)
  return { act: n, beats: lines.length, choice, replayChanged: false,
    fingerprint: createHash('sha256').update(after.page).digest('hex') }
}

let browser
try {
  await new Promise(ok => server.listen(0, '127.0.0.1', ok))
  const url = 'http://127.0.0.1:' + server.address().port + '/'
  browser = await chromium.launch({ executablePath: process.env.CHROME || undefined })
  const report = { chromium: browser.version(), node: process.version, fixture: 'synthetic V21, two tabs, isolated bridge',
    seeds: nights.map(n => n.seed), cases: [] }
  for (const fallback of [false, true]) {
    const context = await browser.newContext({ reducedMotion: 'reduce' })
    if (fallback) await context.addInitScript(() => Object.defineProperty(navigator, 'locks', { value: undefined }))
    const a = await context.newPage()
    const b = await context.newPage()
    const errors = []
    for (const tab of [a, b]) tab.on('pageerror', e => errors.push(e.message))
    await a.goto(url)
    const initial = await a.evaluate(() => window.setup(true))
    assert.equal(initial.locks, !fallback)
    const { actions, box } = nights[0]
    assert(box > 0)
    await play(a, actions.slice(0, box))
    await b.goto(url)
    const found = await b.evaluate(() => window.setup())
    assert.equal(found.phase, 'box')
    assert.equal(found.stones, 100)
    const chest = await race(a, b, actions[box])
    await a.reload()
    const after = await a.evaluate(() => window.setup())
    assert.equal(after.stones, 116)
    assert.deepEqual(after.prizes, ['merchant_weights'])
    assert.equal((await send(a, actions[box])).ok, false)
    await play(a, actions.slice(box + 1, -1))
    await b.reload()
    await b.evaluate(() => window.setup())
    const victory = await race(a, b, actions.at(-1))
    await b.reload()
    const last = await b.evaluate(() => window.setup())
    assert.equal(last.wins, 1)
    assert.equal(last.phase, 'won')
    assert.equal(last.stones, 140)
    assert.equal((await send(b, actions.at(-1))).ok, false)
    const acts = []
    for (const [i, night] of nights.entries()) {
      if (i) await play(b, night.actions)
      acts.push(await readAct(b, i + 1, fallback))
    }
    assert.deepEqual(errors, [])
    report.cases.push({ guard: fallback ? 'IndexedDB' : 'Web Locks', path: fallback ? 'skip' : 'read',
      initial, chest, after, victory, last, acts })
    await context.close()
  }
  assert.deepEqual(report.cases[0].acts, report.cases[1].acts)
  const dir = await mkdtemp(join(tmpdir(), 'market-archive-'))
  await writeFile(join(dir, 'archive-race.json'), JSON.stringify(report, null, 2) + '\n')
  console.log('Passed: two contested writes per guard; full/skip and replay match for all three acts.', dir)
} finally {
  await browser?.close()
  server.close()
}
