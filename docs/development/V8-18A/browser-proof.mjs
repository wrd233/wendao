// Read-only check, no Playwright needed. Optional argument: production dist.
import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { readFile, readdir } from 'node:fs/promises'
import { join } from 'node:path'
const root = import.meta.dirname
const hash = bytes => createHash('sha256').update(bytes).digest('hex')
const pair = []
const route = [11804, 17402, 9120, 18096, 18240, 70670, 59155, 45472]

function checkRun(p) {
  const steps = id => p.steps.filter(e => e.id === id)
  const one = id => {
    const matches = steps(id)
    assert.equal(matches.length, 1, p.lane + ' ' + id)
    return matches[0]
  }
  assert.deepEqual(one('ui-import').coldMarketRequests, [])
  const fresh = steps('zero-pollution')[0]
  assert.equal(fresh.book, null)
  assert.equal(fresh.bookAfter, null)
  assert.equal(fresh.before, fresh.after)
  for (const s of steps('zero-pollution')) {
    assert.equal(s.rights, s.rightsAfter)
    assert.deepEqual(s.stones, [750, 750])
    assert.equal(s.book, s.bookAfter)
    assert(!s.writes.includes('wendao:market-book:v1'))
  }
  const strikes = steps('strike'), primary = ['desktop', 'phone'].includes(p.lane)
  assert.deepEqual(strikes.map(v => v.expected), primary ? route : route.slice(0, 1))
  const first = strikes[0]
  assert.deepEqual(first.beats.map(b => b.name), [
    'pattern-0', 'good-0', 'good-1', 'good-2', 'good-3', 'good-4', 'relic-0', 'relic-1', 'total-0',
  ])
  for (const s of strikes) {
    assert.deepEqual(s.beats.map(b => b.seq), s.beats.map((b, i) => i))
    assert.equal(s.beats.at(-1).name, 'total-0')
    // One gavel, one pitch per scoring step, then the optional line
    // crossing and a final gavel. Analysis tolerates one 4096-sample bin.
    const n = s.beats.length - 2
    assert.equal(s.tones.length, n + (s.destination === 'play' ? 2 : 3))
    const scale = s.tones.slice(1, n + 1).map(t => t[1])
    assert(scale.every((v, i) => !i || v > scale[i - 1]))
    for (const [i, hz] of [262,294,330,392,440,523,587].entries()) {
      assert(Math.abs(scale[i] - hz) <= 12)
    }
    if (['still', 'reduced'].includes(p.lane)) assert.deepEqual(s.animations, [])
    assert(s.beats.every(b => b.points === s.value - s.expected))
  }
  if (!primary) {
    assert.equal(one('ui-import').effective, 'still')
    const swapped = one('swap-all')
    assert(!swapped.before.some(v => swapped.after.includes(v)))
    const crash = one('mid-beat-reload')
    assert.equal(crash.after, crash.before + 1)
    assert.equal(crash.revision, crash.after)
    return
  }
  const lesson = one('lesson')
  assert.deepEqual([lesson.before, lesson.after, lesson.gilded], [1216, 1824, 2128])
  assert.equal(steps('drag').length, 5)
  for (const d of steps('drag')) assert.deepEqual(d.before, d.after)
  assert.equal(steps('zero-pollution').length, 2)
  assert.deepEqual(steps('box').map(v => [v.risk, v.stones]), [[true,750],[true,750],[true,766],[false,766]])
  assert.deepEqual(strikes.map(s => s.watch), [1,2,2,3,3,4,5,5])
  assert.deepEqual(strikes.filter(s => s.fast === 'true').map(s => s.watch), [3,3])
  assert.deepEqual(strikes.map(s => s.destination), ['box','play','box','play','box','box','play','won'])
  const echo = strikes.find(s => s.watch === 4)
  assert.equal(echo.beats.filter(v => v.name === 'relic-4').length, 2)
  const win = one('first-win')
  assert.deepEqual([win.wallet, win.wins, win.best, win.marks], [790, 1, 70670, 3])
  assert.deepEqual(win.curios, ['merchant_weights'])
  const story = one('tale')
  assert.equal(story.skip, p.lane === 'phone')
  assert.deepEqual(story.choices, {1: 'sign'})
  assert.deepEqual(steps('reload').map(s => s.kind), ['active', 'ending'])
  for (const r of steps('reload')) assert.equal(r.before, r.after)
  assert.deepEqual(one('old-tabs').tabs, ['common', 'night', 'gathering', 'seeking'])
}

