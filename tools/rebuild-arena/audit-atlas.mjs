import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { readCsv } from './csv.mjs'

// Independent fixed U2 checks: SHA-256 of the reference model, NOT the TS
// results. Reproduce in docs/specs/current-design/model with python -B:
// from fight import phase
// from hashlib import sha256
// h = sha256()
// for beat in range(period):
//   for kind in kinds:
//     for c in powers:
//       n, x = phase(domainIndex, beat, kind, c)
//       h.update(f'{x}{n},'.encode())
// print(h.hexdigest())  # domainIndex counts from 0.
// The onset list tests UI cues separately; it isn't used to compute damage.
const kinds = [...'去回扫劈霆余蛊爆环束神', '返击', '借剑']
const powers = [24, 80, 81, 82, 85, 86, 109, 110, 130, 151, 152, 250]
const clocks = [
  [20, 60, '0遮 12露', '8ca627f8166a0eac3a62917f35145370ca7fafa7ceb348a0336332aa0bbd2ad7'],
  [35, 40, '12焰 24露', '4a0f5f6c9aa25d99557cbff0ec796e76dd7ea78380dc76b9e2d06b4d894614f4'],
  [50, 60, '6冰 14露 26冰 34露', '9b6e063681f650b4fdf50be1393165a25f8a2efee480aafc2aa418202bd2c8b7'],
  [105, 40, '0群 26濯', '0e2e333a9da93cc55515a0d693147b036b8552b6f959e4fb84741d0f19354394'],
  [160, 60, '0应 40露', '662aafc0fb68bc598df8c5486ab15f38b198037a33c52c78b5556380ffa15025'],
  [220, 40, '0渡 12落', '2a76812be06c34c33c550251fcc8604f0850865f4cb7d8da4791fceb21c22131'],
  [280, 20, '0影 10真', '66602c7f105133e21390370761703338748a252c75f2ed6a3673fb7ef90d08fd'],
  [345, 30, '0迁 9露', '121cc002316cd21fadb2961944eecd5808cc7916684c55b7299f8df3ca9fdd44'],
  [430, 20, '0潮 10逐', '66153449e37bdfe55a893d9fbff3f5323a4d2e19c079b84ef2fcaa9af18c71c9'],
  [520, 40, '0截 24舟', '73c33b9dcb1b4fc9f84174b42ca243bb466babb75df4a7ad499c50d80abe57c1'],
  [615, 60, '0蔽', 'bd2fc426013f32d32827c72722a85b736f77be1a50225d43b8db4a4b5792d087'],
  [720, 20, '0离 11会', '0b7274ab6fc71bfa8d077993e68aa3647998dd8d2616ce05da8492cb36a71dab'],
  [850, 40, '0幼 20成', '573d139c60f42f01ae932674008a1ee6ca1b0405cb3cc61a7bb68538cf36fb58'],
  [1000, 60, '0云 10露 20隙 40返', '0d39dae04b389f66cde1d56baec86b7e4b759ea2e6c8b2e937035ea08ed27cee'],
]

function auditClocks({ towerPhase, towerForecast }) {
  let samples = 0
  let onsets = 0
  for (const [floor, period, edges, expected] of clocks) {
    const hash = createHash('sha256')
    for (let beat = 0; beat < period; beat++) {
      let row = ''
      for (const kind of kinds) for (const power of powers) {
        const first = towerPhase(floor, 12 * beat, kind, power)
        row += first.name + first.percent + ','
        for (let step = 1; step < 12; step++) {
          const same = towerPhase(floor, 12 * beat + step, kind, power)
          if (same.name !== first.name || same.percent !== first.percent) {
            assert.fail([floor, '拍内跳相', beat, step, kind, power].join('/'))
          }
        }
        samples += 12
      }
      hash.update(row)
    }
    assert.equal(hash.digest('hex'), expected, '逐拍倍率偏离 fight.py：' + floor)
    for (const edge of edges.split(' ')) {
      const tick = (period + Number(edge.slice(0, -1))) * 12
      const tag = edge.at(-1)
      assert.equal(towerForecast(floor, tick).now, tag, '相位未到：' + floor + edge)
      assert.notEqual(towerForecast(floor, tick - 73).next, tag, '预报过早：' + floor + edge)
      for (let left = 72; left > 0; left--) {
        const tell = towerForecast(floor, tick - left)
        assert.equal(tell.next, tag, '前兆有误：' + floor + edge)
        assert.equal(tell.inTicks, left, '前兆错刻：' + floor + edge)
      }
      onsets++
    }
  }
  return { domains: clocks.length, samples, onsets, warningTicks: 72 }
}

