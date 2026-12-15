import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'

// Independent signed targets are only read AFTER generating the actual rows.
// No fixture is copied or re-exported by the game or its UI.
function compare(file, header, actual, required) {
  const source = new URL('../../docs/specs/current-design/model/results/' + file + '.csv', import.meta.url)
  const lines = readFileSync(source, 'utf8').replace(/^\uFEFF/, '').trimEnd().split(/\r?\n/)
  assert.equal(lines.shift(), header, file + ': unexpected schema')
  assert.equal(lines.length, required, file + ': reference rows')
  assert.equal(actual.length, required, file + ': generated rows')
  actual.forEach((row, i) => {
    const requested = lines[i].split(',')
    assert.equal(requested.length, header.split(',').length, file + ': malformed CSV')
    assert.deepEqual(row.map(v => String(v ?? '')), requested, file + ' line ' + (i + 2))
  })
  return lines.length
}

// F2: reconstruct actions separately. Auditing CSV's verdict against itself would hide charging errors.
function arrangements(dao) {
  const old = { key: '渡口回锋', kind: '权柄', dao: '剑', level: 4, target: '渡口' }
  const fresh = { ...old, key: '冰墙创锋', target: '冰墙', known: false }
  const canal = { key: '牵水', kind: '权柄', dao: '阵', level: 4, target: '故岸' }
  const ice = { ...canal, target: '冰墙', known: false }
  const star = { key: '借宿', kind: '借', dao: '星', level: 2, target: '回锋', channel: '斗' }
  const guard = { key: '斗位', kind: '原位', dao: '星', level: 2, target: '原护', channel: '斗' }
  const unite = { key: '归一', kind: '法', channel: '回锋' }
  const near = { key: '咫尺', kind: '法', channel: '回锋' }
  const reply = { ...near, channel: '回报' }
  const fire = { key: '逆转', kind: '法', channel: '火' }
  const flag = { key: '自主旧旗', kind: '定法', dao: '阵', level: 2, target: '故岸', sealed: true }
  const tiers = Object.fromEntries(dao.DAOS.map(d => [d, 5]))
  const cases = [
    [8, '剑', [old, canal, star]], [8, '剑', [old, ice, star]], [8, '剑', [fresh, canal, star]],
    [8, '阵', [fresh, canal, star]], [8, '阵', [old, ice, star]], [8, '阵', [old, ice, star], false],
    [8, '剑', [old, canal, star, guard]], [8, '剑', [old, canal, star, unite]], [9, '剑', [old, canal, star, unite]],
    [9, '剑', [old, canal, star, unite, reply]], [9, '剑', [old, flag, star, unite, near]],
    [9, '剑', [old, flag, star, unite, reply]], [9, '剑', [star, unite, reply, fire]],
    [9, '商', [unite, reply, { key: '离身一律', kind: '定法', dao: '剑', level: 4 }]],
    [4, '剑', [old]], [5, '通', [{ key: '两技相接', kind: '通余' }, flag, old]],
  ]
  return cases.map(([r, main, uses, anchor = true]) => {
    const review = dao.auditCapacity({ r, main, tiers, uses, anchor })
    return [r, main, Number(anchor), uses.map(u => u.key + '→' + (u.channel || u.target || '')).join('·'),
      review.used, review.laws, review.verdict]
  })
}

const situation = value => value.toString(2).padStart(3, '0')
export function auditDao(dao) {
  const routes = [], missing = [], reach = [], policies = [], examples = []
  let nonSpecialtyChecks = 0
  for (const path of [...'剑丹阵宗商星脉通']) {
    for (const { name, result } of dao.alternativeScenarios(path)) {
      missing.push([path, name, result.reached, result.missing])
      if (name !== '去九项') continue
      for (const step of result.steps) {
        routes.push([path, step.from, step.to, step.gate, step.qi, step.mind, step.paid, step.ordinary, step.sequence,
          step.proved, step.used, step.budget, step.added.map(f => f.name + '←' + f.inputs.join('+')).join('；')])
      }
    }
    for (const other of dao.DAOS.filter(d => d !== path)) {
      const without = [other, ...dao.OPTIONAL_SYSTEMS]
      assert.equal(dao.checkRoute(path, { without }).reached, 11, path + ' cannot require ' + other)
      ++nonSpecialtyChecks
    }
    const p = dao.possibleProofs(path)
    const nominal = p.solutions[0].map(m => m.join(''))
    const ways = p.branches.reduce((sum, choices) => sum + choices.reduce((prod, a) => prod * a.length, 1), 0)
    const viableNominal = p.roots.filter(r => nominal.includes(r.join(''))).length
    reach.push([path, p.fixed, p.roots.length, p.candidates, nominal.length, viableNominal, ways, p.roots[0].join('')])
    p.branches[0].forEach((answers, i) => {
      const first = answers[0]
      assert.ok(dao.resolveTrial(path, i, first).every(Boolean))
      policies.push([path, p.roots[0].join(''), situation(i), first.join(''), dao.adjustments(path, p.roots[0], first), answers.length])
    })
    p.examples.forEach(e => examples.push([path, e.count, e.axis, situation(e.then), situation(e.now),
      e.before.join(''), e.after.join('')]))
  }
  const arrangementsRows = arrangements(dao)
  assert.equal(nonSpecialtyChecks, 49)
  const nine = dao.findNine()
  assert.equal(nine.passed, 8)
  assert.equal(nine.legal, 5123)
  assert.equal(dao.findNine(0).passed, 0)
  return {
    routes: compare('routes', '道,从境,至境,关,所用气,所需识,护识,普通雷余,九劫次序,证到,同时承,可承,此段新有', routes, 88),
    missing: compare('missing', '道,情形,实际止境,首缺', missing, 80),
    capacity: compare('capacity', '境,主,实锚,使用,承载,律,判断', arrangementsRows, 16),
    reach: compare('reach', '路径,定死不变能守八况,可作起势,起势总数,名义局能过,只从名义胜局挑起势能通盘,完整应变表数,一张有解的起势', reach, 8),
    policies: compare('policy', '路径,起势,处境,终局选择,修正量,可选数', policies, 64),
    counterexamples: compare('counter', '路径,合看,所变,旧,今,旧可今不可,今可', examples, 48),
    differences: 0, nonSpecialtyChecks, nine,
    upperBound: dao.tryLoadout(dao.DAOS, 11),
    examples: missing.filter(row => row[0] === '通'),
  }
}
