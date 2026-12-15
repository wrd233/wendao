import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { loadDomains } from './domains.mjs'
import { firstGate, noBoost, originalPeaks, standard } from './first-life.mjs'
import {
  compareParams, compareRoad, compareStrategies, compareTechnique, fingerprint, HOUR, rounded,
} from './references.mjs'

const [C, R, combat, assets] = await loadDomains()
const parameters = compareParams(C.REALMS)
const { intro, landed } = firstGate(C, combat)
const { peaks, gatesAt, storms } = originalPeaks(C, landed)
const controls = { 8: noBoost(C, 8), 12: noBoost(C, 12) }
const span = 3 * HOUR
const digest = state => createHash('sha256').update(JSON.stringify(state)).digest('hex')

// Compare complete, independently advanced ledgers. Cut immediately before,
// on, and after every actual stage edge plus irregular millisecond intervals.
function partitions(start, whole) {
  const ends = new Set([1, 240_000, span])
  for (const step of whole.road.steps) {
    for (const delta of [-1, 0, 1]) ends.add(step.elapsedMs + delta)
  }
  let seed = 17
  for (let i = 0; i < 31; i++) {
    seed = (Math.imul(1664525, seed) + 1013904223) >>> 0
    ends.add(1 + seed % span)
  }
  let split = start
  let last = 0
  const cuts = [...ends].sort((a, b) => a - b)
  for (const end of cuts) {
    const prior = JSON.parse(JSON.stringify(split))
    split = R.advanceRebirth(prior, end - last)
    last = end
  }
  assert.deepEqual(split, whole, '任意分段与整段状态不一致')
  assert.equal(digest(split), digest(whole), '序列化后账本不一致')
  return { cuts: cuts.length, equal: true, sha256: digest(whole) }
}

function checkRoad({ growth, gates }) {
  const old = R.newRebirth(growth, gates, 17)
  const original = digest(old)
  const preview = R.previewRebirth(old, { startEarly: true, emptyBoundary: true, useLaw: true })
  assert(preview.canConfirm, preview.blockers.join('；'))
  assert.equal(preview.pages.length, 4)
  assert.equal(digest(R.cancelRebirth(old)), original, '预览或取消产生了副作用')
  const start = R.confirmRebirth(old, preview)
  assert.equal(digest(old), original)
  assert.equal(start.life, 2)
  assert.equal(start.road.elapsedMs, 0)
  assert(start.irreversible && start.archive.length === 1)
  assert.equal(start.fruit, preview.gain)
  assert.equal(new Set(start.fate.seats.map(s => s.fate)).size, 3)
  assert.equal(start.fate.chosen, null)

  const whole = R.advanceRebirth(start, span)
  const t = whole.road.recoveredAtMs
  assert(t > HOUR && t < span, '复境超窗：' + JSON.stringify(whole.road.target))
  const before = R.advanceRebirth(start, t - 1)
  assert.equal(before.road.recoveredAtMs, null, '提前一毫秒宣布复境')
  const hit = R.advanceRebirth(before, 1)
  assert.equal(hit.road.recoveredAtMs, t)
  assert.equal(hit.growth.elapsedMs - growth.elapsedMs, t)
  assert.deepEqual([hit.growth.r, hit.growth.s], [growth.r, growth.s])
  assert.deepEqual([hit.road.status, hit.road.protectedMind, hit.road.investedQi], ['recovered', 0, 0])
  assert.equal(hit.road.mindCarry.numerator, '0')
  assert.equal(hit.growth.fate, null, '未选天命不得提前生效')
  assert.deepEqual(hit.fate, start.fate)
  assert.equal(C.growthView(hit.growth).stoneCount, 75)
  assert(assets.reconcile(hit.growth.book).ok)
  const match = compareRoad(growth.r, growth.s, t)
  assert.equal(hit.road.k, match.k)
  const split = partitions(start, whole)

  // The independent V1 restoration sweep retains the old ordinary practice.
  // It is an extra input to *this comparison only*, not a multiplier for E2.
  const practice = gates.passed.includes(6) ? 12 : 8
  const known = R.advanceRebirth({ ...start, growth: C.setSupply(start.growth, { practice }) }, span)
  const technique = compareTechnique(match.peak, practice, known, C.growthView(known.growth), controls[practice])
  const row = { ...match, split, technique }
  if (growth.r === 5 && growth.s === 0) {
    const crossing = hit.road.steps.find(step => step.to.r === 2)
    assert(crossing && crossing.protectedMind > 0 && crossing.mind < 120)
    const just = R.advanceRebirth(start, crossing.elapsedMs)
    assert.equal(just.road.protectedMind, 0)
    assert.equal(just.growth.mind, crossing.mind)
    const signed = R.chooseRebirthFate(just, just.fate.seats[0].fate)
    assert.equal(signed.growth.mind, just.growth.mind)
    assert.equal(signed.road.elapsedMs, just.road.elapsedMs)
    assert.equal(R.advanceRebirth(signed, span - crossing.elapsedMs).road.recoveredAtMs, t)
    row.first = {
      gain: preview.gain, seats: start.fate.seats, steps: hit.road.steps,
      mindBeforeRelease: crossing.mind, protectedAtGate: crossing.protectedMind,
      mindAfterRelease: just.growth.mind, protectedAfterRelease: just.road.protectedMind,
    }
  }
  return row
}

