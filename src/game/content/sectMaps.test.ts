import { describe, expect, it } from 'vitest'
import {
  RTS_COMMANDERS, RTS_DOCTRINES, RTS_MAP_IDS, RTS_SECT_SEALS, rtsMap, rtsMapName,
} from '../../data/sectRts'
import { RTS_LEGENDARY_SOULS, RTS_SIGNATURE_RELICS } from '../../data/sectRtsRelics'
import { replayField } from '../world'
import { SECT_MAPS, SECT_RULES, sectMap, sectReview, type SectMapId } from './index'

describe('U3/P3 · 四十二张宗战图与原图同尺，不造平行战场', () => {
  it('全部点、边、桥、地形、异象、AI 与时长逐值保留，且不冻结或共享原对象', () => {
    expect(SECT_MAPS).toHaveLength(42)
    expect(SECT_MAPS.map(m => m.mapId)).toStrictEqual(RTS_MAP_IDS)
    expect(SECT_RULES).toMatchObject({ width: 200, height: 126, stepMs: 20 })
    for (const { mapId, config, name } of SECT_MAPS) {
      const original = rtsMap(mapId)
      expect(name).toBe(rtsMapName(mapId))
      expect(config).toStrictEqual(original)
      expect(config.nodes[0]).not.toBe(original.nodes[0])
      expect(Object.isFrozen(config.nodes[0]) && Object.isFrozen(config.edges[0])).toBe(true)
      expect(sectMap(mapId).config).toBe(config)
    }
    expect(() => sectMap('absent' as SectMapId)).toThrow('无此宗战图')
  })

  it('常图依九州实脉，七门各三关，五试有真实目标且不挂领赏', () => {
    const ordinary = new Set<string>()
    const phases = new Map<string, string[]>()
    const drills = new Set<string>()
    for (const { mapId, station, config } of SECT_MAPS) {
      if (station.group === '常图') {
        ordinary.add(station.place)
        expect(station.defense).toBeGreaterThan(0)
      } else if (station.group === '敌门') {
        const list = phases.get(station.rival) ?? []
        phases.set(station.rival, [...list, station.phase])
        expect(station.place).toBe(station.province + '州遗迹')
      } else {
        drills.add(station.objective)
        expect(mapId.startsWith('drill_')).toBe(true)
        expect(config.nodes.some(n => n.id === station.target)).toBe(true)
      }
      expect(station).not.toHaveProperty('rewards')
    }
    expect(ordinary.size).toBe(16)
    expect(phases.size).toBe(7)
    for (const list of phases.values()) expect(list).toEqual(['外门', '内阵', '祖殿'])
    expect(drills).toEqual(new Set(['flank', 'forge', 'recapture', 'lament', 'rush']))
    expect(sectMap('jade_spring').station).toMatchObject({ place: '荒泉', province: '中', defense: 300 })
    expect(sectMap('taixuan_3').station).toMatchObject({ province: '冀', daoTier: 7, phase: '祖殿' })
    expect(sectMap('drill_recapture').station).toMatchObject({ waves: [
      { from: 'enemy', to: 'goal', troops: 22, travel: 3.4 },
      { from: 'home', to: 'goal', troops: 2, travel: 2.18 },
    ] })
  })

  it('五军法、五将令、二十九专器、十六附魂与原表相等且只读', () => {
    const { doctrines, commanders, seals, signatures, souls } = SECT_RULES
    expect([doctrines, commanders, seals, signatures, souls].map(table => Object.keys(table).length))
      .toEqual([5, 5, 5, 29, 16])
    expect([doctrines, commanders, seals, signatures, souls]).toStrictEqual([
      RTS_DOCTRINES, RTS_COMMANDERS, RTS_SECT_SEALS, RTS_SIGNATURE_RELICS, RTS_LEGENDARY_SOULS,
    ])
    expect(Object.isFrozen(commanders.fire.seals)).toBe(true)
    expect(Object.isFrozen(souls.frost)).toBe(true)
  })

  it('G16 能以同号开营，未发生断供、撤退时不杜撰断点', () => {
    for (const { mapId, config } of SECT_MAPS) {
      const frame = replayField({ mapId, mode: 'trial' }, 0)
      const review = sectReview([{ frame }])
      expect(review.opening).toBe(frame)
      expect(review.opening.duration).toBe(config.duration)
      expect(Object.keys(review.opening.nodes).sort()).toEqual(config.nodes.map(n => n.id).sort())
      expect(review.firstCut).toBeNull()
      expect(review.retreat).toBeNull()
    }
  })

  it('同图双翼：远翼早一息或改由远翼先发都能翻盘，验实际派兵和结局', () => {
    const { mapId, station, config } = sectMap('drill_flank')
    if (station.group !== '演武') throw Error('应为双翼合围试场')
    const second = 1000 / SECT_RULES.stepMs
    const run = (from: string[], gap: number) => replayField({
      mapId, mode: 'trial', commands: from.map((id, i) => ({
        kind: 'dispatch', from: [id], to: station.target, ratio: 1, afterTick: gap * second * i,
      })),
    }, config.duration * second)
    const late = run(['left', 'right'], 2)
    const earlier = run(['left', 'right'], 1)
    const reversed = run(['right', 'left'], 2)
    // Twenty-five vertical units separate right from the goal's row. With
    // the longer trip second, one extra soldier does not buy back the window.
    expect(late.dispatches.map(d => [d.from, d.tick, d.sent])).toEqual([['left', 1, 14], ['right', 101, 16]])
    expect(earlier.dispatches[1]).toMatchObject({ from: 'right', tick: 51, sent: 15 })
    expect(reversed.dispatches[1]).toMatchObject({ from: 'left', tick: 101, sent: 16 })
    expect([late, earlier, reversed].map(f => [f.result, f.tick, f.nodes[station.target].owner]))
      .toEqual([['enemy', 1750, 'enemy'], ['player', 265, 'player'], ['player', 295, 'player']])
    for (const result of [late, earlier, reversed]) {
      expect(result.rejections).toEqual([])
      expect(result.rewards).toEqual([])
    }
  })

  it('按调用方标出的实事保留首断与撤退帧，异图、乱序、越时、虚点均拒', () => {
    const frame = (tick: number, mapId: SectMapId = 'jade_spring') => ({ mapId, tick })
    const opening = frame(0)
    const firstCut = frame(18)
    const retreat = frame(120)
    const records = [
      { frame: opening }, { frame: firstCut, supplyCutAt: 'bridge_1' },
      { frame: frame(80), supplyCutAt: 'west' }, { frame: retreat, retreatFrom: 'home' },
    ]
    expect(sectReview(records)).toEqual({ opening, firstCut, retreat })
    expect(() => sectReview([])).toThrow('开营')
    expect(() => sectReview(records.slice(1))).toThrow('开营')
    for (const bad of [{ frame: frame(17) }, { frame: frame(80, 'drill_flank') },
      { frame: frame(10501) }, { frame: frame(80), supplyCutAt: 'missing' },
      { frame: frame(80), retreatFrom: 'missing' }]) {
      expect(() => sectReview([...records.slice(0, 2), bad])).toThrow()
    }
  })
})
