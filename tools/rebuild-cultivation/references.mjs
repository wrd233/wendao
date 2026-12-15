// Node-only readers. None of these numbers are supplied to train, attemptGate,
// confirmRebirth or advanceRebirth. All four CSVs have unquoted scalar cells.
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { createHash } from 'node:crypto'

export const HOUR = 3_600_000
const hashes = {}
async function table(name) {
  const url = new URL('../../docs/specs/current-design/model/results/' + name, import.meta.url)
  const raw = await readFile(url, 'utf8')
  hashes[name] = createHash('sha256').update(raw).digest('hex')
  assert(!raw.includes('"'), name + ' 格式已改变，须复核解析器')
  const [head, ...rows] = raw.trim().split(/\r?\n/)
  const fields = head.split(',')
  return rows.map((row, i) => {
    const cells = row.split(',')
    assert.equal(cells.length, fields.length, name + ' 第 ' + (i + 2) + ' 行')
    return Object.fromEntries(fields.map((key, j) => [key, cells[j]]))
  })
}

const params = await table('params.csv')
const gates = await table('standard-gates.csv')
const turns = await table('turns.csv')
const restored = await table('restore.csv')
export const fingerprint = hashes
export const rounded = n => Number(n.toFixed(8))

export function compareParams(realms) {
  assert.equal(params.length, 12)
  assert.equal(realms.length, params.length)
  for (const [r, m] of realms.entries()) {
    const p = params[r]
    const segments = p.各段 === '—' ? [] : p.各段.split(' + ').map(Number)
    assert.deepEqual([
      r, m.name, m.rate, m.q, m.segments, Number((m.q / m.rate / 3600).toFixed(6)),
      m.mindGate, m.mindRate, m.mindCap, m.external, m.fullHours, m.familiar, m.stones,
    ], [
      +p.阶位, p.名字, +p.每秒气, +p.本阶总气, segments, +p.基础工时h,
      +p.需神识, +p.每秒识, +p.识容量, +p.外供上限百分比, +p.满效时, +p.熟路倍率, +p.常业石每小时,
    ], 'params.csv 第 ' + (r + 2) + ' 行')
  }
  return { rows: params.length, fields: Object.keys(params[0]).length, differences: 0 }
}

export function compareGate(target, ready, crossed) {
  const row = gates.find(g => g.世 === '1' && g.过关前 === params[target - 1].名字)
  assert(row && row.方式 === '本人', '缺少标准关口：' + target)
  const times = [ready, crossed]
  const expected = [+row.气识首次足, +row.实际过关]
  const deltaMs = times.map((time, i) => Math.round(time - expected[i] * HOUR))
  // Standard gates are rounded to five decimal hours; half a unit is 18 ms.
  for (const delta of deltaMs) assert(Math.abs(delta) <= 18, 'V1 时点偏差超限：r' + target + ' ' + delta + 'ms')
  return {
    target, name: params[target].名字, qualifiedMs: ready, crossedMs: crossed,
    qualifiedHours: rounded(ready / HOUR), crossedHours: rounded(crossed / HOUR),
    csvHours: expected, deltaMs,
  }
}

// E2 continuous-time reference calculated independently of the domain and of
// its per-step implementation. The entrance 20 qi and six paid points use r0.
export function theoretical(r, s) {
  const k = [6, 8, 9, 10].filter(n => r >= n).length
  let ms = 0
  for (let i = 0; i <= r; i++) {
    const p = params[i]
    const qi = i === 0 ? +p.本阶总气 - 20 + 6 * 15
      : i === r ? p.各段.split(' + ').slice(0, s).reduce((v, x) => v + Number(x), 0) : +p.本阶总气
    ms += qi * 1000 / +p.每秒气 / +p.熟路倍率
  }
  return { ms: ms / (1 + 0.45 * k), k }
}

export function compareRoad(r, s, actualMs) {
  const peak = r + '.' + s
  const ref = theoretical(r, s)
  // At most one rounding millisecond per depletion boundary, never a
  // percentage-of-target allowance. No gap is absorbed into the next phase.
  const maxMs = 6 + params.slice(0, r).reduce((n, p) => n + p.各段.split(' + ').length, 0) + s
  const deltaMs = rounded(actualMs - ref.ms)
  assert(Math.abs(deltaMs) <= maxMs, 'E2 偏差超逐段取整界限：' + peak + ' ' + deltaMs + 'ms')
  const row = restored.find(row => row.加快 === '1' && row.原峰 === peak)
  assert(row && row.三小时末 === peak && +row.未解护识 === 0)
  return {
    peak, k: ref.k, actualMs, hours: rounded(actualMs / HOUR),
    E2Hours: rounded(ref.ms / HOUR), deltaMs, maxMs,
    // V1's restore.csv keeps previously learned techniques. It is NOT the
    // same input as E2's no-bonus scenario; report that difference separately.
    knownTechniqueHours: +row.复时, minusKnownTechniqueHours: rounded(actualMs / HOUR - +row.复时),
  }
}

export function compareStrategies(roads) {
  return ['C合格即转一次', '标准', 'A五分', '大乘圆满才回'].map(strategy => {
    const row = turns.find(t => t.策略 === strategy && t.种 === '17' && t.兵解次 === '1')
    assert(row, 'turns.csv 策略缺失：' + strategy)
    const actual = roads.find(r => r.peak === row.原峰)
    assert(actual, '缺同阶纯修实测：' + row.原峰)
    const recovered = +row.实复用时
    assert(Math.abs((+row.实复时 - +row.兵解时) - recovered) < 0.000015)
    return {
      strategy, peak: row.原峰, signedAtHours: +row.兵解时, actualStrategyHours: recovered,
      seenByPlayerHours: +row.看到用时, strategyGuidance: +row.引灵,
      strategyStones: +row.携石, E2RunHours: actual.hours,
      deltaHours: rounded(actual.actualMs / HOUR - recovered),
    }
  })
}

export function compareTechnique(peak, practice, known, view, unboosted) {
  const control = restored.find(row => row.加快 === '0' && row.原峰 === peak)
  assert.equal(control.复时, '')
  assert.equal(unboosted.stage, control.三小时末)
  assert.equal(unboosted.body, +control.淬数)
  assert.equal(unboosted.mind, +control.余实识)
  assert.equal(Number(unboosted.earnedQi.toFixed(2)), +control.本来气)
  const row = restored.find(row => row.加快 === '1' && row.原峰 === peak)
  const { growth, road } = known
  assert.equal(growth.r + '.' + growth.s, row.三小时末)
  assert.equal(road.protectedMind, +row.未解护识)
  assert.equal(view.bodyCount, +row.淬数)
  const mind = growth.mind + Number(growth.mindCarry.numerator) / Number(growth.mindCarry.denominator)
  assert.equal(Number(mind.toFixed(2)), +row.余实识)
  const deltaMs = Math.round(road.recoveredAtMs - +row.复时 * HOUR)
  assert(Math.abs(deltaMs) <= 18, '旧经法组偏差超过 CSV 舍入宽度：' + peak)
  return { practice, hours: rounded(road.recoveredAtMs / HOUR), deltaMs, body: view.bodyCount, mind, unboosted }
}
