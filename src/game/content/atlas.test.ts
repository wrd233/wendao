import { describe, expect, it } from 'vitest'
import { frostPhase } from '../combat'
import { floorBattle, towerFloor as openingFloor } from '../tower'
import {
  TOWER_DOMAINS, generateTowerAtlas, towerBearers, towerFloor, towerForecast, towerPhase, towerSamplePlan, towerVisit,
} from './index'

describe('U1–U2 千层', () => {
  it('先问最高群，再查首四群与种号同层，不因读取次序重掷', () => {
    const order = [999, 1, 2, 3, 4, 812, 6, 999]
    const chosen = order.map(towerFloor)
    expect(chosen.map(s => [s.formation, s.roles, s.arrival].join('/'))).toEqual([
      '林隙/挡挡射/分流', '溪径/追挡射/同至', '合围/追追挡/同至', '浮桥/追射射/后至',
      '林隙/挡挡射/分流', '四散/追射射/后至', '四散/追射射/分流', '林隙/挡挡射/分流',
    ])
    const fresh = generateTowerAtlas()
    expect(fresh).toHaveLength(1000)
    expect(order.map(n => fresh[n - 1])).toEqual(chosen)
    expect(fresh[998]).not.toBe(chosen[0])
    expect(Object.isFrozen(chosen[0].enemies[0])).toBe(true)
    expect(Object.isFrozen(chosen[0].enemies)).toBe(true)
    expect(Object.isFrozen(chosen[0])).toBe(true)
  })

  it('与 G12 初三域编队、血、定、出生刻同尺；只比模型门槛，不移植额外亲赴门', () => {
    for (let n = 1; n <= 50; n++) {
      const s = towerFloor(n)
      const opening = openingFloor(n)
      const setup = floorBattle({ form: '御剑', style: '乙', attack: 480, body: 480 }, opening)
      expect(s).toMatchObject({
        pressure: opening.pressure, rawPressure: opening.rawPressure, hpPercent: opening.hpPercent,
        firstEncounter: opening.modelGate, boss: opening.enemy, formation: opening.formation,
        roles: opening.roles, mark: opening.phase, sample: opening.sample,
      })
      expect(s.enemies).toEqual(setup.enemies.map((e, i) => ({
        id: i + 1, role: e.role, name: e.name, x: e.x + 0, y: e.y,
        hp4: Math.round(e.hp * 10000), spawnTick: e.spawnTick ?? 0,
      })))
      expect(s.poise10).toBe(Math.round(setup.enemies[0].poise * 10))
    }
    expect(towerFloor(5).firstEncounter).toBe(false)
    expect(towerFloor(50)).toMatchObject({ firstEncounter: true, pressure: 480, hp4: 65_760_000 })
  })

  it('十四段压力锚、跨域泄压、极境与八个初遇点不混用', () => {
    const tops = TOWER_DOMAINS.map(d => towerFloor(d.end))
    expect(tops.map(s => s.pressure)).toEqual([
      245, 343, 480, 875, 1480, 2400, 3670, 5500, 8550, 13900, 22700, 37000, 58300, 88500,
    ])
    expect(tops.filter(s => s.firstEncounter).map(s => s.floor)).toEqual([50, 160, 280, 430, 615, 720, 850, 1000])
    expect([51, 54, 55].map(n => towerFloor(n).pressure)).toEqual([365, 441, 448])
    for (const d of TOWER_DOMAINS.slice(1)) {
      expect(towerFloor(d.start - 1).sample).toBe(TOWER_DOMAINS[d.id - 2].sample)
      for (const [i, relief] of [75, 75, 75, 87, 87, 100].entries()) {
        const s = towerFloor(d.start + i)
        expect(s.pressure).toBe(Math.floor(s.rawPressure * relief / 100))
        expect(s.sample).toBe('')
      }
    }
    expect(towerFloor(720).extreme).toBe(false)
    expect(towerFloor(721).extreme).toBe(true)
    expect(towerFloor(1000).hp4).toBe(19_647_000_000)
  })

  it('六峰影预示各异，血与巡王不同，均实际经历慢、散、收', () => {
    const faces = [875, 900, 925, 950, 975, 990].map(towerFloor)
    expect(faces.map(s => s.peakHint)).toEqual(['慢', '散', '收', '慢散', '散收', '三笔'])
    expect(faces.map(s => s.hpPercent)).toEqual([1540, 1700, 1840, 1960, 2060, 2140])
    for (const s of faces) {
      expect(s).toMatchObject({ boss: '峰影', poise10: 172, sample: '' })
      expect([0, 120, 240, 480].map(t => towerPhase(s.floor, t, '回', 130).percent)).toEqual([55, 122, 58, 162])
    }
    expect(towerFloor(995)).toMatchObject({ boss: '巡王', poise10: 128, hpPercent: 1140, sample: '' })
  })

  it('初见不举、显形只举首轮、变势轮流、预示不提前亮未出场的半队', () => {
    expect(towerBearers(1, 216)).toEqual([])
    expect(towerBearers(7, 216)).toEqual([1, 2, 4, 5])
    expect(towerBearers(7, 456)).toEqual([4, 5])
    expect(towerBearers(7, 552)).toEqual([])
    expect([216, 456, 696].map(t => towerBearers(16, t))).toEqual([[2], [3], [2]])
    expect([216, 456].map(t => towerBearers(33, t))).toEqual([[2], [3]])
    expect(towerBearers(19, 191)).toEqual([1, 2, 3])
    expect(towerBearers(19, 192)).toEqual([1, 2, 3, 4, 5, 6])
    expect(towerBearers(20, 216)).toEqual([])
  })

  it('群战地纹有提示而无减伤，玄鳞不走域法，巡王用同域时钟', () => {
    expect(towerForecast(49, 72).now).toBe('冰')
    expect(towerPhase(49, 72, '去', 120)).toEqual({ name: '常', percent: 100 })
    expect(towerPhase(5, 24, '去', 120)).toEqual({ name: '常', percent: 100 })
    expect(towerForecast(5, 120)).toEqual({ now: '常', next: '', inTicks: -1 })
    expect(towerPhase(10, 24, '去', 120)).toEqual({ name: '遮', percent: 56 })
  })

  it('输入越界不悄悄夹回，非整数战时不能提前过窗', () => {
    for (const bad of [0, -1, 1.5, 1001, NaN, Infinity]) expect(() => towerFloor(bad)).toThrow(RangeError)
    for (const t of [-1, .1, NaN, Number.MAX_SAFE_INTEGER + 1]) {
      expect(() => towerForecast(20, t)).toThrow(RangeError)
      expect(() => towerPhase(20, t, '去', 120)).toThrow(RangeError)
    }
    expect(() => towerPhase(1000, 0, '', 0)).toThrow(RangeError)
    expect(() => towerPhase(850, 0, '劈', NaN)).toThrow(RangeError)
  })
})

