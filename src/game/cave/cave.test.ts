import { describe, expect, it } from 'vitest'
import {
  advanceYard, alignment, beginYard, buildingPlan, demolish, expand, formationBoard, formationNames, grid, initialCave,
  inspectCave, piece, previewMove, readShapes, setWarm,
} from './index'

describe('K1–K2 布局与实水', () => {
  it('旧谱保留横向、纵向和四格足迹，升级按首次实料基数报价', () => {
    expect(buildingPlan('sword_corridor', '长廊', 0, 0).structure).toMatchObject({ width: 2, height: 1 })
    expect(buildingPlan('thunder_hall', '雷殿', 0, 0).structure).toMatchObject({ width: 1, height: 2 })
    expect(buildingPlan('taiji_pool', '池', 0, 0)).toMatchObject({
      structure: { width: 2, height: 2, all: true }, levelBill: { 石: 720, 矿: 24, 枝: 0 }, workSeconds: 480,
    })
    expect(buildingPlan('herb_plot', '新田', 1, 1, 2).levelBill).toEqual({ 石: 48, 矿: 0, 枝: 4 })
  })

  it('多格只存锚点，尾格命中，交换不复制，越界与第三物冲突不变', () => {
    const board = initialCave()
    board.pieces.push(piece('pool', '太极造化池', 0, 0, '普通', '水', { width: 2, height: 2, all: true }))
    const before = JSON.stringify(board)
    expect(grid(board).at(1, 1)?.id).toBe('pool')
    expect(previewMove(board, 'pool', 4, 4)).toMatchObject({ ok: false, board })
    expect(previewMove(board, 'pool', 2, 1).ok).toBe(false)
    const swapped = previewMove(board, 'field', 1, 1)
    expect(swapped.ok).toBe(true)
    expect(grid(swapped.board).at(2, 4)?.id).toBe('pool')
    expect(grid(swapped.board).at(0, 0)?.id).toBe('field')
    expect(JSON.stringify(board)).toBe(before)
    expect(previewMove(swapped.board, 'pool', 0, 0).board).toEqual(board)
    expect(expand(board)).toMatchObject({ board: { pieces: board.pieces, size: 6 }, cost: { 石: 330, 枝: 22 } })
    expect(expand(expand(board).board).cost.石).toBe(0)
  })

  it('重复接边只算第一邻，相克只有一份，改导不可虚造', () => {
    const board = initialCave()
    board.routes = []
    board.pieces = [
      piece('field', '田', 1, 1, '田', '木', { width: 2 }),
      piece('river', '水', 1, 0, '泉', '水', { width: 2 }),
      piece('pond', '池', 0, 1, '泉', '水'),
      piece('metal', '剑', 2, 2, '剑', '金'),
      piece('metal2', '剑', 1, 2, '剑', '金'), piece('dam', '堤', 4, 4, '堤', '土'),
    ]
    const field = readShapes(board).contacts[0]
    expect(field.near).toHaveLength(4)
    expect(field.counters).toHaveLength(2)
    expect(field.feeders).toHaveLength(2)
    expect(inspectCave(board).rates[0].speed).toBe(1000)
    const redirect = { from: 'field', to: 'dam' }
    const change = inspectCave({ ...board, redirects: [redirect] })
    expect(change.rates[0].speed).toBe(1250)
    expect(change.rates.at(-1)?.speed).toBe(1250)
    expect(() => inspectCave({ ...board, redirects: [redirect, redirect] })).toThrow('改导')
    expect(() => inspectCave({ ...board, redirects: [{ from: 'dam', to: 'field' }] })).toThrow('改导')
    expect(readShapes({ ...board, reversed: true }).contacts[0].feeders.map(q => q.element)).toEqual(['金', '金'])
  })

  it('切换互斥，退离地火、古木和泉眼都真断流，旧余只能用一次', () => {
    const board = initialCave()
    expect(inspectCave(board)).toMatchObject({ water: { steady: 2, field: 2, warm: 0, stone: 2 },
      external: 8, stonePerHour: 12, cropSeconds: 200, furnaceSeconds: 180, firstPillSeconds: 580 })
    const warm = setWarm(board, true)
    expect(inspectCave(warm)).toMatchObject({ water: { warm: 2, stone: 0 }, stonePerHour: 0,
      furnaceSeconds: 120, firstPillSeconds: 520 })
    expect(setWarm(warm, false)).toEqual(board)
    expect(inspectCave(previewMove(warm, 'tree', 4, 4).board).water.warm).toBe(0)
    const swap = previewMove(warm, 'field', 3, 2)
    expect(swap.ok).toBe(true)
    expect(inspectCave(swap.board).water.warm).toBe(0)
    const dry = previewMove(warm, 'spring', 0, 1).board
    const reserve = inspectCave({ ...dry, stored: 2 })
    expect(reserve.water.steady).toBe(2)
    expect(reserve.remainingStored).toBe(0)
    expect(inspectCave({ ...dry, stored: reserve.remainingStored }).water).toEqual({
      steady: 0, field: 0, warm: 0, stone: 0, unused: 0, formation: 0,
    })
  })

  it('约水先扣，整股稳定优先，田可收一股；不重复配置同一工位', () => {
    const board = initialCave()
    board.routes.unshift({ use: 'field', count: 2, target: 'field', priority: 0 })
    const priority = inspectCave({ ...board, reserved: 3 })
    expect(priority.water).toMatchObject({ field: 2, steady: 0, unused: 1 })
    const one = inspectCave({ ...board, reserved: 5 })
    expect(one.rates.find(r => r.id === 'field')?.speed).toBe(1375)
    expect(inspectCave({ ...board, reserved: 8 }).shortfall).toBe(2)
    expect(() => inspectCave({ ...board, stored: -1 })).toThrow('实储')
    expect(() => inspectCave({ ...board, source: { ...board.source, supply: 6.1 } })).toThrow('泉流')
  })

  it.each(formationNames)('%s 必须既成形又独占所需股数', name => {
    const needed = ['五行大周天', '天枢九宫'].includes(name) ? 2 : 1
    const board = formationBoard(name, needed)
    expect(inspectCave(board).active).toContain(name)
    const dry = inspectCave(formationBoard(name, needed - 1))
    expect(dry.shapes.some(shape => shape.name === name)).toBe(true)
    expect(dry.active).not.toContain(name)
    const broken = { ...board, pieces: board.pieces.slice(0, -1) }
    expect(inspectCave(broken).active).not.toContain(name)
  })

  it('四角看实际边界，七级可替三行；九宫差一格不成；逆行旧勋只加真环', () => {
    const corners = formationBoard('四象聚灵', 1)
    expect(inspectCave(expand(corners).board).active).toEqual([])
    const seventh = { ...corners, pieces: corners.pieces.map(p => ({ ...p, element: '土' as const, level: 7 })) }
    expect(inspectCave(seventh).rates.every(r => r.formationBonus === 150)).toBe(true)
    seventh.pieces[0].level--
    expect(inspectCave(seventh).active).toEqual([])
    const reversed = formationBoard('五行大周天', 2)
    reversed.reversed = reversed.reverseMedal = true
    const sequence = ['水', '火', '金', '木', '土'] as const
    reversed.pieces.forEach((p, i) => { p.element = sequence[i % 5] })
    expect(inspectCave(reversed).rates.every(r => r.formationBonus === 800)).toBe(true)
  })

  it('一中枢可分水；双谱不能共花一股，同名同目标不叠', () => {
    const board = formationBoard('水木生息', 1)
    board.pieces.push(piece('s1', '剑', 2, 1, '剑', '金'), piece('s2', '剑', 2, 3, '剑', '金'))
    board.routes.push({ ...board.routes[0], name: '两仪剑' })
    expect(inspectCave(board).active).toEqual(['水木生息'])
    board.source.supply = 2
    const result = inspectCave(board)
    expect(result.rates.find(r => r.id === 's1')?.crit).toBe(6)
    expect(result.rates.find(r => r.id === 'p1')?.formationBonus).toBe(200)
    board.pieces.push(piece('w', '水', 1, 3, '泉', '水'), piece('w2', '木', 1, 4, '田', '木'))
    board.routes.push({ ...board.routes[0], target: 'w' })
    board.source.supply++
    expect(inspectCave(board).rates.find(r => r.id === 'p1')?.formationBonus).toBe(200)
  })

  it('拆还只按实付整数，每笔一次，赠料无偿', () => {
    const first = demolish({ paid: { 石: 150, 枝: 4, 矿: 0 }, refunded: false })
    expect(first.refund).toEqual({ 石: 60, 枝: 1, 矿: 0 })
    expect(demolish(first.record).refund.石).toBe(0)
    expect(() => demolish({ paid: { 石: -2 }, refunded: false })).toThrow('石')
  })
})

