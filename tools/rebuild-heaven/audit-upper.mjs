import assert from 'node:assert/strict'

const reload = state => JSON.parse(JSON.stringify(state))
const core = 'item:二代空核'
const relic = 'item:归云'
const gifted = 'item:候潮'

// 明确经过 G02 的 JSON 边界，再以 G04 侧录重建和按世界核平，不把界面文案当产权。
function auditBook({ book }, assets, contracts) {
  const world = contracts.decodeWorld(contracts.encodeWorld(book.world))
  const history = assets.auditHistory(world, book.history)
  assert(history.ok, JSON.stringify(history.ok ? null : history))
  const ledger = assets.reconcile({ ...book, world })
  assert(ledger.ok, JSON.stringify(ledger.ok ? null : ledger))
  const { assets: snapshot, ...log } = world
  const rebuilt = assets.rebuild(log, book.history)
  assert(rebuilt.ok, JSON.stringify(rebuilt.ok ? null : rebuilt))
  assert.deepEqual(rebuilt.world.assets, snapshot)
  assert.equal(snapshot.filter(a => a.subject === core).length, 1)
}

function refusedHeritage(api, assets, contracts, seed, trial) {
  const { world } = seed.book
  const loan = assets.propose(seed.book, {
    actor: seed.actor, world: world.world, seen: world.version, rules: world.cursor.rules,
    operation: 'op:暂借归云', subject: relic, quantity: contracts.pieces(1n),
    position: { at: contracts.ms(BigInt(world.cursor.completed.at.value) + 1n), stage: 3,
      sequence: contracts.sequence(0n), event: 'event:暂借归云' },
    action: { kind: 'loan', to: 'person:清玄', site: '清玄行囊' },
    authority: { kind: 'direct', basis: '本人确认借持' }, reason: '查借出后尚无处分权',
  }, { permitted: true })
  assert.equal(loan.kind, 'proposed')
  const cases = [
    ['借出', { ...seed, book: loan.preview }],
    ['已赠', { ...seed, relic: { ...seed.relic, subject: gifted } }],
    ['未卸', { ...seed, relic: { ...seed.relic, installed: true } }],
    ['未决洗', { ...seed, relic: { ...seed.relic, washing: true } }],
    ['无铭', { ...seed, relic: { ...seed.relic, inscription: '' } }],
  ]
  for (const [caseName, state] of cases) {
    assert(api.previewAscension(state, '铭器').blocked.length, caseName)
    assert.throws(() => api.ascend(state, '铭器', trial), caseName)
  }
  return cases.map(([name]) => name)
}

// 单测 R2 的输入也须经 R1 正式过劫。这里使用合成明证，不把预演或解题建议当作就绪状态。
function faceThunder(api, state) {
  const setup = { realm: state.realm, full: state.qi === 12787200, spirit: state.spirit, quenches: 0,
    proof: 'event:审计合证-' + state.life, solved: ['身', '地', '时'] }
  let trial = api.startThunder(setup)
  const plan = api.suggestThunder(setup)
  assert(plan && plan.length === 9)
  for (const action of plan) trial = api.strikeThunder(trial, action)
  api.validateThunder(trial)
  assert.equal(trial.status, 'ready')
  assert.equal(trial.spent, 32400)
  return { state: { ...state, spirit: state.spirit - trial.spent }, trial }
}

