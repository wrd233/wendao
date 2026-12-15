import { describe, expect, it } from 'vitest'
import { auditHistory, reconcile } from '../../game/assets'
import { comparePosition } from '../../game/contracts'
import { growthView } from '../../game/cultivation'
import { gearView } from '../../game/treasures'
import { actActivities, activitiesRates, resetActivityLife } from './activities'
import { ActivityBook, count, wallet } from './activitiesBook'
import { localPills, manualLeft } from './activitiesCommerce'
import { capacity, sectBalance } from './activitiesSect'
import { towerGear } from './activitiesTower'
import { advanceGrand } from './clock'
import { actField, fieldView } from './clockField'
import { prepare } from '../runtime/commands'
import { decodeSave, encodeSave } from '../storage'
import type { Grand, Move } from './grand'
import { grandDomain, grandOrder, initialGrand, inspectGrand, readGrandBook } from './grandCore'

function scene() {
  let game = inspectGrand(initialGrand('lujin', 1000))!
  let serial = 0
  return {
    game: () => game,
    activities: () => game.activities,
    growth: () => game.personal.self.growth,
    step(ms: number) { game = advanceGrand(game, game.wall, ms) },
    field(mode: 'plant' | 'stop' | 'resume') { game = actField(game, { kind: 'field', mode }, `op:田-${++serial}`) },
    do(...inputs: string[]) {
      for (const action of inputs) game = actActivities(game, { kind: 'activities', action }, `op:行-${++serial}`)
    },
  }
}

function check(game: Grand) {
  const { book } = game.personal.self.growth
  expect(auditHistory(book.world, book.history)).toMatchObject({ ok: true })
  expect(reconcile(book)).toMatchObject({ ok: true })
  for (let i = 1; i < book.history.length; i++) {
    expect(comparePosition(book.history[i - 1].request.position, book.history[i].request.position)).toBeLessThan(0)
  }
}

