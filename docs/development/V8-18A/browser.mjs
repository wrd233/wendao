// Real production preview only; no dev store or stand-alone stage.
// Output always goes to a new directory. No checked-in files are refreshed.
import assert from 'node:assert/strict'
import { createRequire } from 'node:module'
import { mkdtemp, readFile, readdir, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { preview } from 'vite'
import { connect, hash, now } from '../V8-13A/browser-profile.mjs'
import { onboard, oldMarket } from './browser-profile.mjs'

const phase = process.argv[2] ?? 'final'
assert(['baseline', 'round1', 'final'].includes(phase))
const full = phase === 'baseline' ? ['desktop', 'phone'] : ['desktop', 'phone', 'still', 'reduced']
const lanes = process.argv.length > 3 ? process.argv.slice(3) : full
const rapid = phase !== 'baseline' && ['rapid', 'goods'].includes(lanes.join(','))
if (!rapid) for (const lane of lanes) assert(full.includes(lane))
const require = createRequire(import.meta.url)
const pw = process.env.PW_PATH || 'playwright'
const dist = resolve(process.env.V8_DIST || 'dist')
const assets = join(dist, 'assets')
const files = (await readdir(assets)).sort()
const chunks = files.filter(name => /market|apprais|antique|bazaar|gathering|nightRiver/i.test(name))
const dir = await mkdtemp(join(tmpdir(), 'v818a-' + phase + '-'))
console.log('evidence', dir)
const report = {
  phase, lanes, node: process.version, playwright: require(pw + '/package.json').version, dateNow: now,
  html: hash(await readFile(join(dist, 'index.html'))), assets: hash(files.join('\n')),
  chunks: Object.fromEntries(await Promise.all(chunks.map(async n => [n, hash(await readFile(join(assets, n)))]))),
  profiles: [], errors: [], warnings: [],
}
const server = await preview({configFile: false, publicDir: false, build: {outDir: dist},
  preview: {host: '127.0.0.1', port: 0, strictPort: true, open: false}})
const origin = 'http://127.0.0.1:' + server.httpServer.address().port
let browser
try {
  browser = await require(pw).chromium.launch({executablePath: process.env.CHROME || undefined})
  report.chromium = browser.version()
  for (const lane of lanes) {
    const phone = rapid || ['phone', 'reduced'].includes(lane)
    const io = await connect({browser, origin, dir, report, phone})
    io.info.lane = rapid ? 'phone' : lane
    io.extra = rapid || lane === 'reduced' || lane === 'still'
    try {
      await onboard(io, origin)
      if (rapid) await (await import('./browser-touch.mjs')).rapid(io, lane === 'goods')
      else if (phase === 'baseline') await oldMarket(io)
      else await (await import('./browser-play.mjs')).play(io)
      io.info.completed = true
    } catch (e) {
      report.errors.push([lane, e.message.slice(0, 420)])
      console.error(lane, e.stack.slice(0, 1200))
      await io.inspect().catch(() => {})
    } finally {
      await io.close()
    }
  }
  assert.deepEqual(report.errors, [])
  assert.equal(report.profiles.length, lanes.length)
  const samples = report.profiles.flatMap(v => v.screens)
  const total = field => samples.reduce((n, v) => n + (v[field] || 0), 0)
  report.summary = {
    gestures: report.profiles.reduce((n, v) => n + v.gestures, 0),
    captures: samples.length, hits: total('hits'), checked: total('checked'),
    min: !samples.length ? null : Math.min(...samples.map(v => v.min).filter(Boolean)),
    issues: samples.filter(v => v.bad).map(v => v.name),
  }
  if (phase === 'final' && !rapid) {
    assert.equal(report.summary.checked, report.summary.hits)
    assert.deepEqual(report.summary.issues, [])
    assert(report.summary.min >= 44)
  }
  report.completed = true
  console.log('finished', JSON.stringify(report.summary))
} finally {
  await browser?.close()
  await server.close()
  await writeFile(join(dir, 'browser-' + phase + (rapid ? '-' + lanes[0] : '') + '.json'), JSON.stringify(report, null, 2) + '\n')
}
