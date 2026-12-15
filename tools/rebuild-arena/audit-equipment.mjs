import assert from 'node:assert/strict'
import { readCsv } from './csv.mjs'

function compare(file, actual, count) {
  const rows = readCsv(file)
  assert.equal(rows.length, count, file + ' 基准长度')
  assert.equal(actual.length, count, file + ' 长度')
  assert.equal(new Set(actual.map(row => row.原号)).size, count, file + ' 重号')
  let cells = 0
  for (const [i, expected] of rows.entries()) {
    const row = actual[i]
    assert.deepEqual(Object.keys(row), Object.keys(expected), file + ' 列定义')
    for (const [key, value] of Object.entries(expected)) {
      assert.equal(row[key], value, file + ' #' + (i + 1) + ' ' + expected.原号 + '/' + key)
      cells++
    }
  }
  return cells
}

function checkTables(c) {
  const relic = id => c.RELIC_TYPES.find(r => r.id === id)
  const book = id => c.BOOKS.find(b => b.id === id)
  const set = id => c.GEAR_SETS.find(s => s.id === id)
  const slots = { 兵: 0, 器: 0, 衣: 0, 饰: 0 }
  let cells = compare('relics.csv', c.RELIC_TYPES.map(r => {
    slots[r.slot]++
    if (r.setId) assert(set(r.setId).pieces.includes(r.id), '器型缺少反向套装引用：' + r.id)
    return {
      原号: r.id, 前名: r.previousName, 今名: r.name, 原品: r.grade, 位: r.slot, 主形或趋向: r.form,
      真器来处: r.origin, 物性: r.nature, 上手: r.opening, 名契: r.setId ? set(r.setId).name : '',
      附性: r.trait ?? '', 性效: r.trait ? c.RELIC_TRAITS[r.trait] : '', 现行说明: r.legacyDescription,
      属上界: r.upper ? '1' : '0', 入寻宝池: r.inPool ? '1' : '0',
    }
  }), 54)
  assert.deepEqual(slots, { 兵: 19, 器: 13, 衣: 11, 饰: 11 })
  cells += compare('gear-sets.csv', c.GEAR_SETS.map(s => {
    assert.equal(new Set(s.pieces).size, 4, s.name)
    assert(s.pieces.every(id => relic(id).setId === s.id), '未归属原套：' + s.name)
    return {
      原号: s.id, 名: s.name, 初遇层: String(s.firstFloor), 旧路外访: s.origin,
      器序: s.pieces.map(id => relic(id).name).join('、'), 二件: s.two, 四件: s.four,
    }
  }), 9)
  cells += compare('books.csv', c.BOOKS.map(b => ({
    原号: b.id, 今名: b.name, 倾向: b.school, 线索: b.origin, 入门: b.opening,
    甲名: b.alpha.name, 甲: b.alpha.effect, 乙名: b.beta.name, 乙: b.beta.effect,
    登峰招名: b.peak.name, 登峰: b.peak.effect, 旧说明: b.legacyDescription, 入寻宝池: b.inPool ? '1' : '0', 原品: b.grade,
  })), 18)
  cells += compare('book-combos.csv', c.BOOK_COMBOS.map(pair => ({
    原号: pair.id, 合击: pair.name, 前式: book(pair.lead).name, 后式: book(pair.follow).name, 作用: pair.effect,
  })), 10)
  assert.equal(cells, 1175)
  return { relics: c.RELIC_TYPES.length, slots, sets: c.GEAR_SETS.length, books: c.BOOKS.length,
    combos: c.BOOK_COMBOS.length, matchedCells: cells }
}

function checkSets(c) {
  const worn = ['relic_cloud_sword', 'relic_qingming_robe', 'relic_qingming_case', 'relic_moon_bell']
    .map((type, i) => ({ id: '在位' + i, type, slot: ['兵器', '护甲', '法器', '佩饰'][i], stage: '真身' }))
  worn[3].mark = { name: '万象', tier: '清霆' }
  const wild = c.resolveGearSets(worn, { realm: 6 })
  const four = wild.sets.find(s => s.id === 'qingming')
  assert.equal(four.via, '万象')
  assert.equal(four.fourHooks[0].fourthPercent, 55)
  assert(!wild.traits.includes('赤履'))
  assert.deepEqual(four.missing, ['relic_qingming_mark'])
  const solo = c.resolveGearSets(worn.slice(0, 3), { realm: 4, loneSword: true })
  assert.equal(solo.sets[0].via, '孤剑')
  const partial = c.resolveGearSets([{ ...worn[0], mark: worn[3].mark }, worn[1]], { realm: 4, loneSword: true })
  assert(partial.sets[0].two && !partial.sets[0].four)
  return { wildcard: four.via, solo: solo.sets[0].via, missing: four.missing, missingTraitGranted: false }
}

