// Offline verification of the three production runs. Does not need Playwright.
import assert from 'node:assert/strict'
import { readFile, readdir } from 'node:fs/promises'
import { join } from 'node:path'
import { hash, pinned } from './build-id.mjs'

const dir = import.meta.dirname
const read = async path => JSON.parse(await readFile(join(dir, path), 'utf8'))
const fixture = hash(await readFile(join(dir, 'fixture.mjs')))
const observer = hash(await readFile(join(dir, 'observe.mjs')))
const devices = ['desktop', 'phone']
const regimes = ['foundation', 'gold', 'veteran', 'heir']
const lanes = devices.flatMap(device => regimes.map(id => device + '-' + id))
const tabs = ['common', 'night', 'gathering', 'seeking']
const stages = [...tabs, 'cave', 'alchemy']
const dimensions = {
  desktop: [1280, 800, 1, 'mouse', 'rich'], phone: [390, 844, 2, 'touch', 'eco'],
}
const phases = ['base', 'round1', 'final']
const baseline = new Map(), baselineProfiles = new Map(), grouped = {}, evidence = {}, canonical = new Map()
const step = (profile, name) => profile.steps.find(item => item.id === name)
function size(jpeg) {
  assert.equal(jpeg.readUInt16BE(0), 0xffd8)
  for (let p = 2; p < jpeg.length - 9; p += 2 + jpeg.readUInt16BE(p + 2)) {
    assert.equal(jpeg[p], 0xff)
    if ([0xc0, 0xc1, 0xc2].includes(jpeg[p + 1]))
      return [jpeg.readUInt16BE(p + 7), jpeg.readUInt16BE(p + 5)]
    if (jpeg[p + 1] === 0xda) break
  }
  throw Error('No JPEG frame header')
}
const observedBuilds = {}
for (const phase of phases) {
  const base = phase === 'base', final = phase === 'final'
  const data = await read('browser-' + phase + '.json')
  assert.equal(data.pinned, pinned)
  assert.equal(data.phase, phase)
  assert(data.completed && data.chromium && data.playwright)
  if (base) canonical.set('environment', [data.node, data.playwright, data.chromium, data.fixedDate])
  else assert.deepEqual([data.node, data.playwright, data.chromium, data.fixedDate], canonical.get('environment'))
  assert.deepEqual(data.errors, [])
  assert.equal(data.fixture, fixture)
  assert.equal(data.observer, observer)
  assert.deepEqual(data.lanes.slice().sort(), lanes.slice().sort())
  assert.deepEqual(data.profiles.map(p => p.lane), data.lanes)
  if (base || final) observedBuilds[base ? 'base' : 'candidate'] = data.build
  const counts = {
    sha256: data.build.sha256, captures: 0, gestures: 0, checked: 0, hits: 0,
    maxLoopingActions: 0, guideTargets: 0, guidesVisible: 0, whispers: 0,
    staticLines: 0, guests: 0, pressed: 0, minTarget: Infinity, under44: 0, clipped: 0,
    maxJargon: 0, minToolGap: {desktop: null, phone: null}, cues: {},
  }
  const shots = []
  for (const profile of data.profiles) {
    const [device, regime] = profile.lane.split('-')
    const [width, height, dpr, input, power] = dimensions[device]
    assert.deepEqual([profile.width, profile.height, profile.dpr, profile.input], [width, height, dpr, input])
    assert(profile.completed && profile.gestures > 0)
    counts.gestures += profile.gestures
    const seed = step(profile, 'ui-import')
    assert.equal(seed.power, power)
    assert.equal(seed.schema, 21)
    assert.equal(seed.realm, {foundation: 3, gold: 4, veteran: 8, heir: 4}[regime])
    assert.deepEqual(seed.tiers, regime === 'veteran' ? [4,4,4] : [0,0,0])
    assert.deepEqual(seed.cold, [])
    if (base && device === 'desktop') canonical.set(regime, seed.profileSha256)
    assert.equal(seed.profileSha256, canonical.get(regime), 'Seed must also match across devices: ' + profile.lane)
    if (base) {
      baseline.set(profile.lane, seed)
      baselineProfiles.set(profile.lane, profile)
    } else assert.deepEqual(seed, baseline.get(profile.lane), 'The fixture changed: ' + profile.lane)
    const foundation = regime === 'foundation', gold = regime === 'gold', high = regime === 'veteran'
    const available = gold ? [] : !base && foundation ? ['common'] : tabs
    const expected = [...available]
    if (!gold) {
      assert.deepEqual(step(profile, 'market').tabs, available)
      assert.match(step(profile, 'market').ferry, /掌眼乘局/)
      expected.push('cave')
      const cave = step(profile, 'cave')
      assert(cave.entrance && cave.cells === cave.visible && cave.cells === (high ? 33 : 25))
      if (!base) {
        const {row, gaps, offered} = step(profile, 'cave-tools')
        assert.deepEqual(row.map(n => n.key), ['build', 'study', 'campaign', 'layout', 'archive'])
        assert.deepEqual(offered, ['地脉温养','陈设小景','奇观建造','阵图铭心','六方拓府','掌中洞天']
          .slice(0, high ? 6 : foundation ? 2 : 4))
        assert(row.every(n => n.hit && Math.min(n.w, n.h) >= 43.99))
        assert.deepEqual(gaps, row.slice(1).map((n,i) => n.x - row[i].x - row[i].w))
        assert(Math.min(...gaps) >= 0)
        counts.minToolGap[device] = Math.min(counts.minToolGap[device] ?? Infinity, ...gaps)
      }
    }
    const drawers = profile.steps.filter(s => s.id === 'drawer').map(s => s.sheet)
    if (high) for (const name of ['market:slot:0', 'market:up:relic', 'market:exchange', 'cave:cell'])
      assert(drawers.includes(name), 'Missing sheet ' + name)
    if (!foundation) {
      expected.push('alchemy')
      if (!base) {
        assert.equal(step(profile, 'kiln-tools').advanced, !gold)
        if (!gold) for (const name of ['alchemy:experiment', 'alchemy:fires', 'alchemy:battle:0'])
          assert(drawers.includes(name), 'Missing sheet ' + name)
      }
    }
    if (gold || high) {
      expected.push('gold-window')
      assert.match(step(profile, 'suppress').result, /上品·聚气丹 ×2/)
      counts.pressed++
    }
    if (foundation) assert(step(profile, 'appraisal-open-return'))
    if (foundation || high) assert(step(profile, 'campaign-open-return'))
    if (high) {
      const {spent, gained, favor} = step(profile, 'exchange')
      assert.deepEqual([spent, gained, favor], [24, 1, 1])
      assert(step(profile, 'fast-lock').undone)
      assert.equal(step(profile, 'night-inspect').loreOnRequest, !base)
      if (final) {
        const reading = step(profile, 'night-reading')
        assert(reading.inside && reading.scroll[0] <= 1)
        assert.deepEqual(reading.actions.map(a => a.key), ['detail', 'haggle', 'buy'])
        assert(reading.actions.every(a => a.hit && a.overlap === 0))
      }
      const guests = step(profile, 'four-guests').defaultLines
      assert.deepEqual(guests, Array(4).fill(base ? 1 : 0))
      counts.guests += guests.length
      counts.staticLines += guests.reduce((sum, n) => sum + n, 0)
    }
    if (available.includes('gathering')) {
      const idle = step(profile, 'gathering-idle')
      assert.deepEqual([idle.hits, idle.rumors], base ? [1, 1] : [0, 0])
      if (!base) {
        assert(idle.domLength < step(baselineProfiles.get(profile.lane), 'gathering-idle').domLength)
        expected.push('whisper')
      }
    }
    const voices = profile.steps.filter(s => s.id === 'whisper')
    assert.deepEqual(voices.map(v => v.line), base ? [] :
      high ? ['first', 'thanks'] : regime === 'heir' ? ['familiar'] : [])
    for (const voice of voices) {
      if (final) assert(voice.safe && voice.goodsUnchanged)
      assert.deepEqual(voice.dismissed, ['toggle','Escape','outside'])
      counts.whispers++
    }
    const guides = profile.steps.filter(s => s.id === 'stele-guide')
    assert.deepEqual(guides.map(g => g.anchor), foundation ? ['market-bazaar', 'cave-wonders'] : gold ? ['alchemy-clues'] : [])
    for (const g of guides) {
      counts.guideTargets++
      counts.guidesVisible += Number(g.visible)
      if (final) assert(g.visible && g.focus, 'Missing or unfocused guide: ' + g.anchor)
    }
    assert.deepEqual(profile.screens.map(f => f.id).sort(), expected.sort())
    for (const frame of [...profile.screens, ...(profile.details ?? [])]) {
      const name = profile.lane + '-' + frame.id + '.jpg'
      assert.equal(frame.name, name)
      shots.push(name)
      const file = await readFile(join(dir, 'screens', phase, name))
      assert.equal(hash(file), frame.sha256, 'Screenshot changed: ' + name)
      assert.deepEqual(size(file), [width, height])
      counts.captures++
    }
    for (const f of profile.screens) {
      assert.deepEqual([...f.viewport, f.dpr, f.power], [width, height, dpr, power])
      assert.equal(f.panels, f.boxes.length + f.cards.length)
      assert.equal(f.chars, Array.from(f.text).length)
      assert.equal(f.per100k, +(100000 * f.chars / (width * height)).toFixed(2))
      assert(f.checked > 0 && f.chars > 0 && f.chars <= f.charsInFlow)
      counts.checked += f.checked
      counts.minTarget = Math.min(counts.minTarget, f.minTouch)
      counts.under44 += f.small.length
      counts.clipped += f.clipped.length
      counts.maxJargon = Math.max(counts.maxJargon, f.jargon.length)
      for (const [key, count] of Object.entries(f.cues)) counts.cues[key] = (counts.cues[key] || 0) + count
      counts.hits += f.checked - f.misses.length
      counts.maxLoopingActions = Math.max(counts.maxLoopingActions, f.actionLoops.length)
      if (final) {
        assert.deepEqual(f.overflow, [0, 0])
        assert.deepEqual(f.jargon, [])
        assert.deepEqual(f.misses, [])
        assert.deepEqual(f.clipped, [])
        assert.deepEqual(f.small, [])
        assert(f.minTouch >= 44, 'Undersized target: ' + f.name)
        assert(f.actionLoops.length <= 1, 'Multiple animated actions: ' + f.name)
      }
      // Do not score the removal of advanced novice stops as a zero-copy screen.
      // Additional heir / timed / conversation frames are isolated checks.
      if (regime === 'heir' || !stages.includes(f.id) || (foundation && !['common','cave'].includes(f.id))) continue
      assert.equal(f.chars, f.charsInFlow, 'Primary text was clipped in ' + f.name)
      const key = profile.lane + '-' + f.id
      const row = grouped[key] ??= {device, regime, surface: f.scene, id: f.id}
      row[phase] = {boxes: f.boxes.length, cards: f.cards.length, panels: f.panels,
        chars: f.chars, density: f.per100k, charsInFlow: f.charsInFlow}
    }
  }
  assert.deepEqual((await readdir(join(dir, 'screens', phase))).sort(), shots.sort())
  assert.equal(new Set(shots).size, shots.length)
  if (final) for (const key of ['benefit', 'number', 'risk']) assert(counts.cues[key] > 0)
  evidence[phase] = counts
}
assert.equal(new Set(Object.values(evidence).map(p => p.sha256)).size, 3)
// Additive diagnostics, never part of the main counts. The intermediate
// negative control must actually reproduce the occlusion it documents.
const nightChecks = {}
for (const phase of ['r2b', 'r2c']) {
  const file = await read('night-' + phase + '.json'), fixed = phase === 'r2c'
  const [p] = file.profiles
  assert(file.passed && file.base === pinned && file.errors.length === 0 && file.phase === phase)
  assert.equal(file.browser, canonical.get('environment')[2])
  assert.equal(file.build.sha256 === evidence.final.sha256, fixed)
  assert.equal(step(p, 'ui-import').profileSha256, canonical.get('veteran'))
  assert.equal(step(p, 'unchanged').stones, 1000000)
  assert.deepEqual([p.width, p.height], fixed ? [320, 568] : [390, 844])
  const entries = p.steps.filter(s => s.id.startsWith('night-reading'))
  assert.equal(entries.length, fixed ? 2 : 1)
  assert.equal(entries.length, p.details.length)
  for (const sample of entries) {
    assert(sample.inside && sample.scroll.every(v => v === 0))
    assert.deepEqual(sample.actions.map(a => a.key), sample.id.endsWith('auction')
      ? ['detail','pressure','bid'] : ['detail','haggle','buy'])
    for (const a of sample.actions) {
      const [x, y, w, h] = sample.rect, [l, t, u, v] = a.rect
      const overlap = Math.max(0, Math.min(x+w,l+u)-Math.max(x,l)) * Math.max(0, Math.min(y+h,t+v)-Math.max(y,t))
      assert.equal(a.overlap, overlap)
      assert.equal(a.overlap === 0, fixed || a.key === 'detail')
      assert.equal(a.hit, fixed || a.key === 'detail')
    }
  }
  const closed = p.steps.filter(s => s.id === 'closed')
  assert(closed.length === entries.length && closed.every(s => s.toggle && s.escape && s.focusKept))
  const files = []
  for (const frame of p.details) {
    const bytes = await readFile(join(dir, 'screens', phase, frame.name))
    assert.equal(hash(bytes), frame.sha256)
    assert.deepEqual(size(bytes), [p.width, p.height])
    files.push(frame.name)
  }
  assert.deepEqual((await readdir(join(dir, 'screens', phase))).sort(), files.sort())
  nightChecks[phase] = {sha256: file.build.sha256, captures: files.length, overlaps: entries.map(s => s.actions.map(a => a.overlap))}
}
const rows = Object.values(grouped)
assert.equal(rows.length, 18)
const categories = ['all', 'market', 'cave', 'alchemy', 'desktop', 'phone', 'novice', 'veteran', 'gathering']
const summary = {}
for (const category of categories) {
  const subset = rows.filter(r => category === 'all' || r.device === category ||
    r.surface === category || r.id === category || (category === 'novice' ? r.regime !== 'veteran' : r.regime === category))
  const result = {screens: subset.length}
  for (const key of ['boxes', 'cards', 'panels', 'chars', 'charsInFlow']) {
    const [base, round1, final] = phases.map(p => subset.reduce((n, r) => n + r[p][key], 0))
    result[key] = {base, round1, final, lessPct: base ? +(100 * (base - final) / base).toFixed(1) : null}
  }
  summary[category] = result
}
for (const key of ['market', 'cave', 'alchemy', 'gathering']) {
  assert(summary[key].panels.lessPct > 0 && summary[key].chars.lessPct > 0, 'No clarity improvement for ' + key)
}
const build = await read('build-audit.json')
assert.equal(build.pinned, pinned)
assert(build.passed && !build.violations.length && !build.candidate.eager.length)
assert(build.candidate.lazy.length && !build.candidate.over500k.length && !build.candidate.warnings.length)
assert(['entryRaw','jsRaw','cssRaw','htmlRaw'].every(k => build.delta[k] <= 0))
for (const [name, seen] of Object.entries(observedBuilds)) {
  const dist = build[name].dist
  assert.equal(seen.sha256, dist.sha256, 'Screens do not match the production build: ' + name)
  assert.equal(seen.files, dist.files)
}
console.log(JSON.stringify({pinned, evidence, nightChecks, summary, rows, passed: true}, null, 2))