describe('同卷 · 塔阁、炉田与门中', () => {
  it('实时六股分水改变原炉；向北岸托运的是刚刚炼出的实丹，货到方可售', () => {
    const s = scene()
    s.do('water:stone')
    s.step(3600000)
    const purse = growthView(s.growth()).stoneCount
    expect(purse).toBe(12)
    expect(activitiesRates(s.activities()).firstPillSeconds).toBe(580)
    s.do('water:warm')
    expect(activitiesRates(s.activities()).firstPillSeconds).toBe(520)
    s.field('plant')
    s.step(519999)
    expect(fieldView(s.game())).toMatchObject({ pills: 0, remainingMs: 1 })
    s.step(1)
    expect(fieldView(s.game())).toMatchObject({ pills: 1, herbs: 0 })
    s.do('ship:北岸')
    const { fee, arrive } = s.activities().shipment!.voyage
    expect(fee).toBe(6)
    expect(growthView(s.growth()).stoneCount).toBe(purse - 6)
    expect(fieldView(s.game()).pills).toBe(0)
    expect(() => s.do('sell:北岸')).toThrow('无可寄售')
    s.step(arrive * 1000 - s.game().time)
    expect(localPills(s.growth(), '北岸')).toBe(1)
    s.do('sell:北岸')
    expect(localPills(s.growth(), '北岸')).toBe(0)
    expect(s.activities().sale).toMatchObject({ gross: 24, commission: 2, net: 22 })
    expect(growthView(s.growth()).stoneCount).toBe(purse + 16)
    check(s.game())
  })

  it('两次收成合束后亲炼，压火用真识；炉未空不能续炉，也不重出货', () => {
    const s = scene()
    s.field('plant')
    s.field('stop')
    s.step(200000)
    s.step(200000)
    expect(fieldView(s.game()).herbs).toBe(2)
    const mind = growthView(s.growth()).availableMind
    s.do('brew:武:80')
    expect(growthView(s.growth()).availableMind).toBe(mind - 20)
    expect(fieldView(s.game()).herbs).toBe(0)
    expect(() => s.field('resume')).toThrow('手炼')
    expect(manualLeft(s.activities())).toBe(144000)
    s.step(143999)
    expect(manualLeft(s.activities())).toBe(1)
    s.step(1)
    expect(s.activities().brew).toMatchObject({ grade: '上', output: 1, heat: 4 })
    expect(localPills(s.growth(), '南岸')).toBe(1)
    s.do('sell:南岸')
    s.step(1)
    expect(fieldView(s.game()).pills).toBe(0)
    check(s.game())
  })

  it('换实器、在第五层停门、乘势与镇守；真用才准付共修款，重战不重发', () => {
    const s = scene()
    s.do('water:stone')
    s.step(3600000)
    s.do('water:warm')
    const purse = growthView(s.growth()).stoneCount
    expect(purse).toBe(12)
    const t = () => s.activities().tower
    s.do('tower:equip:斩岳:乙')
    expect(gearView(towerGear(t(), s.growth()))).toMatchObject({ form: '斩岳', style: '乙' })
    expect(() => s.do('tower:box')).toThrow('先真用')
    s.do('tower:push')
    expect(t().frontier).toMatchObject({ cleared: 4, status: 'gate' })
    s.step(120000)
    expect(t().frontier.creditSeconds).toBe(480)
    s.do('tower:enter', 'tower:assign:青林')
    expect(t().frontier.cleared).toBe(5)
    s.step(300000)
    expect(t().suppression.sites.青林.delivered).toBe(1)
    const first = count(s.growth().book, s.growth().actor, '旧鳞', wallet)
    expect(first).toBe(2)
    s.do('tower:box', 'tower:prove:5')
    expect(t().gear.box).toBe(1)
    expect(growthView(s.growth()).stoneCount).toBe(purse - 12)
    expect(count(s.growth().book, s.growth().actor, '旧鳞', wallet)).toBe(first)
    s.do('tower:push')
    expect(t().frontier.cleared).toBe(49)
    s.do('tower:enter')
    expect(t().frontier).toMatchObject({ status: 'complete', cleared: 50 })
    check(s.game())
  }, 20000)

  it('浅岸收获实归本身；一碑还须真改水两次', () => {
    const s = scene()
    for (const action of ['copy', 'groove', 'water', 'water', 'note', 'hook', 'dodge', 'pick']) {
      s.do('tower:explore:' + action)
    }
    expect(s.activities().tower.exploration.stele.learned).toBe(true)
    expect(count(s.growth().book, s.growth().actor, '寒莲', wallet)).toBe(1)
    expect(() => s.do('tower:explore:pick')).toThrow('莲茎')
    check(s.game())
  })

  it('亲历两次分水后以本身承载，旧渡由清玄发问；三门风仅一笔准用公储', () => {
    const s = scene()
    const sect = () => s.activities().sect
    const cash = growthView(s.growth()).stoneCount
    expect(() => s.do('sect:悟:阵')).toThrow('亲行')
    s.do('water:warm', 'sect:悟:阵')
    expect(() => s.do('sect:领:阵')).toThrow('过阶')
    s.do('water:stone', 'sect:悟:阵', 'sect:立:阵', 'sect:领:阵')
    expect(capacity(sect(), s.growth())).toMatchObject({ used: 2, ok: true })
    s.do('sect:旧渡:stroke', 'sect:旧渡:sword')
    expect(sect().friend.speaker).toBeNull()
    s.do('sect:旧渡:groove', 'sect:南阵:handover')
    expect(sect().friend.speaker).toBe('清玄')
    expect(sect().decision?.choice).toBe('handover')
    s.do('sect:议款:council', 'sect:议款:autonomy', 'sect:议款:founder')
    expect(sectBalance(sect(), s.growth().book)).toMatchObject({ balance: 200, places: 3 })
    expect(growthView(s.growth()).stoneCount).toBe(cash)
    expect(() => s.do('sect:议款:founder')).toThrow('已有批词')
    check(s.game())
  })

  it('G05 同一版链重开：门中实付、塔阁换器、南岸托卖与余批解令均可重核', async () => {
    let state = initialGrand('lujin', 201)
    const trail: Move[] = [
      { kind: 'activities', action: 'sect:议款:founder' },
      { kind: 'activities', action: 'tower:equip:斩岳:乙' },
      { kind: 'field', mode: 'plant' },
      { kind: 'advance', ms: 980000 },
      { kind: 'activities', action: 'sell:南岸' },
    ]
    for (const move of trail) {
      const command = grandOrder(state, move, `op:联核-${state.world.version.value}`)
      const result = await prepare(state, command, { ...state.sources }, grandDomain)
      if ('kind' in result) throw Error(result.kind)
      expect(result.receipt.result.status, JSON.stringify(result.receipt.result)).toBe('accepted')
      result.review(state)
      state = result.snapshot
    }
    const cold = await decodeSave(await encodeSave(state))
    const book = readGrandBook(cold)
    const game = inspectGrand(cold)!
    expect(book.world.assets).toEqual(cold.world.assets)
    expect(book.history.some(m => m.request.action.kind === 'withdraw')).toBe(true)
    expect(fieldView(game).pills).toBe(1)
    expect(sectBalance(game.activities.sect, book).balance).toBe(200)
    expect(game.activities.tower.gear.style).toBe('乙')
    expect(growthView(game.personal.self.growth).stoneCount).toBe(22)
  }, 20000)

  it('新身不继承旧分水、工时与公库批印；闭时相后不回写', () => {
    const s = scene()
    s.do('water:warm', 'tower:push', 'tower:enter', 'tower:assign:青林')
    const old = s.game(), g = s.growth()
    const newborn = { ...g, actor: 'person:又一世' as const, r: 0 }
    const next = resetActivityLife({ ...old, personal: { ...old.personal, self: { ...old.personal.self, growth: newborn } } })
    expect(next.activities.tower.suppression.sites.青林.allocation).toBe(0)
    expect(next.activities.sect.fund.delegated).toBe(false)
    expect(next.activities.board.warm).toBe(false)
    expect(next.activities.stoneOrder).toBe(false)
    const { book } = g
    const cursor = book.world.cursor
    for (const stage of [4, 5, 6] as const) {
      // Only ask for the next legal position; never inject this hypothetical
      // endpoint into any persisted asset, version or receipt.
      const completed = { ...cursor.completed!, stage }
      const ledger = new ActivityBook({ ...g, book: { ...book, world: { ...book.world, cursor: { ...cursor, completed } } } })
      const next = ledger.child().position
      expect(comparePosition(next, completed)).toBeGreaterThan(0)
      expect(next.stage).toBe(stage === 6 ? 3 : stage)
    }
  })
})