function checkWorkshop(c) {
  const who = { actor: '沈砚', realm: 7, swordRank: 1, soulLockedId: '候潮' }
  const item = { id: '候潮', owner: '沈砚', capacity: 4, trueStars: 1, trueTemper: 0,
    pair: [{ name: '御风', grade: '玄' }, { name: '归元', grade: '灵' }],
    mark: { name: '赤魄', tier: '清霆' }, pending: null, revision: 0, passedNine: true }
  const stock = { stones: 1000, focus: 2000, washStones: 20, residue: 1, sand: 30 }
  assert.equal(new Set(c.AFFIXES.map(x => x.name)).size, 12)
  const fees = []
  for (const [mode, weight, stones, residue] of [
    ['普通', [64, 30, 6], 0, 0], ['炼洗', [35, 45, 20], 2, 0], ['仙纹', [0, 55, 45], 4, 1],
  ]) {
    const outcomes = Array.from({ length: 100 }, (_, roll) => c.washGrade(mode, roll))
    assert.deepEqual(['灵', '玄', '天'].map(g => outcomes.filter(x => x === g).length), weight)
    for (const lock of [undefined, 0]) {
      const next = c.wash({ item, stock }, who, { mode, seed: 812, lock })
      assert.deepEqual(next.stock, { ...stock, stones: lock === 0 ? 959 : 972, focus: lock === 0 ? 1869 : 1910,
        washStones: 20 - stones, residue: 1 - residue })
      assert.deepEqual(next.item.pair, item.pair)
      if (lock === 0) assert.deepEqual(next.item.pending.pair[0], item.pair[0])
      assert.throws(() => c.assertCraftUse(next.item, '转手'), /待裁决/)
      const kept = c.decideFinish(next, who.actor, item.id, next.item.revision, '保旧')
      assert.deepEqual(kept.stock, next.stock)
      c.assertCraftUse(kept.item, '转手')
    }
    fees.push([mode, stones, residue])
  }
  const evidence = { used: '演法', success: '合形', failure: '错形' }
  const order = c.orderAffixes({ item, stock }, who, [
    { ...evidence, name: '专劲', form: '御剑' },
    { ...evidence, name: '诛强', success: '王', failure: '普通敌' },
  ])
  assert.deepEqual(order.stock, { ...stock, stones: 640, focus: 1280, washStones: 2 })
  const partial = c.workOnAffixes(order, 899)
  assert.deepEqual(partial.item.pair, item.pair)
  const complete = c.workOnAffixes(partial, 1)
  assert.deepEqual(complete.item.pair.map(p => p.grade), ['天', '天'])
  assert.deepEqual(complete.item.mark, item.mark)
  assert.equal(new Set(c.THUNDER_INSCRIPTIONS.map(x => x.name)).size, 12)
  const marks = {
    霆鸣: { 雷伤: 10, 首暴落雷A: .2 }, 裂甲: { 剑真: 10 }, 回元: { 外供气: 4, 回识: 8 }, 万蛊: { 毒: 12 },
    万象: {}, 太阴: { 速: 10 }, 太阳: { 通: 15 }, 赤魄: { 血: 12 }, 青帝: { 一田工速: 12 },
    垣枢: { 轨: 12 }, 千锋: { 剑: 12 }, 天钱: { 一处凝石工速: 12 },
  }
  let comparedMarks = 0
  for (const [tier, multiple] of [['清霆', 1], ['紫霄', 1.15], ['业火', 1.25]]) {
    for (const [name, base] of Object.entries(marks)) {
      const actual = c.inscriptionEffect({ name, tier })
      const expected = Object.fromEntries(Object.entries(base).map(([k, v]) => [k, Number((v * multiple).toFixed(3))]))
      assert.deepEqual(actual.points, expected, tier + '/' + name)
      assert.equal(actual.wildcard, name === '万象')
      assert.equal(actual.onceOnFirstCrit, name === '霆鸣')
      comparedMarks++
    }
  }
  const early = c.inscribe({ item, stock }, who, { tier: '清霆', name: '太阳' }, [1, 6, 7])
  assert.deepEqual([early.trial.resistance, early.trial.passed, early.trial.spent, early.trial.unlocked], [9, 4, 28, 56])
  assert.deepEqual(early.item.mark, item.mark)
  const full = { ...item, trueStars: 5, trueTemper: 10 }
  const nine = c.inscribe({ item: full, stock }, who, { tier: '业火', name: '太阳' }, [6, 7, 8, 9])
  assert.deepEqual([nine.trial.resistance, nine.trial.passed, nine.trial.spent], [18, 9, 256])
  assert.deepEqual(nine.item.mark, full.mark)
  assert.equal(c.decideFinish(nine, '沈砚', '候潮', 1, '换新').item.mark.name, '太阳')
  const locked = c.washQuote('普通', true)
  return { affixes: c.AFFIXES.length, materials: fees, lockedStoneFocus: [locked.stones, locked.focus],
    custom: c.CUSTOM_QUOTE, inscriptions: c.THUNDER_INSCRIPTIONS.length, comparedMarks,
    trial: { firstFailure: early.trial.hits.at(-1).step, resistance: nine.trial.resistance,
      passed: nine.trial.passed, focusSpent: nine.trial.spent } }
}

export function auditEquipment(content) {
  return { ...checkTables(content), substitutions: checkSets(content), ...checkWorkshop(content) }
}
