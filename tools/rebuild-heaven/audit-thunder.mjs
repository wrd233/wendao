import assert from 'node:assert/strict'

// 对照模型 thunder.py 的输入轴。顺序：已解、入微、预先覆盖的前几击、初始耐受、可调份数。
const configs = [
  ['普通不足', '', '', 0, 44, 9],
  ['知变但最低根基', '身地时', '', 0, 44, 9],
  ['只易身', '身', '', 0, 48, 10],
  ['身地二变', '身地', '', 3, 48, 10],
  ['三变三助', '身地时', '', 3, 48, 10],
  ['临时外援铺满', '', '', 9, 48, 10],
  ['一理极致', '身地时', '身地时', 0, 44, 9],
  ['两变合用', '身地时', '身', 3, 48, 10],
]
const patches = [[70, 50], [68, 45], [68, 40]]
const methods = ['承', '引', '消']

// 模型按 (最弱余量, 余识, 总耐受, 字面序列) 降序取首。对于相同序列，终态唯一。
// 所有比较都用整数与固定汉字的码位，不用地区排序。
function stronger(a, b) {
  if (!b) return true
  for (const key of ['weakest', 'remaining', 'sum', 'play']) {
    if (a[key] !== b[key]) return a[key] > b[key]
  }
  return false
}

function enumerate(api, [, solved, mastered, cover, hp, budget], patch) {
  const options = api.THUNDER_HITS.map(({ change }, index) => methods.map(action =>
    api.thunderImpact(index, action, {
      solved: solved.includes(change), mastered: mastered.includes(change), assisted: index < cover,
      ...(patch < 2 ? { rates: patches[patch] } : {}),
    })))
  let legal = 0
  let passed = 0
  let best = null
  const plans = []
  function visit(i, remaining, body, ground, time, play) {
    if (i === 9) {
      // 先数「可付」再判胜；提前断掉的路也要计入可付序列，不能按归零剪枝。
      legal++
      const weakest = Math.min(body, ground, time)
      if (patch === 2 && hp === 44 && !mastered && solved) plans.push({ play, passed: weakest > 0 })
      if (weakest <= 0) return
      passed++
      const result = { weakest, remaining, sum: body + ground + time, play, hp: [body, ground, time] }
      if (stronger(result, best)) best = result
      return
    }
    for (const [m, { cost, damage }] of options[i].entries()) {
      if (cost <= remaining) visit(i + 1, remaining - cost,
        body - damage[0], ground - damage[1], time - damage[2], play + methods[m])
    }
  }
  visit(0, budget, hp, hp, hp, '')
  return { legal, passed, best, plans }
}

// 预先按应法锁明实助对象。这里不向正式引擎传历史版参数、预计余量或通过结论。
function setupFor(api, [name, solved, mastered, cover, hp, budget], play) {
  const aids = api.THUNDER_HITS.slice(0, cover).map(({ from, to }, i) => ({
    hit: i + 1, axis: play[i] === '引' ? to : from, kind: ['符', '丹', '阵器'][Math.floor(i / 3)], id: 'item:实助' + i,
  }))
  return { realm: 'r10.2', full: true, proof: 'event:' + name, spirit: budget * 3600, quenches: (hp - 44) * 24,
    solved: [...solved], mastered: [...mastered], collector: 'item:摄雷作品', aids }
}

function walk(api, cfg, result, pause) {
  const setup = setupFor(api, cfg, result.play)
  const before = structuredClone(setup)
  let state = api.startThunder(setup)
  assert.deepEqual([state.hp, state.remaining], [Array(3).fill(cfg[4]), cfg[5]])
  for (const action of result.play) {
    if (pause && state.steps.length) {
      const saved = JSON.parse(JSON.stringify(api.pauseThunder(state)))
      assert.equal(saved.status, 'paused')
      api.validateThunder(saved)
      state = api.resumeThunder(saved)
    }
    const next = api.strikeThunder(state, action)
    assert.equal(next.steps.length, state.steps.length + 1)
    state = next
  }
  api.validateThunder(state)
  assert.equal(state.status, 'ready')
  assert.deepEqual(state.hp, result.hp)
  assert.equal(state.remaining, result.remaining)
  assert.equal(state.spent, (cfg[5] - result.remaining) * 3600)
  assert.equal(state.captured, state.steps.reduce((total, s) => total + s.spare, 0))
  assert.deepEqual(setup, before, '正式落雷不得污染输入')
  assert.throws(() => api.strikeThunder(state, '引'), '不能二次结算最后一击')
  return state
}

