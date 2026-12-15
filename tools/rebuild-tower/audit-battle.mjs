import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { readFile } from 'node:fs/promises'

// These signed columns are unquoted, single-line cells. Read references ONLY
// on the Node side; neither the UI nor the production battle engine imports a CSV.
export async function rows(file) {
  const url = new URL('../../docs/specs/current-design/model/results/' + file + '.csv', import.meta.url)
  const data = await readFile(url, 'utf8')
  return data.trim().split(/\r?\n/).slice(1).map(line => line.split(','))
}

const hash = object => createHash('sha256').update(JSON.stringify(object)).digest('hex')
const units = n => Math.round(n * 10000)

// Compare the stream the player can step through, not just two final scores.
function comparePlayback(tower, options) {
  const fast = tower.simulateBattle(structuredClone(options))
  const session = new tower.TowerBattle(structuredClone(options))
  const events = []
  for (let event; (event = session.next());) {
    events.push(event)
    assert(events.length <= fast.events.length, '逐击多出事件')
  }
  assert(fast.done && fast.events.length > 0)
  assert.equal(JSON.stringify(events), JSON.stringify(fast.events), '逐击事件序列不同')
  assert.equal(JSON.stringify(session.report()), JSON.stringify(fast), '逐击与快进战报不同')
  assert.equal(fast.seconds, fast.tick / 120)
  return fast
}

function profile(report, enemies) {
  // Overkill is not damage. Keep four decimal places through the summation.
  const bySource = { ordinary: 0, derived: 0, q: 0, magic: 0 }
  let last = 0
  for (const event of report.events) {
    assert(Number.isSafeInteger(event.tick) && event.tick >= last && event.tick <= report.tick)
    last = event.tick
    if (!Object.hasOwn(bySource, event.source)) continue
    assert(event.actual >= 0 && event.actual <= event.amount)
    bySource[event.source] += units(event.actual)
  }
  const total = Object.values(bySource).reduce((a, b) => a + b, 0)
  assert.equal(total, units(report.damage), '逐段实伤之和')
  assert.equal(total + units(report.enemyHp), enemies.reduce((n, e) => n + units(e.hp), 0), '敌方总血守恒')
  for (const key of Object.keys(bySource)) bySource[key] /= 10000
  return {
    won: report.won, seconds: report.seconds, tick: report.tick, damage: report.damage, bySource,
    hp: report.hp, enemyHp: report.enemyHp, firstKill: report.firstKill, misses: report.misses,
    breaks: report.events.filter(e => e.broken).length,
    events: report.events.length, sha256: hash(report),
  }
}

function frostReference(combat, report, name) {
  const old = combat.simulateFrost({ style: name })
  assert.deepEqual(
    report.events.map(e => [e.tick, e.amount, e.enemyHp, e.hp]),
    old.events.map(e => [e.tick, e.amount, e.foeHp, e.selfHp]), name + ' / G09 逐击核账',
  )
  if (name === '照水') {
    assert.deepEqual([report.won, report.seconds, report.events.length, report.enemyHp], [false, 14.4, 24, 163.2])
  } else {
    assert.deepEqual([report.won, report.seconds, report.events.length, report.hp], [true, 11.6, 18, 1200])
    assert.equal(report.events.find(e => e.tick === 192)?.amount, 823.68)
  }
  return { events: old.events.length, outcome: old.outcome, seconds: old.seconds }
}

async function calibrate(tower) {
  const reference = (await rows('crowd')).filter(row => row[4] === '2')
  assert.equal(reference.length, 180)
  const checked = new Set()
  for (const [shape, blood, form, move, , ...expected] of reference) {
    const style = tower.BATTLE_STYLES.find(s => tower.BATTLE_MOVES[form][s].name === move)
    assert(style && tower.CROWDS.includes(shape) && [100, 140, 180].includes(+blood))
    const match = [shape, blood, form, style].join('/')
    checked.add(match)
    const r = tower.simulateBattle(tower.crowdBattle(shape, form, style, +blood))
    assert.deepEqual([r.earlyKills, r.firstKill, r.seconds, r.misses, r.remaining], expected.map(Number), match)
  }
  assert.equal(checked.size, 6 * 3 * 5 * 2)
  return { reference: 'crowd.csv', variant: 2, checked: checked.size, differences: 0 }
}

export async function battleAudit({ tower, combat }) {
  assert.equal(tower.BATTLE_HZ, 120)
  assert.deepEqual(tower.BATTLE_FORMS, ['御剑', '斩岳', '引雷', '千蛊', '星轨'])
  assert.deepEqual(tower.BATTLE_STYLES, ['甲', '乙'])
  assert.deepEqual(tower.SIX_TRIALS, ['群敌', '双敌', '单盾', '高定王', '远近混编', '冰窗王'])
  const profiles = []
  const fixtures = {}
  const frost = {}
  const specials = []
  for (const form of tower.BATTLE_FORMS) {
    for (const style of tower.BATTLE_STYLES) {
      const move = tower.BATTLE_MOVES[form][style].name
      for (const trial of tower.SIX_TRIALS) {
        const { build, ...scene } = tower.trialBattle(trial, form, style)
        assert.deepEqual([build.attack, build.magicPower, build.body, build.q, build.magic], [480, 480, 480, false, 'attack'])
        fixtures[trial] ??= scene
        assert.deepEqual(scene, fixtures[trial], trial + ' 必须同桩')
        const report = comparePlayback(tower, { build, ...scene })
        if (trial === '冰窗王' && form === '御剑') frost[move] = frostReference(combat, report, move)
        profiles.push({ form, style, move, trial, ...profile(report, scene.enemies) })
      }
    }
    // Do not let Q mask differences in the main table. Separately exercise
    // each actual Q with defensive magic against the same unbroken opening.
    const { build, ...scene } = tower.trialBattle('高定王', form, '甲')
    const report = comparePlayback(tower, { build: { ...build, q: true, magic: 'shield' }, ...scene })
    const q = report.events.filter(e => e.source === 'q')
    assert(q.length > 0 && report.events.some(e => e.source === 'magic' && e.shield > 0), form + ' 战技与护主')
    specials.push({ form, firstQ: q[0].tick, hits: q.length, ...profile(report, scene.enemies) })
  }
  assert.equal(profiles.length, 60)
  return {
    hz: 120, fixtureBuild: { attack: 480, magicPower: 480, body: 480, q: false, magic: 'attack' },
    fixtures, profiles, wins: profiles.filter(p => p.won).length, specials, frost,
    stepEqualsFast: profiles.length + specials.length, calibration: await calibrate(tower),
  }
}
