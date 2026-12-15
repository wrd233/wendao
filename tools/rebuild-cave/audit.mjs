// node tools/rebuild-cave/audit.mjs  (Node 24)
// 仅编译两个领域公开入口。不起 HTTP 服务，不接存档，不向仓库写入证据。
import assert from 'node:assert/strict'
import { rm, writeFile } from 'node:fs/promises'
import { join, relative } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { build, normalizePath } from 'vite'
import { temporary } from './server.mjs'
import { alignmentAudit, timingAudit, shockAudit } from './audit-golden.mjs'

async function domains() {
  const root = fileURLToPath(new URL('../../', import.meta.url))
  const outDir = await temporary('audit-build')
  const names = ['cave', 'economy']
  const input = Object.fromEntries(names.map(name => [name, join(root, 'src/game', name, 'index.ts')]))
  try {
    const bundle = await build({
      root, configFile: false, envFile: false, publicDir: false, logLevel: 'error',
      build: {
        ssr: true, target: 'node24', outDir, emptyOutDir: false,
        rollupOptions: { input, output: { entryFileNames: '[name].mjs', chunkFileNames: '[name]-[hash].mjs' } },
      },
    })
    for (const chunk of bundle.output) {
      assert.equal(chunk.type, 'chunk')
      for (const id of Object.keys(chunk.modules)) {
        const path = normalizePath(relative(root, id))
        assert(/^src\/game\/(?:cave|economy|assets|time|contracts)\/.+\.ts$/.test(path) &&
          !/(?:\.test|\/fixtures|\/vectors|\/expected)\.ts$/.test(path), '无头领域越界：' + path)
      }
      for (const specifier of [...chunk.imports, ...chunk.dynamicImports]) {
        assert(bundle.output.some(other => other.fileName === specifier), '外部依赖：' + specifier)
      }
    }
    return await Promise.all(names.map(name => import(pathToFileURL(join(outDir, name + '.mjs')).href)))
  } finally {
    await rm(outDir, { recursive: true, force: true })
  }
}

// 独立推进空仓，不拿预计时刻生成事件。每个分段都先经过一次 JSON 重启。
function firstBatch(cave, board, due, switchedDue) {
  const expected = [[200_000, 1, '收草'], [400_000, 1, '收草'], [400_000, 5, '开炉'], [due, 1, '成丹']]
  const whole = cave.advanceYard(cave.beginYard(), board, due)
  const events = whole.facts.map(f => [Number(f.at.value), f.stage, f.action])
  assert.deepEqual(events, expected, 'G03 试田：同刻收草先于续炉')
  assert.equal(events.at(-1)[0], cave.inspectCave(board).firstPillSeconds * 1000, '实际成丹与预计不符')
  const reload = draft => JSON.parse(JSON.stringify(draft))
  let split = cave.beginYard()
  let reroutedDueMs
  const checks = [
    // 时点、累计采草、在库草、在制草、成丹
    [199_999, 0, 0, 0, 0], [200_000, 1, 1, 0, 0], [399_999, 1, 1, 0, 0],
    [400_000, 2, 0, 2, 0], [490_000, 2, 0, 2, 0], [due - 1, 2, 0, 2, 0], [due, 2, 0, 0, 1],
  ]
  for (const [at, ...counts] of checks) {
    split = cave.advanceYard(reload(split), board, at)
    const { harvested, grass, kiln, pills } = split.state
    assert.deepEqual([harvested, grass, kiln?.grass ?? 0, pills], counts, '试田库存：' + at)
    if (at === 490_000) {
      // 原炉已做 90 或 135 工秒；换水只重算剩下的工作，不追溯改价。
      const changed = cave.setWarm(board, !board.warm)
      const before = cave.advanceYard(reload(split), changed, switchedDue - 1)
      assert.equal(before.state.pills, 0)
      const finished = cave.advanceYard(reload(before), changed, switchedDue)
      assert.equal(finished.state.pills, 1)
      reroutedDueMs = Number(finished.facts.at(-1).at.value)
    }
  }
  assert.equal(reroutedDueMs, switchedDue)
  assert.deepEqual(split, whole, '试田分段重启与整段不一致')
  const repeat = cave.advanceYard(reload(split), board, due)
  assert.deepEqual(repeat, whole, '末点重复发丹')
  return { warm: board.warm, events, restarts: checks.length, repeatPills: repeat.state.pills,
    rerouteAtMs: 490_000, reroutedDueMs }
}

