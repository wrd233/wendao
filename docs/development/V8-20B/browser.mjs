// Run against a FROZEN production build. Never write into dist or personal storage.
import assert from 'node:assert/strict'
import { createRequire } from 'node:module'
import { mkdtemp, readFile, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { resolve, join } from 'node:path'
import { setTimeout as wait } from 'node:timers/promises'
import { preview } from 'vite'
import { connect, now } from '../V8-13A/browser-profile.mjs'
import { pinned, fingerprint, hash } from './build-id.mjs'
import { profiles, importProfile } from './fixture.mjs'
import { measure } from './observe.mjs'
import { walk } from './walk.mjs'

const [phase, ...requested] = process.argv.slice(2)
assert(['base', 'round1', 'final'].includes(phase))
const all = ['desktop', 'phone'].flatMap(device => profiles.map(profile => device + '-' + profile))
const lanes = requested.length ? requested : all
assert(lanes.every(lane => all.includes(lane)) && new Set(lanes).size === lanes.length)
const require = createRequire(import.meta.url)
const pw = process.env.PW_PATH || 'playwright'
const dist = resolve(process.env.V8_DIST || 'dist')
const dir = await mkdtemp(join(process.env.V8_EVIDENCE || tmpdir(), 'v820b-' + phase + '-'))
console.log('Evidence:', dir)
const report = {
  phase, lanes, pinned, node: process.version, playwright: require(pw + '/package.json').version,
  fixture: hash(await readFile(new URL('./fixture.mjs', import.meta.url))),
  observer: hash(await readFile(new URL('./observe.mjs', import.meta.url))),
  fixedDate: now, build: await fingerprint(dist), errors: [], warnings: [], profiles: [],
}
const server = await preview({
  configFile: false, publicDir: false, build: {outDir: dist},
  preview: {host: '127.0.0.1', port: 0, strictPort: true, open: false},
})
const origin = 'http://127.0.0.1:' + server.httpServer.address().port
let browser
try {
  browser = await require(pw).chromium.launch({executablePath: process.env.CHROME || undefined})
  report.chromium = browser.version()
  for (const lane of lanes) {
    const [device, profile] = lane.split('-')
    const io = await connect({browser, origin, dir, phone: device === 'phone', report})
    const {page, photo, info} = io
    // Cold Chromium boot on a contended host can exceed nine seconds.
    // This does not slow the world clock or lengthen a pressure window.
    page.setDefaultTimeout(25000)
    page.setDefaultNavigationTimeout(30000)
    info.lane = lane
    const capture = async (id, ms = 500) => {
      if (ms) await wait(ms)
      const metrics = await page.evaluate(measure)
      const image = await photo(profile + '-' + id)
      const frame = {id, ...image, ...metrics}
      info.screens.push(frame)
      console.log(lane, id, frame.panels, frame.chars, 'hits', frame.checked - frame.misses.length, '/', frame.checked, frame.jargon)
      assert.deepEqual(frame.viewport, [info.width, info.height])
      assert.equal(frame.dpr, info.dpr)
      if (phase === 'final') {
        assert.deepEqual(frame.overflow, [0, 0])
        assert.deepEqual(frame.jargon, [])
        assert.deepEqual(frame.misses, [])
      }
      return frame
    }
    try {
      await importProfile(io, origin, profile)
      await walk({...io, profile, phase, capture})
      info.completed = true
    } catch (e) {
      report.errors.push([lane, e.stack.slice(0, 1800)])
      console.error(lane, e.stack.slice(0, 1800))
      await io.inspect().catch(() => {})
    } finally {
      await io.close()
    }
  }
  assert.deepEqual(await fingerprint(dist), report.build, 'Production build changed while observing it')
  assert.deepEqual(report.errors, [])
  report.completed = true
  console.log('Complete:', lanes.length, 'profiles,', report.profiles.flatMap(p => p.screens).length, 'shots')
} finally {
  await browser?.close()
  await server.close()
  await writeFile(join(dir, 'browser-' + phase + '.json'), JSON.stringify(report, null, 2) + '\n')
}