function auditVisits({ TOWER_DOMAINS, towerSamplePlan, towerVisit }) {
  const samples = new Set()
  let paths = 0
  for (const d of TOWER_DOMAINS) {
    const plan = towerSamplePlan(d.id)
    assert.equal(plan.coreAt, d.end)
    assert.equal(plan.sample, d.sample)
    assert(plan.use && !plan.mainIngredient && plan.perUse === 1 && plan.firstClearCount === 3 && !plan.coins)
    samples.add(plan.sample)
    const untouched = towerVisit(d.id)
    assert.equal(untouched.stage, '原状')
    assert.equal(untouched.choices.length, d.branches.length)
    let alternatives = 0
    for (const first of untouched.choices) {
      const revisit = towerVisit(d.id, { domain: d.id, first, factId: 'first/' + d.id })
      assert.equal(revisit.stage, '再访')
      assert.notEqual(revisit.site, untouched.site)
      alternatives += revisit.choices.length
    }
    assert.equal(alternatives, 2, d.label + '两路')
    assert.deepEqual(towerVisit(d.id), untouched, '读取不推进首访')
    paths += alternatives
  }
  assert.equal(samples.size, 14)
  return { samples: samples.size, revisitPaths: paths }
}

export function auditAtlas(content) {
  const atlas = content.generateTowerAtlas()
  const tower = readCsv('tower.csv')
  const encounters = readCsv('encounters.csv')
  assert.equal(atlas.length, 1000)
  assert.equal(tower.length, atlas.length)
  assert.equal(encounters.length, atlas.length)
  const counts = { kings: 0, summits: 0, snake: 0, patrols: 0, groups: 0 }
  const variants = new Set()
  const seen = []
  const perDomain = content.TOWER_DOMAINS.map(() => new Set())
  let previous
  for (const [i, site] of atlas.entries()) {
    const n = i + 1
    assert.equal(site.floor, n)
    const common = {
      层: String(n), 域: site.zone, 本层势压: String(site.pressure), 原势压: String(site.rawPressure),
      总血百份: String(site.hpPercent), 首领: site.boss, 初遇需赴战: String(+site.firstEncounter), 极境: String(+site.extreme),
    }
    assert.deepEqual(common, tower[i], 'tower.csv 层 ' + n)
    assert.deepEqual({
      ...common, 阵形: site.formation, 职责半队: site.roles, 敌: site.foes,
      入阵: site.arrival, 域法: site.mark, 核心样品: site.sample,
    }, encounters[i], 'encounters.csv 层 ' + n)
    assert.equal(site.enemies.reduce((sum, e) => sum + e.hp4, 0), site.pressure * site.hpPercent * 100, '总血 ' + n)
    assert.deepEqual(content.towerFloor(n), site, '按层读取与独立生成必须一致 ' + n)
    if (site.boss !== '群') {
      assert.equal(site.enemies.length, 1)
      if (site.boss === '玄鳞妖蟒') counts.snake++
      else if (site.boss === '峰影') counts.summits++
      else if (site.boss === '巡王') counts.patrols++
      else counts.kings++
      continue
    }
    counts.groups++
    assert.equal(site.enemies.length, 6)
    assert.equal(site.enemies.map(e => e.role).join(''), site.roles.repeat(2))
    const delay = site.arrival === '分流' ? 96 : site.arrival === '后至' ? 192 : 0
    assert.deepEqual(site.enemies.map(e => e.spawnTick), [0, 0, 0, delay, delay, delay])
    const key = [site.formation, site.roles, site.arrival].join('/')
    assert(!seen.slice(-36).includes(key), '近 36 群重复：' + n)
    assert(!previous || (site.formation !== previous.formation &&
      (site.roles !== previous.roles || site.arrival !== previous.arrival)), '相邻群缺变化：' + n)
    seen.push(key)
    variants.add(key)
    perDomain[site.domain - 1].add(key)
    previous = site
  }
  assert.deepEqual(counts, { kings: 14, summits: 6, snake: 1, patrols: 179, groups: 800 })
  const localVariants = perDomain.reduce((sum, set) => sum + set.size, 0)
  assert.equal(variants.size, 90)
  assert.equal(localVariants, 679)
  return {
    towerRows: tower.length, encounterRows: encounters.length, comparedCells: 22000, mismatches: 0,
    seed: 812, ...counts, variants: variants.size, localVariants,
    phases: auditClocks(content), ...auditVisits(content),
  }
}