function yard(cave) {
  const initial = cave.initialCave()
  const warm = cave.setWarm(initial, true)
  const cool = cave.setWarm(warm, false)
  const route = [initial, warm, cool].map(board => {
    const { water, external, stonePerHour, cropSeconds, furnaceSeconds, firstPillSeconds } = cave.inspectCave(board)
    const { steady, field, warm, stone, unused } = water
    assert.equal(steady + field + warm + stone + water.formation + unused, 6)
    assert.deepEqual([steady, field, unused, external, cropSeconds], [2, 2, 0, 8, 200])
    return { warm, stone, stonePerHour, furnaceSeconds, firstPillSeconds }
  })
  assert.deepEqual(route.map(r => [r.warm, r.stone, r.stonePerHour, r.furnaceSeconds, r.firstPillSeconds]), [
    [0, 2, 12, 180, 580], [2, 0, 0, 120, 520], [0, 2, 12, 180, 580],
  ], 'K2 古木温炉与凝石互斥')
  assert.deepEqual(initial, cave.initialCave(), '切水不能改写原布局')
  const detached = cave.inspectCave({ ...warm, source: { ...warm.source, x: 1 } })
  assert.equal(detached.fresh, 0)
  assert(Object.values(detached.water).every(n => n === 0), '离源、无前段实储不能自供')

  const required = { 水木生息: 1, 两仪剑: 1, 三昧真火: 1, 四象聚灵: 1, 逆行聚煞: 1, 五行大周天: 2, 天枢九宫: 2 }
  const formations = Object.entries(required).map(([name, need]) => {
    const layout = cave.formationBoard(name, need)
    const wet = cave.inspectCave(layout)
    const dry = cave.inspectCave(cave.formationBoard(name, need - 1))
    const broken = cave.inspectCave({ ...layout, pieces: layout.pieces.slice(0, -1) })
    const matches = state => state.shapes.some(s => s.name === name)
    assert.deepEqual([matches(wet), matches(dry), matches(broken)], [true, true, false], '阵形与通水须分判：' + name)
    assert.deepEqual([wet, dry, broken].map(state => state.active.includes(name)), [true, false, false], name)
    assert.deepEqual([wet.water.formation, broken.water.formation], [need, 0], '未成形不得扣水：' + name)
    return { name, need, active: wet.active.includes(name), dry: dry.active.includes(name), missingMember: matches(broken) }
  })

  const paid = { 石: 150, 枝: 7, 矿: 0 }
  const first = cave.demolish({ paid, refunded: false })
  const second = cave.demolish(JSON.parse(JSON.stringify(first.record)))
  assert.deepEqual(first.refund, { 石: 60, 枝: 2, 矿: 0 })
  assert.deepEqual(second.refund, { 石: 0, 枝: 0, 矿: 0 })
  const rebuildCost = paid.石 - first.refund.石
  assert.equal(rebuildCost, 90)
  const batches = [firstBatch(cave, initial, 580_000, 550_000), firstBatch(cave, warm, 520_000, 535_000)]
  return { route, batches, detachedSupply: detached.fresh, formations,
    demolition: { paid, refund: first.refund, retry: second.refund, rebuildCost } }
}

function frost(cave) {
  const cold = { cold: true, shade: true }
  const dry = { cold: false, shade: true }
  const sunny = { cold: true, shade: false }
  const cases = {
    full: [[420_000, dry], [180_000, cold]],
    interrupted: [[480_000, cold], [1, dry], [119_999, cold]],
    late: [[599_999, dry], [1, cold]],
    noShade: [[600_000, sunny]],
  }
  const crops = {}
  for (const [name, steps] of Object.entries(cases)) {
    let plot = cave.plant('霜铃')
    for (const [ms, weather] of steps) {
      plot = cave.grow(JSON.parse(JSON.stringify(plot)), ms, weather)
    }
    crops[name] = cave.harvest(plot).crop
  }
  assert.deepEqual(crops, { full: '青背', interrupted: '霜铃', late: '霜铃', noShade: '霜铃' })
  return crops
}

