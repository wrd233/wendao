// QA lives outside the app. Preview the production directory, never a dev entry.
// Reuse the isolated V21 UI import, gesture driver and CDP storage observer.
import assert from 'node:assert/strict'
import { createRequire } from 'node:module'
import { mkdtemp, readFile, readdir, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { preview } from 'vite'
import { connect, hash, now } from '../V8-13A/browser-profile.mjs'
import { onboard } from '../V8-18A/browser-profile.mjs'
import { controls } from '../V8-18A/browser-lesson.mjs'

export const pinned = '38f8556dffcb7fc8a81efb3e5e3ebfa0ab8e528f'
export const dist = resolve(process.env.V8_DIST || 'dist')
export async function fingerprint(path) {
  const files = (await readdir(path, {recursive: true, withFileTypes: true}))
    .filter(d => d.isFile()).map(d => join(d.parentPath, d.name).slice(path.length + 1)).sort()
  const manifest = [], market = {}
  for (const file of files) {
    const h = hash(await readFile(join(path, file)))
    if (/^assets\/.*(?:market|appraisal|antique|bazaar|gathering|nightriver|poker)/i.test(file)) market[file] = h
    manifest.push(h + '  ' + file + '\n')
  }
  const paintings = Object.keys(market).filter(path => path.endsWith('.webp') && path.includes('antique'))
  assert.equal(paintings.length, 6)
  return {manifest: hash(manifest.join('')), files: files.length, html: hash(await readFile(join(path, 'index.html'))), market}
}

export async function start(path, port = 0) {
  const server = await preview({
    configFile: false, publicDir: false, build: {outDir: path},
    preview: {host: '127.0.0.1', port, strictPort: true, open: false},
  })
  server.port = server.httpServer.address().port
  server.origin = 'http://127.0.0.1:' + server.port
  return server
}

export async function run(phase, lanes, play, first = dist) {
  const require = createRequire(import.meta.url)
  const pw = process.env.PW_PATH || 'playwright'
  const dir = await mkdtemp(join(process.env.V8_EVIDENCE || tmpdir(), 'v819a-' + phase + '-'))
  console.log('Evidence:', dir)
  const report = {
    phase, lanes, node: process.version, playwright: require(pw + '/package.json').version, dateNow: now,
    pinned, build: await fingerprint(dist), profiles: [], errors: [], warnings: [],
  }
  let server = await start(first), browser
  const switchVersion = async () => {
    const port = server.port
    await server.close()
    server = await start(dist, port)
  }
  try {
    browser = await require(pw).chromium.launch({executablePath: process.env.CHROME || undefined})
    report.chromium = browser.version()
    for (const lane of lanes) {
      const phone = lane === 'phone' || lane === 'reduced'
      const origin = server.origin
      const io = await connect({browser, origin, dir, phone, report})
      io.info.lane = lane
      io.page.setDefaultTimeout(22000)
      io.page.setDefaultNavigationTimeout(32000)
      io.extra = true // Own capture schedule, no implicit historical shots.
      io.report = report
      io.dir = dir
      io.switchVersion = switchVersion
      io.bootMarket = async seed => {
        await onboard(io, origin, seed)
        controls(io)
      }
      try {
        await play(io)
        io.info.completed = true
      } catch (e) {
        report.errors.push([lane, e.stack.slice(0, 1300)])
        console.error(lane, e.stack.slice(0, 1400))
        await io.inspect().catch(() => {})
      } finally {
        await io.close()
      }
    }
    assert.deepEqual(report.errors, [])
    assert.equal(report.profiles.length, lanes.length)
    const samples = report.profiles.flatMap(p => p.screens)
    assert.equal(new Set(samples.map(s => s.name)).size, samples.length, 'Duplicate screenshot name')
    const count = key => samples.reduce((n, frame) => n + (frame[key] || 0), 0)
    const sizes = samples.map(s => s.min).filter(Boolean)
    report.summary = {
      gestures: report.profiles.reduce((n, p) => n + p.gestures, 0),
      captures: samples.length, checked: count('checked'), hits: count('hits'),
      min: sizes.length ? Math.min(...sizes) : null, issues: samples.filter(s => s.bad).map(s => s.name),
    }
    if (phase === 'final') {
      assert.equal(report.summary.hits, report.summary.checked)
      assert.deepEqual(report.summary.issues, [])
      assert(report.summary.min >= 44)
    }
    assert.deepEqual(await fingerprint(dist), report.build, 'Build changed during the run')
    report.completed = true
    console.log('Completed:', report.summary)
  } finally {
    await browser?.close()
    await server.close()
    await writeFile(join(dir, 'browser-' + phase + '.json'), JSON.stringify(report, null, 2) + '\n')
  }
}