function gate(api, assets, contracts) {
  const { state: seed, trial } = faceThunder(api, api.newAscension())
  auditBook(seed, assets, contracts)
  const untouched = structuredClone(seed)
  const original = assets.inspect(seed.book, core, seed.actor)
  assert(original.use && original.dispose)
  assert(!assets.inspect(seed.book, gifted, seed.actor).dispose)
  // 状态仍标为就绪、九击俱在：只篡改中途一次亲历，不能过门。去掉明证也必须拒绝。
  const forged = reload(trial)
  forged.steps[4].personal = false
  const noProof = reload(trial)
  noProof.setup.proof = ''
  const invalid = [
    ['缺记录', seed, undefined, /须正式渡过九劫/],
    ['第五击非本人', seed, forged, /渡劫记录不符/],
    ['缺明证', seed, noProof, /有效明证/],
    ['神识差一', { ...seed, spirit: seed.spirit + 1 }, trial, /实耗与余识不符/],
  ]
  for (const [name, state, evidence, reason] of invalid) {
    assert.throws(() => api.ascend(state, '空核', evidence), reason, name + '：不可交割')
  }
  const refused = refusedHeritage(api, assets, contracts, seed, trial)
  const { first: arrival, domains, core: generations, laws, next } = api.quoteSource(seed.facts, seed.paid)
  assert.deepEqual([arrival, domains, generations, laws], [60, 20, 6, 6])
  const more = { domains: [...seed.facts.domains, '新域', '新域'], coreGeneration: 8,
    laws: Array.from({ length: 20 }, (_, i) => '新律-' + i) }
  const capped = api.quoteSource(more, next)
  assert.deepEqual([capped.first, capped.domains, capped.core, capped.laws, capped.gain], [0, 2, 9, 30, 41])
  assert.equal(api.quoteSource(more, capped.next).gain, 0)
  const carry = []
  for (const [choice, expected] of [['空行', []], ['空核', [core]], ['铭器', [relic]]]) {
    const quote = api.previewAscension(seed, choice)
    assert.deepEqual(quote.blocked, [])
    assert.equal(quote.gain, 92, '实核新高不要求携带')
    assert.equal(quote.daoGain, 6)
    assert.deepEqual(seed, untouched, '取消预览不得发生交割')
    const upper = api.ascend(seed, choice, trial)
    assert.deepEqual(seed, untouched)
    auditBook(upper, assets, contracts)
    api.validateAscension(upper)
    assert.equal(upper.frontier, 0)
    assert.equal(upper.archive.at(-1).frontier, seed.frontier)
    assert.throws(() => api.validateAscension({ ...upper, source: upper.source + 1 }), '拒绝无据增发仙源')
    assert.notEqual(upper.actor, seed.actor)
    const carried = [core, relic, gifted].filter(id => assets.inspect(upper.book, id, upper.actor).owner)
    assert.deepEqual(carried, expected)
    assert.deepEqual([upper.plane, upper.qi, upper.spirit, upper.stones, upper.floor, upper.epoch,
      upper.rebirths, upper.source - seed.source, upper.dao - seed.dao, upper.dust],
    ['上界', 42000000, 9500, 30000, 0, seed.epoch + 1, seed.rebirths, 92, 6, 0])
    assert.equal(api.quoteSource(upper.facts, upper.paid).gain, 0, '同一批事实不能再付')
    assert.throws(() => api.ascend(upper, choice, trial), '不能重复交割')
    assert.throws(() => api.returnMortal(upper), '未读本轮结果不能回凡')
    carry.push({ choice, carried, gain: quote.gain })
  }

  const first = api.ascend(seed, '空核', trial)
  const previous = assets.inspect(first.book, core, seed.actor)
  const migrant = assets.inspect(first.book, core, first.actor)
  assert(!previous.use && !previous.dispose && !previous.owner && migrant.owner && migrant.use)
  assert.equal(migrant.lot.asset.origin, original.lot.asset.origin)
  assert.deepEqual([first.mapped.originalGeneration, first.mapped.generation, first.mapped.qi,
    first.mapped.spirit, first.mapped.forge], [2, 1, '62', '666.5', '31'])
  const upper = api.readArrival(reload(first))
  assert.equal(upper.source, 92)
  return { upper, report: { carry, refused, rejectedTrial: invalid.map(([name]) => name),
    sourceParts: { arrival, domains, generations, laws }, core: { id: core, originalUse: previous.use, mapped: upper.mapped },
    daoGain: upper.dao - seed.dao, source: upper.source, epochDelta: upper.epoch - seed.epoch,
    rebirthDelta: upper.rebirths - seed.rebirths } }
}

function talents(api, upper) {
  const entries = Object.entries({ 返照: [12, 10], 四象: [22, 1], 种庭: [18, 1], 仙藏: [20, 6], 推演: [17, 8], 道体: [18, 20] })
  assert.deepEqual(Object.keys(api.TALENTS).sort(), entries.map(([key]) => key).sort())
  for (const [talent, [base, cap]] of entries) {
    assert.equal(api.TALENTS[talent].max, cap)
    for (let i = 0; i < cap; i++) {
      assert.equal(api.talentCost(talent, i), Math.floor(base * (5 + 4 * i) / 5), talent + '第' + (i + 1) + '阶')
    }
  }
  for (const old of ['太初道忆', '不灭阵图']) assert.throws(() => api.buyTalent(upper, old))
  const balances = [upper.source]
  let state = upper
  for (const id of ['四象', '种庭', '推演', '推演']) {
    state = api.buyTalent(reload(state), id)
    balances.push(state.source)
  }
  assert.deepEqual(balances, [92, 70, 52, 35, 5])
  assert.equal(state.talents.推演, 2)
  assert.throws(() => api.buyTalent(state, '返照'), '余额不足不能扣成负数')
  assert.equal(upper.source, 92)
  return balances
}

