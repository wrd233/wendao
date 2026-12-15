import assert from 'node:assert/strict'
import { battleAudit, rows } from './audit-battle.mjs'
import { loadDomains } from './server.mjs'

const api = await loadDomains()
const { contracts, assets, treasures: gear, tower } = api

function balances(book) {
  const world = contracts.decodeWorld(contracts.encodeWorld(book.world))
  const audit = assets.auditHistory(world, book.history)
  assert(audit.ok, JSON.stringify(audit.ok ? null : audit))
  const ledger = assets.reconcile(book, 'world')
  assert(ledger.ok, JSON.stringify(ledger.ok ? null : ledger))
  const totals = {}
  for (const row of ledger.rows) {
    assert.equal(row.closing.stock.unit, 'piece')
    const name = row.material.name
    totals[name] = (totals[name] ?? 0) + Number(row.closing.stock.value)
  }
  return totals
}

async function gearAudit() {
  const source = await rows('relics')
  const five = gear.REPRESENTATIVES
  assert.deepEqual(five.map(r => r.name), ['青竹剑', '玄铁重刀', '引雷珠', '翠雾葫', '缺月规'])
  assert.equal(new Set(five.map(r => r.subject)).size, 5)
  for (const r of five) {
    const row = source.find(([type]) => type === r.type)
    assert.deepEqual([row[2], row[4], row[5]], [r.name, '兵', r.form])
  }

  const seed = gear.createTreasury()
  const selection = ['blood', 'rich', 'dew']
  const trialKit = gear.lockPills(seed, '审计试影', selection, true)
  const option = tower.trialBattle('群敌', '御剑', '甲')
  const report = tower.simulateBattle({ ...option, build: { ...option.build, pills: gear.activePills(trialKit) } })
  assert.deepEqual(gear.settleBattle(trialKit, '审计试影', report.tick, report.triggers, true), seed, '试影不能真耗或训练')

  const locked = gear.lockPills(seed, '审计首战', selection)
  const locks = gear.gearView(locked).pills.filter(p => p.locked).map(p => p.id)
  assert.deepEqual(locks.sort(), ['dew', 'rich'])
  const actual = tower.simulateBattle({ ...option, build: { ...option.build, pills: gear.activePills(locked) } })
  assert.deepEqual(actual.triggers.map(e => e.name), ['燃血'])
  let state = gear.settleBattle(locked, '审计首战', actual.tick, actual.triggers)
  assert.deepEqual(gear.settleBattle(state, '审计首战', actual.tick, actual.triggers), state)
  const spent = gear.gearView(state).pills
  assert(spent.every(p => p.locked === 0))
  assert.deepEqual(['blood', 'rich', 'dew'].map(id => spent.find(p => p.id === id).count), [2, 0, 1])

  const levels = []
  for (let n = 1; n <= 10; n++) {
    const before = gear.gearView(state)
    state = gear.upgradeBox(state)
    const view = gear.gearView(state)
    const cost = { level: view.box, soul: before.soul - view.soul, stone: before.stone - view.stone }
    assert.deepEqual(cost, { level: n, soul: 8 * n, stone: 12 * n })
    levels.push(cost)
  }
  assert.throws(() => gear.upgradeBox(state))
  state = gear.equipForm(state, '斩岳', '甲')
  const { equipped: [item], stone, soul } = gear.gearView(state)
  assert.deepEqual([stone, soul, item.stars, item.temper, item.z, item.d], [0, 0, 1, 0, 4, 6])
  const contribution = gear.gearContribution(item.z, item.d)
  assert.deepEqual(contribution, { attack: 4.6, damage: 5.8, hp: 5.8 })
  const unworn = gear.equipForm(state, '御剑', '甲')
  const given = gear.transferGear(unworn, item.id, 'person:清玄', 'gift')
  assert.throws(() => gear.equipForm(given, '斩岳', '甲'))
  const gifted = gear.original(given, item.id)
  const refined = gear.refineGear(unworn, item.id)
  assert.deepEqual([gifted.stars, gifted.temper, refined.stars, refined.temper], [1, 0, 1, 0])
  balances(given.book)
  const recycled = balances(refined.state.book)
  assert.equal(recycled.器魄, 25)
  return {
    relics: five.map(r => r.name), levels, paid: { soul: 440, stone: 660 },
    real: [item.stars, item.temper], borrowed: [item.z, item.d], contribution,
    gifted: [gifted.stars, gifted.temper], refined: [refined.stars, refined.temper, refined.soul],
    pills: { locks, triggers: actual.triggers, unusedReturned: ['玉露'], trialSpent: 0 },
  }
}