describe('空仓试田是按临界点推进的 G03 提案', () => {
  it.each([false, true])('温炉=%s，端点前后、JSON 恢复与整段同账', warm => {
    const board = setWarm(initialCave(), warm)
    const end = warm ? 520_000 : 580_000
    const one = advanceYard(beginYard(), board, 200_000)
    expect(one.state).toMatchObject({ grass: 1, harvested: 1, kiln: null })
    const two = advanceYard(one, board, 400_000)
    expect(two.state).toMatchObject({ grass: 0, harvested: 2, kiln: { grass: 2 }, pills: 0 })
    const before = advanceYard(JSON.parse(JSON.stringify(two)), board, end - 1)
    expect(before.state.pills).toBe(0)
    const result = advanceYard(before, board, end)
    expect(result.state).toMatchObject({ grass: 0, harvested: 2, kiln: null, pills: 1 })
    expect(result.facts.map(f => [f.action, f.stage, Number(f.at.value)])).toEqual([
      ['收草', 1, 200_000], ['收草', 1, 400_000], ['开炉', 5, 400_000], ['成丹', 1, end],
    ])
    expect(result).toEqual(advanceYard(beginYard(), board, end))
    expect(advanceYard(result, board, end)).toEqual(result)
    const long = advanceYard(result, board, 14_400_000)
    expect(long.state).toMatchObject({ harvested: 72, pills: 35, kiln: { grass: 2 } })
  })

  it('途中改水不折算已付工，四小时末仍可持有在制', () => {
    const board = initialCave()
    const half = advanceYard(beginYard(), board, 490_000)
    const warm = setWarm(board, true)
    expect(advanceYard(half, warm, 549_999).state.pills).toBe(0)
    expect(advanceYard(half, warm, 550_000).state.pills).toBe(1)
    expect(alignment('溪上药坡', '借玄武')).toMatchObject({ firstPillSeconds: 462.858, fourHoursPills: 41 })
    expect(alignment('溪上药坡', '引渠').firstPillSeconds).toBe(556.364)
  })
})