const guards = [
  ['磐石', '地仙', '留步', 20], ['御风', '天仙', '守中', 40], ['不灭', '金仙', '辨身', 60],
  ['归墟', '太乙真仙', '移身', 80], ['紫微', '大罗金仙', '换招', 100],
]

function passage(api, upper, rows) {
  // 同一初态分两路走到每道门：整域一次和逐层重读。两条路均须守关，不能跨过未晋阶上限。
  let whole = upper
  let split = upper
  const awards = []
  for (const [rank, [name, title, response, reward]] of guards.entries()) {
    const end = (rank + 1) * 15
    const guardian = api.guardianAt(rank)
    assert.deepEqual([guardian.name, guardian.rankName, guardian.response, guardian.reward, guardian.at],
      [name + '仙尊', title, response, reward, end])
    const before = whole.abyssSource
    whole = api.clearAbyss(whole, end)
    for (let floor = end - 14; floor <= end; floor++) {
      split = recordLayer(api, split, floor, rows)
    }
    assert.deepEqual(totals(split), totals(whole))
    assert.throws(() => api.clearAbyss(split, end + 1), '不能跳过仙尊 ' + name)
    const defeat = api.defeatGuardian(split, guards[(rank + 1) % 5][2])
    assert.deepEqual(totals(defeat), totals(split), name + ' 落败未退回域末或重复发奖')
    split = api.defeatGuardian(reload(defeat), response)
    const won = api.defeatGuardian(whole, response)
    assert.deepEqual(totals(split), totals(won))
    assert.equal(won.rank, rank + 1)
    assert.deepEqual([won.endless, won.inscriptions], [rank === 4, rank === 4])
    api.validateAscension(won)
    assert.equal(won.source - whole.source, reward)
    assert.throws(() => api.defeatGuardian(won, response), '不能重领 ' + name)
    awards.push({ end, name, rank: title, domain: whole.abyssSource - before, guardian: won.guardianSource - whole.guardianSource })
    whole = won
  }
  assert.deepEqual(totals(whole), [75, 75, 5, 53, 300, 445])
  assert.deepEqual(awards.map(a => a.domain), [11, 9, 10, 11, 12]) // 第一域含首层 +3
  assert.deepEqual(awards.map(a => a.guardian), [20, 40, 60, 80, 100])
  return { after: split, awards }
}

function totals(state) {
  return [state.floor, state.peak, state.rank, state.abyssSource, state.guardianSource, state.source]
}

function recordLayer(api, state, floor, rows) {
  const next = api.clearAbyss(reload(state), floor)
  assert.equal(next.floor, floor)
  rows.push([next.floor, next.peak, next.abyssSource - state.abyssSource, next.abyssSource])
  return next
}

function returnTrip(api, state, rows) {
  const mortal = api.returnMortal(reload(state))
  api.validateAscension(mortal)
  assert.deepEqual([mortal.plane, mortal.life, mortal.epoch, mortal.qi, mortal.spirit, mortal.stones,
    mortal.rank, mortal.peak, mortal.source, mortal.familiar, mortal.combatAttack, mortal.fruitPaid.rank - state.fruitPaid.rank],
  ['凡间', state.life + 1, state.epoch, 20, 10, 75, 5, 75, state.source, { r: 10, s: 2 }, 0, 8])
  assert.throws(() => api.returnMortal(mortal))
  // 明确给定第二次修满的合成起点，实走新九击；不把修行时长或跨世进度当成已实测。
  const { state: restored, trial } = faceThunder(api, { ...mortal, realm: 'r10.2', qi: 12787200, spirit: 32400 })
  assert.throws(() => api.ascend({ ...mortal, spirit: restored.spirit }, '空行', trial), /非大乘圆满/, '熟路不能自动再登')
  const again = api.readArrival(api.ascend(restored, '空行', trial))
  assert.deepEqual(totals(again), [0, 75, 5, 53, 300, state.source])
  api.validateAscension(again)
  let repeat = again
  for (let n = 1; n <= 75; n++) repeat = recordLayer(api, repeat, n, rows)
  assert.deepEqual(totals(repeat), totals(state))
  return { lifeDelta: mortal.life - state.life, epochDelta: mortal.epoch - state.epoch, familiar: mortal.familiar,
    combatAttack: mortal.combatAttack, realmFruit: mortal.fruitPaid.rank - state.fruitPaid.rank,
    reentryGain: again.source - mortal.source, secondTraversalGain: repeat.source - again.source }
}

