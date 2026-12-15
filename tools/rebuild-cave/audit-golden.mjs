// G13：先从固定试验轴调用公开领域接口，再读三份单值 CSV。参考列不参与领域计算。
import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { readFile } from 'node:fs/promises'

async function compare(name, header, inputs, actual) {
  const file = name + '.csv'
  const url = new URL('../../docs/specs/current-design/model/results/' + file, import.meta.url)
  const raw = await readFile(url, 'utf8')
  assert(!raw.includes('"'), file + ' 需要重新审核分隔格式')
  const [title, ...rows] = raw.trim().split(/\r?\n/)
  assert.equal(title, header, file + ' 表头')
  assert.equal(rows.length, actual.length, file + ' 行数')
  const columns = header.split(',')
  const expected = rows.map((line, i) => {
    const cells = line.split(',')
    assert.equal(cells.length, columns.length, file + ':' + (i + 2))
    return cells.map(v => /^\d+(?:\.\d+)?$/.test(v) ? Number(v) : v)
  })

  function check(i, reference) {
    const base = file + ':' + (i + 2)
    assert.equal(actual[i].length, reference.length, base)
    for (const [j, value] of reference.entries()) {
      assert.equal(actual[i][j], value, base + ':' + columns[j])
    }
  }
  // 在内存副本中改第一项结果，不碰设计表；同一比较器须精确定位，再逐格核对原表。
  const changed = expected[0].slice()
  changed[inputs] += 1
  const caught = file + ':2:' + columns[inputs]
  assert.throws(() => check(0, changed), e => e.code === 'ERR_ASSERTION' && e.message.includes(caught))
  expected.forEach((row, i) => check(i, row))
  return {
    file, sha256: createHash('sha256').update(raw).digest('hex'), rows: rows.length,
    resultCells: rows.length * (columns.length - inputs), mismatches: 0, mutationCaught: caught,
  }
}

export async function alignmentAudit(cave) {
  // study.py / array：只列扣稳修后的四股；原图不是试玩页的六股预设。
  const plans = ['原图', '移田', '引渠', '阵旗', '借玄武', '挪走古木再借星']
  const rows = []
  const firstSeconds = {}
  for (const land of ['溪上药坡', '平地']) {
    firstSeconds[land] = []
    for (const plan of plans) {
      const r = cave.alignment(land, plan)
      rows.push([land, plan, r.used, r.unused, Number(r.star), r.perHour,
        r.furnaceSeconds, r.firstPillSeconds, r.eightMinutes, r.fourHoursGrass, r.fourHoursPills])
      firstSeconds[land].push(r.firstPillSeconds)
    }
  }
  const check = await compare('alignment',
    '地,图,出水,余供,原星可用,每小时草,每炉秒,首丹秒,八分钟成丹,四小时收草,四小时成丹', 2, rows)
  return { ...check, plans, firstSeconds }
}

export async function timingAudit(cave) {
  // L1 七案验的是护补时相，不是制作品质；三温和压火另测。
  const rows = []
  const timely = [[], [], []]
  for (const cold of [0, 1, 2]) {
    for (const method of ['急', '绵', '先下', '顺火', '加引', '自调', '亲封']) {
      const r = cave.timing(cold, method)
      rows.push([cold, method, r.from, r.until, r.supplement, r.duration, r.limit, Number(r.ok)])
      if (r.ok) timely[cold].push(method)
    }
  }
  const check = await compare('timing', '炉冷,法,护从,护至前,补在,时长,可受,及时足量', 2, rows)
  return { ...check, timely }
}

export async function shockAudit(economy) {
  const hours = 12_000
  const rows = []
  const ordinary = []
  const protectedRates = []
  const westernRush = []
  let maxQuote = 0
  for (const mint of [0, 60, 720]) {
    for (const sink of [0, 25, 100]) {
      for (const quota of [0, 8, 32]) {
        for (const policy of [0, 8, 16]) {
          const input = { policy, mint, sink, quota, hours }
          const r = economy.simulateShock(input)
          rows.push([policy, mint, sink, quota, r.satisfaction, r.paid, r.held, r.buyer, r.total])
          const source = JSON.stringify(input)
          assert.equal(32 + r.made, r.stock + r.served + r.held, '货不守恒 ' + source)
          assert.equal(30_000 + hours * mint * (100 - sink) / 100, r.total, '钱不守恒 ' + source)
          // B 只度量按最高报价的购买力，不把有钱等同于一定有现货。
          assert.equal(r.basketsPerHour, Math.floor(60 / r.maxPrice), source)
          maxQuote = Math.max(maxQuote, r.maxPrice)
          const sustainedRush = mint === 720 && sink < 100 && quota === 32
          if (!sustainedRush) ordinary.push(r.satisfaction)
          if (policy === 16) protectedRates.push(r.satisfaction)
          if (sustainedRush && sink === 25) {
            westernRush.push({ policy, percent: r.satisfaction, served: r.served,
              reserved: r.reserved, held: r.held, total: r.total })
          }
        }
      }
    }
  }
  const check = await compare('shock', '先约,毛铸,销比,先买上限,居民满足率,实付,囤货,买者余石,总钱', 4, rows)
  const ordinaryMin = Math.min(...ordinary)
  const protectedMin = Math.min(...protectedRates)
  assert(ordinaryMin >= 95 && protectedMin >= 95, '常态或全额先约不达 95%')
  assert.equal(maxQuote, 19)
  assert(Math.floor(60 / maxQuote) >= 3)
  // 前两小时实收 16/32；第三时才可先签 16，不能补发历史缺口。
  const onset = [1, 2, 3].map(hours => {
    const r = economy.simulateShock({ policy: 16, mint: 720, sink: 25, quota: 32, hours })
    return { hours, served: r.served, reserved: r.reserved }
  })
  assert.deepEqual(onset.map(r => [r.served, r.reserved]), [[16, 0], [16, 0], [32, 16]])
  return { ...check, hoursPerRow: hours, matrixHours: rows.length * hours,
    ordinaryRows: ordinary.length, ordinaryMin, protectedRows: protectedRates.length, protectedMin,
    hourlyB: 60, maxQuote, affordableBaskets: Math.floor(60 / maxQuote), westernRush, onset }
}