type Probe = readonly [beat: number, kind: string, power: number, observed: string]
const cases: readonly [floor: number, period: number, probes: readonly Probe[]][] = [
  [20, 60, [[0, '去', 120, '遮56'], [11, '回', 80, '常100'], [12, '神', 250, '露125'], [18, '束', 130, '常100']]],
  [35, 40, [[11, '蛊', 36, '常100'], [12, '扫', 70, '焰65'], [23, '爆', 97, '常100'], [24, '回', 80, '露130']]],
  [50, 60, [[6, '神', 250, '冰24'], [14, '回', 130, '露132'], [26, '回', 80, '冰24'], [39, '去', 70, '常100']]],
  [105, 40, [[0, '霆', 130, '群134'], [11, '霆', 130, '常100'], [26, '爆', 97, '濯42'], [39, '扫', 70, '常100']]],
  [160, 60, [[39, '束', 130, '应58'], [40, '劈', 193, '露166'], [41, '去', 120, '常100']]],
  [220, 40, [[0, '余', 73, '渡140'], [12, '爆', 97, '落60'], [24, '霆', 130, '常100']]],
  [280, 20, [[9, '神', 250, '影52'], [9, '蛊', 36, '常100'], [10, '环', 44, '常100'], [10, '返击', 70, '真121']]],
  [345, 30, [[8, '回', 80, '迁40'], [9, '神', 250, '露138'], [15, '劈', 193, '常100']]],
  [430, 20, [[9, '劈', 193, '潮136'], [10, '扫', 70, '逐60'], [10, '收山', 165, '常100']]],
  [520, 40, [[23, '余', 73, '截145'], [24, '霆', 130, '舟64'], [32, '霆', 130, '常100']]],
  [615, 60, [[0, '环', 81, '蔽65'], [39, '回', 82, '常100'], [40, '环', 81, '常100'],
    [0, '劈', 152, '破108'], [59, '劈', 151, '常100'], [59, '神', 250, '破108']]],
  [720, 20, [[4, '去', 120, '离72'], [5, '神', 250, '常100'], [11, '环', 44, '会140'], [17, '去', 120, '常100']]],
  [850, 40, [[19, '环', 85, '幼120'], [19, '环', 86, '退65'], [20, '环', 85, '退65'], [20, '环', 86, '成121']]],
  [1000, 60, [[0, '去', 120, '云55'], [10, '去', 120, '露122'], [20, '去', 110, '隙58'],
    [39, '去', 109, '透125'], [40, '回', 80, '返162'], [40, '返击', 70, '落72']]],
]