function pressureAndEndless(api, after) {
  const selected = []
  for (const floor of [...Array.from({ length: 75 }, (_, i) => i + 1), 76, 90, 240, 255, 1000]) {
    const layer = api.abyssLayer(floor)
    const pressure = Math.floor((23000 + 450 * floor) * (100 + Math.max(0, floor - 75)) / 100)
    assert.equal(layer.pressure, pressure, '势压：' + floor)
    assert.equal(layer.resist, Math.min(layer.armor, 60))
    assert.equal(layer.hp, pressure * (floor % 5 === 0 ? 14 : 8), '血：' + floor)
    if (floor === 1 || floor % 15 === 0 || floor > 75) selected.push([floor, layer.pressure, layer.hp])
  }
  // 只给真实胜绩付费；不为测试压衰减而假定这套装备必过极远层。
  const endless = api.clearAbyss(after, 120)
  let segmented = after
  for (let floor = 76; floor <= 120; floor++) {
    segmented = api.clearAbyss(segmented, floor)
    assert.equal(segmented.lastLayer.n, floor)
    if (!segmented.lastLayer.won) {
      const retry = api.clearAbyss(reload(segmented), floor)
      assert.deepEqual(totals(retry), totals(segmented), '失利重试不能越层或发奖')
      break
    }
  }
  assert.deepEqual(totals(endless), totals(segmented))
  assert.deepEqual(endless.lastLayer, segmented.lastLayer)
  assert.equal(endless.source - after.source, 14 * (Math.floor(endless.floor / 15) - 5))
  const decay = [6, 16, 17, 20, 100, 100000].map(domain => {
    const expected = Math.max(1, Math.floor(14 * (domain <= 16 ? 1 : (16 / domain) ** 0.46)))
    const reward = api.abyssReward(domain, 5)
    assert.equal(reward, expected, '域奖衰减：' + domain)
    return [domain, reward]
  })
  return { selected, beyond75: { floor: endless.floor, gain: endless.source - after.source, last: endless.lastLayer }, decay }
}

async function benchmark(api, compare) {
  // V4 的二形站桩对照，不声称是对真人操作、实际擂台或随机胜率的测量。
  const battles = []
  const wins = {}
  for (const step of [0, 25, 12]) {
    const totals = [0, 0, 0, 0, 0]
    for (let n = 1; n <= 75; n++) {
      const rank = step === 0 ? 0 : Math.floor((n - 1) / 15)
      for (const form of ['御剑', '千蛊']) {
        for (const kit of [0, 15, 30, 45, 60]) {
          const b = api.abyssBenchmark(n, rank, form, kit, step)
          assert.equal(b.resist, Math.min(60, Math.max(0, (form === '御剑' ? b.armor : b.poison) - kit)))
          battles.push([step, n, rank, form, kit, b.pressure, b.ward, b.weather, b.beats, b.hits, Number(b.won)])
          if (b.won) totals[kit / 15]++
        }
      }
    }
    wins[step] = totals
  }
  const golden = await compare('abyss.csv', '版,层,阶,兵,准备,势压,护,候,式,受击,胜', battles)
  return { golden, wins }
}

export async function upperAudit(api, assets, contracts, compare) {
  const { upper, report } = gate(api, assets, contracts)
  const balances = talents(api, upper)
  assert.equal(api.returnMortal(upper).rank, 0, '太初真仙已读后可回凡，不要求先晋地仙')
  assert.throws(() => api.returnMortal({ ...upper, pending: ['炼器'] }), '未结事务不能回凡')
  const limit = Math.floor(4800 * upper.stones / (7200 + upper.stones))
  const carried = api.returnMortal(upper, limit)
  assert.equal(carried.stones, 75 + limit)
  assert.throws(() => api.returnMortal(upper, limit + 1), '不能超额传石')
  auditBook(carried, assets, contracts)
  api.validateAscension(carried)
  assert.throws(() => api.returnMortal(upper, 1, core), '不可并带主传与钱袋')
  const sealed = api.returnMortal(upper, 0, core)
  const inBag = assets.inspect(sealed.book, core, sealed.actor)
  assert(inBag.owner && !inBag.dispose, '受封主传不能重复处分')
  const rows = []
  const { after, awards } = passage(api, upper, rows)
  const trip = returnTrip(api, after, rows)
  const ledger = await compare('abyss-ledger.csv', '层,已胜,新得,总得', rows)
  return { gate: report, balances, awards, abyssSource: after.abyssSource, guardianSource: after.guardianSource,
    ledger, trip: { ...trip, carryLimit: limit }, pressure: pressureAndEndless(api, after), benchmark: await benchmark(api, compare) }
}