export async function thunderAudit(api, compare) {
  const hits = api.THUNDER_HITS
  assert.deepEqual(hits.map(h => h.force), [17, 19, 21, 24, 26, 29, 33, 38, 46])
  assert.deepEqual(hits.map(h => h.from + h.to + h.change),
    ['身地身', '地身地', '时身时', '时地地', '身地时', '地身身', '地身时', '时身身', '身时地'])
  const rows = []
  const trace = []
  const summaries = {}
  const hand = []
  const minimum = []
  const lowLimit = []
  for (const cfg of configs) {
    const [name, solved, , , hp, budget] = cfg
    const known = hits.filter(h => solved.includes(h.change)).length
    summaries[name] = []
    for (const [patch, rates] of patches.entries()) {
      const { legal, passed, best, plans } = enumerate(api, cfg, patch)
      rows.push([name, patch, ...rates, known, hp, budget, legal, passed, best?.play ?? '', best?.weakest ?? '—'])
      summaries[name].push(passed)
      if (name === '知变但最低根基') {
        minimum.push([legal, passed])
        if (patch === 2) {
          assert.equal(plans.length, legal)
          for (const { play, passed } of plans) {
            // 在当前正式入口重走所有可付序列；断劫即停。既验证 8 条通过，也排除其余误发。
            let actual = api.startThunder(setupFor(api, cfg, play))
            for (const action of play) {
              if (actual.status !== 'active') break
              actual = api.strikeThunder(actual, action)
            }
            assert.equal(actual.status, passed ? 'ready' : 'failed', play)
            assert.equal(actual.locked, 0)
            if (passed) lowLimit.push(play)
            else assert.equal(actual.captured, 0, '败局摄雷：' + play)
          }
        }
      }
      if (patch !== 2 || !['知变但最低根基', '三变三助', '一理极致', '两变合用'].includes(name)) continue
      const state = walk(api, cfg, best, true)
      const straight = walk(api, cfg, best, false)
      assert.deepEqual(state, straight, '暂停、逐击序列化与直走结果不同：' + name)
      const trial = api.rehearseThunder(setupFor(api, cfg, best.play), [...best.play])
      assert.equal(trial.status, 'preview')
      assert.deepEqual(trial.hp, state.hp)
      assert.deepEqual([trial.spent, trial.captured, trial.locked], [0, 0, 0])
      assert.throws(() => api.validateThunder(trial), '预演不能当作正式存档')
      state.steps.forEach((s, i) => {
        const h = hits[i]
        trace.push([name, s.hit, h.force, h.from, h.change, s.action, s.paid, ...s.hp,
          s.remaining, s.spare, s.personal ? 'True' : 'False'])
      })
      hand.push({ name, play: best.play, hp: state.hp, remaining: state.remaining,
        spent: state.spent, captured: state.captured, resumeChecks: state.steps.length - 1 })
    }
  }
  assert.deepEqual(minimum, [[5123, 0], [5123, 0], [5123, 8]])
  assert.equal(new Set(lowLimit).size, 8)
  const counts = await compare('thunder.csv', '案,版本,引未熟,引熟,几处有据,耐受,可调,可付序列,可过,最稳,最弱余量', rows)
  const traces = await compare('thunder-trace.csv', '案,劫,雷,来处,变,应,付识,身,地,时,余份,余雷,是否本人解', trace)
  return { counts, traces, minimum, lowLimit, passed: summaries, hand }
}
