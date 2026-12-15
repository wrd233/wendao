import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { readCsv } from './csv.mjs'

const digest = data => createHash('sha256').update(JSON.stringify(data)).digest('hex')
const forms = ['御剑', '斩岳', '引雷', '千蛊', '周天']
const ends = [20, 35, 50, 105, 160, 220, 280, 345, 430, 520, 615, 720, 850, 1000]
const clone = value => JSON.parse(JSON.stringify(value))

// Also used for the *download*, read from disk after a real browser run.
// Never pass result, HP, the hit ledger, a rendering context or wall time to replayArena.
export function checkRecording(engine, { replay, result }) {
  assert.equal(replay.version, 1)
  assert.equal(result.tick, replay.tick)
  assert(Number.isSafeInteger(replay.tick) && replay.tick > 0 && replay.tick <= 120 * 120)
  let last = 0
  for (const { tick } of replay.inputs) {
    assert(Number.isSafeInteger(tick) && tick >= 1 && tick >= last && tick <= replay.tick + 1)
    last = tick
  }
  assert(Array.isArray(result.log) && result.enemies.length > 0)
  assert([result.hp, ...result.enemies.flatMap(e => [e.hp, e.poise])].every(n => Number.isFinite(n) && n >= 0))
  const fresh = engine.replayArena(clone(replay))
  const calculated = clone(engine.arenaResult(fresh))
  assert.deepEqual(calculated, result, '无头复现与实际战报不一致')
  assert.equal(JSON.stringify(calculated.log), JSON.stringify(result.log), '逐击顺序或数值不一致')
  return {
    tick: result.tick, inputs: replay.inputs.length, hits: result.log.length,
    hp: result.hp, enemies: result.enemies.map(({ hp, poise }) => [hp, poise]),
    status: result.status, ledgerSha256: digest(result.log),
  }
}

function checked(engine, state) {
  return checkRecording(engine, clone({ replay: engine.exportReplay(state), result: engine.arenaResult(state) }))
}

function counters(engine) {
  // Enter the centerline on the last six dash ticks. One case on either side
  // of the white tip must not grant the same counter.
  const checks = []
  for (const [type, tick, expected, damage, poise] of [
    ['dash', 276, '极闪', 216, 1], ['guard', 271, '化解', 336, 2.5],
  ]) {
    const exercise = at => {
      const s = engine.createArena({ floor: 50, form: '御剑', stance: '甲', mode: 'manual' })
      engine.stepArena(s, at - 1)
      engine.queueInput(s, { type })
      engine.stepArena(s, 289 - s.tick)
      assert.equal(engine.exportReplay(s).inputs[0].tick, at)
      const hit = s.log.find(row => row.tick === 288 && row.kind === expected)
      checked(engine, s)
      return hit
    }
    const hit = exercise(tick)
    assert(hit)
    assert.equal(hit.damage, damage)
    assert.equal(hit.poise, poise)
    assert(!exercise(type === 'dash' ? 271 : 259), '已过期的守势不能结反击')
    assert(!exercise(type === 'dash' ? 278 : 289), '未进入窗口不能结反击')
    checks.push({ kind: expected, inputTick: tick, impactTick: 288, damage, poise })
  }
  return checks
}

function frost(engine) {
  const rows = readCsv('frost-events.csv')
  return ['甲', '乙'].map((stance, i) => {
    const sheet = rows.filter(row => row.案 === ['原局', '单改迟归'][i])
    assert.equal(sheet.length, [24, 18][i])
    const s = engine.createArena({ floor: 50, form: '御剑', stance, mode: 'manual' })
    for (const tick of [348, 1548]) {
      engine.stepArena(s, tick - 1 - s.tick)
      if (s.status !== 'running') break
      engine.queueInput(s, { type: 'art' })
    }
    if (s.status === 'running') engine.stepArena(s, 120 * 120 - s.tick)
    assert.equal(s.log.length, sheet.length)
    let removed = 0
    for (const [index, row] of sheet.entries()) {
      const hit = s.log[index]
      removed = Math.round((removed + hit.poise) * 1000) / 1000
      assert.deepEqual(
        [hit.tick, hit.kind, hit.phase, hit.damage, hit.enemyHp, hit.hp, hit.shield, removed],
        [Math.round(Number(row.秒) * 120), row.动, row.所遇, Number(row.量), Number(row.王余),
          Number(row.身余), Number(row.护余), Number(row.削定)],
        '寒潭 ' + row.案 + ' 第 ' + (index + 1) + ' 击',
      )
    }
    return { stance, ...checked(engine, s) }
  })
}

export function auditReplay(engine) {
  const trials = []
  // 14 domain kings + all peak shadows + first special + patrol + a pack in
  // each domain. The controls go in live; only exact next-tick input is saved.
  const floors = [...ends, 875, 900, 925, 950, 975, 990, 5, 10, 1, ...ends.slice(0, -1).map(n => n + 1)]
  for (const floor of floors) for (const form of forms) for (const stance of ['甲', '乙']) {
    const s = engine.createArena({ floor, form, stance, mode: 'auto' })
    engine.stepArena(s, 48)
    assert.equal(s.decisions[1].tick - s.decisions[0].tick, 24)
    assert(s.decisions.every(d => d.candidates === 9))
    const schedule = [
      [49, { type: 'hold', until: 'ice' }], [49, { type: 'mode', mode: 'manual' }],
      [50, { type: 'move', x: 1, y: -1 }], [71, { type: 'move', x: 0, y: 0 }],
      [72, { type: 'aim', x: 0, y: 1 }], [79, { type: 'point', x: 1, y: 0 }],
      [97, { type: 'dash' }], [131, { type: 'guard' }], [132, { type: 'q' }],
      [133, { type: 'artMode', art: 'shield' }], [134, { type: 'mode', mode: 'auto' }],
    ]
    for (const [tick, command] of schedule) {
      if (tick > s.tick + 1) engine.stepArena(s, tick - 1 - s.tick)
      engine.queueInput(s, command)
    }
    engine.stepArena(s, 120 * 120 - s.tick)
    assert.notEqual(s.status, 'running')
    assert.deepEqual(engine.exportReplay(s).inputs.map(row => [row.tick, row.input]), schedule)
    const { tick, hits, ledgerSha256 } = checked(engine, s)
    trials.push({ floor, form, stance, tick, hits, ledgerSha256 })
  }
  return {
    hz: 120, floors, forms, stances: ['甲', '乙'],
    recordings: trials.length, hits: trials.reduce((n, row) => n + row.hits, 0),
    matrixSha256: digest(trials), counters: counters(engine), frost: frost(engine),
  }
}