async function frontierAudit() {
  const reference = (await rows('tower')).slice(0, 50)
  const encounters = (await rows('encounters')).slice(0, 50)
  assert.equal(reference.length, 50)
  assert.equal(encounters.length, 50)
  const floors = reference.map((row, i) => {
    const site = tower.towerFloor(i + 1)
    const head = [site.floor, site.region, site.pressure, site.rawPressure, site.hpPercent, site.enemy,
      Number(site.modelGate), 0].map(String)
    assert.deepEqual(head, row, 'tower.csv 第' + (i + 1) + '层')
    assert.deepEqual([...head, site.formation, site.roles, site.squad.join('、'), site.tempo, site.phase, site.sample],
      encounters[i], 'encounters.csv 第' + (i + 1) + '层')
    assert.equal(site.gate, site.floor === 5 || site.floor === 50)
    return site
  })

  const build = { form: '御剑', style: '乙', attack: 1200, body: 1200 }
  const gate5 = tower.pushFrontier(tower.createFrontier(), build)
  assert.deepEqual([gate5.cleared, gate5.status, gate5.travelSeconds], [4, 'gate', 120])
  const one = tower.waitFrontier(gate5, 1)
  assert.equal(one.creditSeconds, 4)
  const full = tower.waitFrontier(one, 599)
  assert.equal(full.creditSeconds, 1800)
  const through5 = tower.enterFrontier(full, build)
  assert.deepEqual([through5.cleared, through5.creditSeconds], [5, 1800])
  const gate50 = tower.pushFrontier(through5, build)
  assert.deepEqual([gate50.cleared, gate50.status, gate50.spentSeconds, gate50.creditSeconds], [49, 'gate', 1560, 240])
  const held = tower.waitFrontier(gate50, 120)
  assert.equal(held.creditSeconds, 720)
  assert.equal(tower.waitFrontier(tower.pauseFrontier(held), 600).creditSeconds, 720)
  const final = tower.enterFrontier(held, build)
  assert.deepEqual([final.status, final.cleared, final.travelSeconds, final.creditSeconds], ['complete', 50, 120, 720])
  const noWait = tower.enterFrontier(tower.pushFrontier(tower.enterFrontier(gate5, build), build), build)
  assert.deepEqual([noWait.travelSeconds, noWait.spentSeconds, noWait.battleTicks], [1680, 0, final.battleTicks])
  assert.equal(final.route.length, 50)
  const trace = final.route.map((step, i) => {
    const site = floors[i]
    const seconds = site.gate ? 0 : site.floor % 5 === 0 ? 60 : 30
    assert.deepEqual([step.floor, step.outcome, step.roadSeconds + step.savedSeconds, step.ticks],
      [i + 1, 'win', seconds, noWait.route[i].ticks])
    assert(step.ticks > 0 && (i < 5 || step.roadSeconds === 0))
    return { floor: step.floor, region: site.domain, pressure: site.pressure, via: step.via, ticks: step.ticks,
      travelled: step.roadSeconds, saved: step.savedSeconds, prizes: step.prizes.map(p => [p.name, p.quantity]) }
  })
  assert.equal(trace.reduce((n, step) => n + step.ticks, 0), final.battleTicks)

  // Branch the exact same checkpoint; the loss is evidence, not a hidden restart of the successful run.
  const equal = { ...build, attack: 480, body: 480 }
  const estimate = tower.estimateFloor(50, equal)
  assert.deepEqual(estimate, { ratio: 1, advice: '尚无把握' })
  assert.equal(tower.estimateFloor(50, { attack: 552, body: 552 }).advice, '可试一战')
  const loss = tower.enterFrontier(held, { ...equal, style: '甲' })
  assert.deepEqual([loss.cleared, loss.status, loss.last.ticks, loss.creditSeconds], [49, 'defeat', 1728, 720])
  const win = tower.enterFrontier(loss, equal)
  assert.deepEqual([win.cleared, win.last.ticks, win.creditSeconds], [50, 1392, 720])
  const repeat = tower.pushFrontier(tower.nextTowerLife(final), build)
  assert.deepEqual([repeat.cleared, repeat.battleTicks, repeat.travelSeconds, repeat.creditSeconds], [50, 0, 0, 0])
  assert.deepEqual(repeat.prizes, final.prizes)
  assert(repeat.route.every(step => step.outcome === 'fast' && !step.prizes.length && !step.triggers.length))
  assert(!tower.canRush(final, 50, { ...build, seed: 812 }), '改种不能使用同一指纹')
  const report = {
    build, pressureAndEncounterRows: trace.length, sourceGates: floors.filter(s => s.modelGate).map(s => s.floor),
    gates: [{ floor: 5, seconds: 600, before: 0, after: full.creditSeconds, sign: floors[4].sign },
      { floor: 50, seconds: 120, before: gate50.creditSeconds, after: held.creditSeconds, sign: floors[49].sign }],
    noWaitRoad: noWait.travelSeconds, travelled: final.travelSeconds, saved: final.spentSeconds,
    remaining: final.creditSeconds, ticks: final.battleTicks, ticksWithoutWait: noWait.battleTicks,
    estimate, retry: { lossTicks: loss.last.ticks, winTicks: win.last.ticks, retained: win.creditSeconds },
    rushed: repeat.route.length, newPrizes: repeat.prizes.length - final.prizes.length, trace,
  }
  return { report, proof: { frontier: final, build } }
}