describe('U2 起拍闭、止拍开；主动、衍生与未暴百份', () => {
  it.each(cases)('%i 层，周期 %i 拍', (floor, period, probes) => {
    for (const [beat, kind, power, expected] of probes) {
      for (const t of [beat * 12, (beat + period) * 12 + 11]) {
        const { name, percent } = towerPhase(floor, t, kind, power)
        expect(name + percent, [floor, t, kind, power].join('/')).toBe(expected)
      }
    }
  })

  it('寒潭完整两轮逐刻与 G09 对齐；提前六拍只提示，不把合冰改成露白', () => {
    for (let tick = 0; tick < 1440; tick++) expect(towerPhase(50, tick, '回', 130).name).toBe(frostPhase(tick))
    expect(towerForecast(50, 0)).toEqual({ now: '常', next: '冰', inTicks: 72 })
    expect(towerForecast(50, 95)).toEqual({ now: '冰', next: '', inTicks: -1 })
    expect(towerForecast(50, 96)).toEqual({ now: '冰', next: '露', inTicks: 72 })
    expect(towerForecast(50, 167)).toEqual({ now: '冰', next: '露', inTicks: 1 })
    expect(towerForecast(50, 168).now).toBe('露')
    expect(towerForecast(50, 228).now).toBe('常')
    expect(towerForecast(50, 240).next).toBe('冰')
    expect(towerPhase(50, 348, '神', 250).percent).toBe(24)
    expect(towerPhase(50, 408, '神', 250).percent).toBe(132)
  })

  it('周期跨界的前兆在本周期就出现，首拍生效不需等待', () => {
    expect(towerForecast(20, 647).next).toBe('')
    expect(towerForecast(20, 648)).toEqual({ now: '常', next: '遮', inTicks: 72 })
    expect(towerForecast(20, 0).now).toBe('遮')
    expect(towerForecast(20, 720)).toEqual(towerForecast(20, 0))
    expect(towerForecast(720, 14 * 12)).toEqual({ now: '会', next: '离', inTicks: 72 })
  })
})

describe('U1 样品与旧事', () => {
  it('核心与岸莲、旧鳞分号，域末样品一份只代一次辅材', () => {
    expect(TOWER_DOMAINS.map(d => towerSamplePlan(d.id).sample)).toEqual(
      '青骨 火晶 寒髓 毒藤 剑锈 雷晶 烬芯 空纹 潮珠 舟钉 日砂 星屑 年轮 素墨'.split(' '))
    expect(towerFloor(5).sample).toBe('')
    expect(towerSamplePlan(3)).toMatchObject({
      coreAt: 50, sample: '寒髓', use: '冷引', firstClearCount: 3, perUse: 1, mainIngredient: false, coins: 0,
    })
    expect(() => towerSamplePlan(15)).toThrow(RangeError)
  })

  it('打开两次仍是原状；首访真动作决定见根还是余茎，跨域或空事实不认', () => {
    const first = towerVisit(3)
    expect(towerVisit(3)).toEqual(first)
    expect(first.stage).toBe('原状')
    const fact = { first: '留岸莲', domain: 3, factId: 'visit/123' }
    expect(towerVisit(3, fact).choices[0]).toContain('顺根下潜')
    expect(towerVisit(3, { ...fact, first: '采走岸莲' }).choices[0]).toContain('余茎')
    expect(() => towerVisit(3, { ...fact, factId: '  ' })).toThrow(RangeError)
    expect(() => towerVisit(2, fact)).toThrow(RangeError)
    expect(() => towerVisit(3, { ...fact, first: '击败玄冥妖尊' })).toThrow(RangeError)
    expect(towerVisit(3)).toEqual(first)
  })

  it('山外人未至时不写人；重复引用刻法的事实不能冒充来学', () => {
    const inscribed = { domain: 14, factId: 'wall/1', first: '刻自己的法' }
    expect(towerVisit(14, inscribed).choices).toEqual(['复看山壁刻痕'])
    expect(towerVisit(14, { ...inscribed, learnerFactId: inscribed.factId }).choices).toEqual(['复看山壁刻痕'])
    expect(towerVisit(14, { ...inscribed, learnerFactId: 'visitor/2' }).choices[0]).toContain('回教')
  })
})