for (const phase of ['baseline', 'round1', 'final']) {
  const result = JSON.parse(await readFile(join(root, 'browser-' + phase + '.json'), 'utf8'))
  const dir = join(root, 'screens', phase)
  assert(result.completed && result.phase === phase)
  assert.deepEqual(result.errors, [])
  assert.deepEqual(result.profiles.map(p => p.lane),
    phase === 'baseline' ? ['desktop', 'phone'] : ['desktop', 'phone', 'still', 'reduced'])
  const samples = result.profiles.flatMap(p => p.screens)
  const names = samples.map(s => s.name).sort()
  assert.deepEqual((await readdir(dir)).filter(v => v.endsWith('.jpg')).sort(), names)
  for (const sample of samples) {
    const jpg = await readFile(join(dir, sample.name))
    assert.equal(hash(jpg), sample.sha256, sample.name)
    const marker = jpg.indexOf(Buffer.from([255, 192]))
    assert(marker >= 0, 'Expected Chromium JPEG')
    const size = [jpg.readUInt16BE(marker + 7), jpg.readUInt16BE(marker + 5)]
    assert.deepEqual(sample.size, size)
    assert.deepEqual(size, sample.name.startsWith('phone-') ? [390,844] : [1280,800])
  }
  assert.equal(result.summary.captures, samples.length)
  assert.equal(result.summary.gestures, result.profiles.reduce((sum,p) => sum + p.gestures, 0))
  for (const key of ['hits','checked']) assert.equal(result.summary[key], samples.reduce((sum,p) => sum + p[key], 0))
  assert.equal(result.summary.min, Math.min(...samples.map(s => s.min).filter(Boolean)))
  const lights = samples.flatMap(s => s.halo ? [s.halo] : [])
  console.log(phase, result.summary, 'spotlights', lights.length)
  if (phase === 'baseline') continue
  for (const lane of ['rapid', 'goods']) {
    const rapid = JSON.parse(await readFile(join(root, 'browser-' + phase + '-' + lane + '.json'), 'utf8'))
    assert.deepEqual(rapid.lanes, [lane])
    assert(rapid.completed && rapid.phase === phase)
    assert.deepEqual(rapid.errors, [])
    assert.equal(rapid.assets, result.assets)
    assert.deepEqual(rapid.chunks, result.chunks)
    const taps = rapid.profiles[0].steps.filter(s => s.id === 'rapid')
    assert.equal(taps.length, 12)
    const opened = taps.filter(t => t.opened).length
    for (const t of taps) {
      const pointers = t.events.filter(([name]) => name.startsWith('pointer'))
      assert.deepEqual(pointers.map(a => a[0]), ['pointerdown','pointerup','pointerdown','pointerup'])
      assert.equal(t.gap, pointers[2][1] - pointers[1][1])
    }
    console.log(lane + ' drag then tap:', opened, '/', taps.length)
    if (phase === 'final') assert.equal(opened, taps.length)
  }
  pair.push(names)
  for (const p of result.profiles) checkRun(p)
  if (phase !== 'final') continue
  for (const primary of result.profiles.slice(0, 2)) {
    const catalogue = primary.steps.find(s => s.id === 'catalogue')
    assert.equal(catalogue.entries, 36)
    assert(catalogue.scroll[0] > 0)
    assert.deepEqual(catalogue.scroll.slice(1), [0,0])
  }
  const first = result.profiles[0].steps.find(s => s.id === 'strike')
  assert(first.animations.includes('aq-spark'))
  assert(first.animations.includes('aq-rise'))
  assert(lights.length >= 8 && lights.every(l => l.gaps.every(n => n >= -1 && n <= 14)))
  assert(samples.every(s => !s.bad && s.checked === s.hits && (!s.checked || s.min >= 44)))
  if (process.argv[2]) {
    const dist = process.argv[2], assets = join(dist, 'assets')
    assert.equal(hash(await readFile(join(dist, 'index.html'))), result.html)
    assert.equal(hash((await readdir(assets)).sort().join('\n')), result.assets)
    for (const [file, sha] of Object.entries(result.chunks)) {
      assert.equal(hash(await readFile(join(assets, file))), sha, file)
    }
    console.log('matching candidate chunks', Object.keys(result.chunks).length)
  }
}
assert.deepEqual(pair[0], pair[1])
const attempts = JSON.parse(await readFile(join(root, 'browser-diagnostic.json'), 'utf8'))
for (const rejected of attempts) {
  assert.equal(rejected.accepted, false)
  for (const screen of rejected.screens) {
    assert.equal(hash(await readFile(join(root, 'screens', 'diagnostic', screen.name))), screen.sha256)
    if (screen.gaps) assert(screen.gaps.some(v => v < -1 || v > 14))
  }
}
console.log('verified diagnostic frames', attempts.flatMap(s => s.screens).length)