function heats(cave) {
  // 火、方、压点、已知护补重合、目标热、终热、品阶、实付识、工秒。
  const vectors = [
    ['文', '常方', null, false, 4, 4, '上', 0, 180],
    ['武', '常方', null, false, 4, 6, '普', 0, 144],
    ['魔', '常方', null, false, 4, 8, '焦黑', 0, 126],
    ['魔', '古方', null, false, 5, 8, '焦黑', 0, 252],
    ['魔', '战备', 80, true, 6, 6, '仙', 20, 252],
    ['武', '常方', 59, true, 4, 5, '普', 20, 144],
    ['武', '常方', 60, true, 4, 5, '普', 20, 144],
    ['武', '常方', 74, true, 4, 5, '普', 20, 144],
    ['武', '常方', 75, true, 4, 4, '仙', 20, 144],
    ['武', '常方', 80, false, 4, 4, '上', 20, 144],
    ['武', '常方', 80, true, 4, 4, '仙', 20, 144],
    ['武', '常方', 85, true, 4, 4, '仙', 20, 144],
    ['武', '常方', 86, true, 4, 5, '普', 20, 144],
    ['武', '常方', 90, true, 4, 5, '普', 20, 144],
    ['武', '常方', 91, true, 4, 6, '普', 0, 144],
  ]
  return vectors.map(([fire, recipe, press, known, ...expected]) => {
    const input = { fire, recipe, known }
    if (press !== null) input.press = press
    const r = cave.brew(input)
    assert.deepEqual([r.target, r.heat, r.grade, r.focus, r.workSeconds], expected, JSON.stringify(input))
    if (press === 59) assert.equal(r.scheduled, true)
    return { fire, recipe, press, known, heat: r.heat, grade: r.grade, focus: r.focus, seconds: r.workSeconds }
  })
}

function market(economy) {
  // 故意打乱买单价序，拆卖不应刷新买方剩量。
  const bids = [[120, 13], [30, 30], [150, 18], [100, 24]]
  const offer = (lots, floor) => economy.matchLadder(structuredClone(bids), lots, floor)
  const trades = [0, 20].map(floor => {
    const whole = offer([500], floor)
    const split = offer(Array(500).fill(1), floor)
    assert.deepEqual(whole, split, '整拆分账不一致：底价 ' + floor)
    const { sold, remaining, gross, fills } = whole
    assert.deepEqual([sold, remaining, gross], floor === 0 ? [400, 100, 7560] : [130, 370, 3300])
    const levels = fills.map(r => [r.quantity, r.price])
    assert.deepEqual(levels, [[30, 30], [100, 24], [150, 18], [120, 13]].slice(0, floor === 0 ? 4 : 2))
    return { floor, sold, remaining, gross, levels, splitLots: 500 }
  })
  const resale = { purchase: 18, fee: 1, bid: 30, samePlace: true, externalChange: false }
  const limit = economy.resaleLimit(resale)
  assert.equal(limit, 17)
  // 原卖家换两个铺号回购，同一需求与同一批货都不能复制；本人再出高价也不成交。
  const buyer = { owner: '原卖家', need: '回购', at: 0, price: resale.bid, cash: 240 }
  const seller = { owner: '本人', lot: '原丹', at: 1, price: 0, origin: resale }
  const cross = (demand, stock) => {
    const trade = economy.clearMarket([
      { ...buyer, id: '店甲', quantity: demand }, { ...buyer, id: '店乙', quantity: demand },
      { ...buyer, id: '托铺', owner: seller.owner, need: '自买', price: 100, quantity: 4 },
    ], [{ ...seller, id: '旧铺', quantity: stock }, { ...seller, id: '新铺', quantity: stock }])
    assert.deepEqual([trade.sold, trade.gross], [4, 68])
    assert(trade.fills.every(f => f.buyer === buyer.owner && f.price === limit))
    return { demand, stock, sold: trade.sold, gross: trade.gross }
  }
  const aliasTrades = [cross(4, 8), cross(8, 4)]
  const budget = economy.assessOrder({ income: 1100, purchases: 950, wages: 200, cash: 2000 })
  const { net, allowNew, keepPromises, keepOwnFurnace } = budget
  assert.deepEqual([net, allowNew, keepPromises, keepOwnFurnace], [-50, false, true, true])
  return { trades, resale: { ...resale, limit, aliasTrades },
    budget: { net, allowNew, keepPromises, keepOwnFurnace } }
}

const [cave, economy] = await domains()
const report = {
  yard: yard(cave), frost: frost(cave), alignment: await alignmentAudit(cave),
  heats: heats(cave), timing: await timingAudit(cave),
  market: market(economy), shock: await shockAudit(economy),
}
const file = join(await temporary('audit'), 'audit.json')
await writeFile(file, JSON.stringify(report, null, 2) + '\n', { flag: 'wx' })
console.log(JSON.stringify({ file, ...report }))