const roads = peaks.map(checkRoad)
const strategies = compareStrategies(roads)
const { gates, ...inputs } = standard(C, assets, landed)
const milestones = [intro.gate, ...gates]
const checks = {
  comparedPeaks: roads.length,
  splitIntervals: roads.reduce((n, row) => n + row.split.cuts, 0),
  maxDeltaMs: Math.max(...roads.map(row => Math.abs(row.deltaMs))),
  maxKnownDeltaMs: Math.max(...roads.map(row => Math.abs(row.technique.deltaMs))),
}
const report = {
  schema: 'G11/1', node: process.version, simulatedTime: true, seed: 17,
  referenceSHA256: fingerprint, parameters, intro, V1: { milestones, ...inputs },
  neutral: { gatesAt, storms, roads, checks }, strategies,
  limits: [
    '时间为模拟毫秒，不是玩家操作实测；首局静守实过，试碑不充当首塔。',
    'V1 对照只复算首世三关，600 石为独立合成常业留款；不模拟订单或整世现款。',
    '纯修样本取自身零增益。高阶以 D3 上游实事合成输入取得实证，预准空辟与旧法，不代渡飞升。',
    'restore.csv 保留旧经法，另行实跑；turns.csv 还含引灵、外供与日程，仅列不同配置差值。',
  ],
}
// Keep stdout a single JSON document: node .../simulate.mjs > result.json
const lines = [
  'G11 · 真实领域推进，模拟用时（小时）',
  'V1 首世   气识齐     落境       standard-gates.csv 落境  偏差(ms)',
  ...milestones.map(g => g.name + '  ' + g.qualifiedHours.toFixed(5) + '  ' +
    g.crossedHours.toFixed(5) + '  ' + g.csvHours[1].toFixed(5) + '  ' + g.deltaMs[1]),
  '六穴 ' + intro.openedMs + 'ms；筑基含守雷 ' + intro.actualMinutes.toFixed(5) + ' 分钟',
  '旧峰   k  纯修实测    E2 算例     带旧法实测   restore.csv',
  ...roads.map(row => [row.peak, row.k, row.hours.toFixed(6), row.E2Hours.toFixed(6),
    row.technique.hours.toFixed(6), row.knownTechniqueHours.toFixed(5)].join('  ')),
  'restore.csv 另核 16 行不加速组：三小时均在筑基初，未复旧峰。',
  'turns.csv（不同配置，只比较）   旧峰   实复用时   纯修差值(h)',
  ...strategies.map(s => [s.strategy, s.peak, s.actualStrategyHours, s.deltaHours].join('  ')),
  'params.csv ' + parameters.rows + '×' + parameters.fields + ' 字段零差异；' +
    checks.comparedPeaks + ' 峰 ' + checks.splitIntervals + ' 段与整段同账；E2 最大偏差 ' +
    rounded(checks.maxDeltaMs) + ' ms。',
]
console.error(lines.join('\n'))
console.log(JSON.stringify(report, null, 2))