function fieldAudit(proof) {
  const { frontier } = proof
  const seed = gear.createTreasury()
  const initial = tower.createExploration(tower.depositPrizes(seed.book, frontier.prizes))
  const issued = balances(initial.book)
  assert.deepEqual([issued.旧鳞, issued.寒髓, issued.寻宝令, issued.寒莲 ?? 0], [1, 3, 10, 0])
  const empty = tower.createSuppression()
  assert.throws(() => tower.assignSuppression(empty, { 青林: 6, 寒潭: 6 }, proof))
  let state = tower.assignSuppression(empty, { 青林: 12 }, proof)
  let book = initial.book
  const receipt = []
  function advance(seconds) {
    const next = tower.advanceSuppression(state, book, seconds, proof)
    state = next.state
    book = next.book
    const row = { seconds, elapsed: state.seconds, green: state.sites.青林.delivered, cold: state.sites.寒潭.delivered,
      greenStock: state.sites.青林.stock, coldStock: state.sites.寒潭.stock }
    receipt.push(row)
    return row
  }
  assert.equal(advance(299).green, 0)
  assert.equal(advance(1).green, 1)
  state = tower.assignSuppression(state, { 寒潭: 12 }, proof)
  assert.equal(advance(600).cold, 2)
  assert(state.split)
  assert.throws(() => tower.assignSuppression(state, { 青林: 7, 寒潭: 6 }, proof))
  state = tower.assignSuppression(state, { 青林: 6, 寒潭: 6 }, proof)
  const hour = advance(3600)
  assert.deepEqual([hour.green, hour.cold], [7, 8])
  state = tower.assignSuppression(state, {}, proof)
  const idle = advance(10800)
  assert.deepEqual([idle.greenStock, idle.coldStock, idle.green, idle.cold], [24, 24, 7, 8])
  // Place the ecology and work clocks 150 s out of phase. The local
  // industry uses the first regrown unit before our round closes. No
  // extraction on credit, and no IOU carried into the following round.
  const reserve = tower.advanceSuppression(empty, initial.book, 150, proof)
  const assigned = tower.assignSuppression(reserve.state, { 青林: 12 }, proof)
  const interim = tower.advanceSuppression(assigned, reserve.book, 150, proof)
  const used = tower.useLocalStock(interim.state, '青林', 1)
  const dry = tower.advanceSuppression(used, interim.book, 150, proof)
  const fresh = tower.advanceSuppression(dry.state, dry.book, 300, proof)
  assert.deepEqual([dry.state.sites.青林.attempted, dry.state.sites.青林.delivered, fresh.state.sites.青林.delivered],
    [1, 0, 1])
  assert.deepEqual(dry.book, interim.book)
  const reduced = tower.advanceSuppression(tower.assignSuppression(empty, { 青林: 12 }, proof),
    initial.book, 600, proof, 2)
  const reducedSite = reduced.state.sites.青林
  assert.deepEqual([reducedSite.rounds, reducedSite.delivered, reducedSite.stock], [1, 1, 1])
  const stored = balances(book)
  assert.deepEqual([stored.旧鳞 - issued.旧鳞, stored.寒髓 - issued.寒髓], [7, 8])
  let scene = { state: initial.state, book }
  const stele = []
  for (const action of ['copy', 'groove', 'water', 'water']) {
    scene = tower.explore(scene.state, scene.book, action)
    const { inflow, outflow, retained, observations, learned, mossSpent } = scene.state.stele
    assert.deepEqual([inflow, outflow, retained, observations, learned, mossSpent], [
      [4, 4, 0, 0, false, 1], [4, 2, 2, 0, false, 1], [3, 1, 2, 1, false, 1], [5, 3, 2, 2, true, 1],
    ][stele.length])
    stele.push({ action, inflow, outflow, retained, observations, learned, mossSpent })
  }
  assert.equal(stele.at(-1).observations, 2)
  for (const action of ['note', 'hook', 'dodge', 'pick']) scene = tower.explore(scene.state, scene.book, action)
  const { previous, current, phase, firstPrizeClaimed, lotus } = scene.state.shore
  assert.deepEqual([previous, current, phase, firstPrizeClaimed], [486, 32, 'stems', true])
  assert(lotus)
  const retry = tower.explore(scene.state, scene.book, 'pick')
  assert.deepEqual(retry, scene)
  const final = balances(scene.book)
  assert.deepEqual([final.旧鳞, final.寒髓, final.寒莲, final.寻宝令], [8, 11, 1, 10])
  return {
    suppression: {
      receipt, splitPerHour: [hour.green - 1, hour.cold - 2], cap: idle.coldStock,
      depleted: { attempted: dry.state.sites.青林.attempted, delivered: dry.state.sites.青林.delivered,
        afterOneMoreRound: fresh.state.sites.青林.delivered },
      halfRate600: { delivered: reducedSite.delivered, stock: reducedSite.stock },
    },
    exploration: { stele, shore: { previous, current, phase, firstPrizeClaimed, lotus }, repeatGain: 0 },
    ledger: { G04: true, firstPrizes: { 旧鳞: issued.旧鳞, 寒髓: issued.寒髓, 寻宝令: issued.寻宝令 },
      route: { 旧鳞: hour.green, 寒髓: hour.cold }, stock: { 旧鳞: final.旧鳞, 寒髓: final.寒髓, 寒莲: final.寒莲 } },
  }
}

const battle = await battleAudit(api)
const treasury = await gearAudit()
const { report, proof } = await frontierAudit()
const fields = fieldAudit(proof)
console.log(JSON.stringify({ schema: 'G12-audit/1', ok: true, battle, treasury, frontier: report, ...fields }, null, 2))
