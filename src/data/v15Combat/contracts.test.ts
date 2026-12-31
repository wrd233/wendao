import { describe, expect, it } from 'vitest'
import { STAR_GUARDIANS } from '../starGuardians'
import { TOWER_BEASTS, towerKingAt } from '../towerBestiary'
import { ENEMY_ARCHETYPES, TOWER_BOSS_MAP } from '../towerEcology'
import { DIAGNOSIS } from './diagnosis.raw'
import { absoluteWindow, isOpen, LIVE, lookupCell, lookupFloor, lookupNode, lookupWindow, routesAfterBan } from './index'

describe('V15 战斗合同', () => {
  it('15 张裸卡及 105 个替换节点，所有数据模块无引擎边', () => {
    const sources = import.meta.glob('./*.ts', { query: '?raw', eager: true, import: 'default' })
    for (const [file,text] of Object.entries(sources)) if (!file.endsWith('.test.ts')) expect(text).not.toMatch(/engine\//)
    expect(LIVE.nodes).toHaveLength(120)
    expect(STAR_GUARDIANS).toHaveLength(15)
    for (const g of STAR_GUARDIANS) {
      for (const key of ['G0','G10','G20','G30','A3','A9','E30','E60'] as const)
        expect(lookupNode(g.id,key)).toMatchObject({ guardianId:g.id, rarity:g.rarity, producesRoot:false,
          energyRefund:0, permanentMultiplierAdded:0, operation:{kind:key === 'G0' ? 'base':'variant'} })
    }
    // @ts-expect-error 展示名不是 ID
    lookupNode('薄青','G0')
    // @ts-expect-error 不存在 G9
    lookupNode('chen_yi','G9')
    // @ts-expect-error 题号不是队伍
    lookupCell('star','Q1')
  })
  it('30 格单包守恒且形态映射唯一', () => {
    expect(LIVE.forms.find(f=>f.arenaForm==='周天')?.moveTableKey).toBe('星轨')
    expect(LIVE.cells).toHaveLength(30)
    for(const f of LIVE.forms) for(const k of LIVE.kits) {
      const cell = lookupCell(f.weaponFormId,k.kitId)!
      expect(cell.op.shareBps.reduce<number>((sum,b)=>sum+b,cell.op.keepAtDonorBps)).toBe(10000)
      expect(cell).toMatchObject({generatesRoot:false, energyRefund:0, permanentMultiplierAdded:0,terminal:true})
    }
  })
  it('十二域四槽、图鉴实体、三客座、八种半开窗与诊断键', () => {
    expect(LIVE.exams).toHaveLength(48)
    expect(LIVE.windows).toHaveLength(8)
    expect(DIAGNOSIS.rules).toHaveLength(22)
    expect(lookupFloor(16)).toBeUndefined()
    const seen = new Set<string>()
    for (const [i,e] of LIVE.exams.entries()) {
      expect(e.floor).toBe(Math.floor(i/4)*50+[15,30,45,50][i%4])
      expect(e.questionId).not.toBe(LIVE.exams[i-1]?.questionId)
      expect(DIAGNOSIS.floorTable[i].diagnosisKey).toBe(e.diagnosisKey)
      expect(e.formation.reduce<number>((sum,f)=>sum+f.hpShareBps,0)).toBe(10000)
      for (const f of e.formation) {
        seen.add(f.beastId)
        if(f.archetypeId) expect(ENEMY_ARCHETYPES[f.archetypeId]).toBeDefined()
      }
      if(e.bossId) expect(TOWER_BOSS_MAP[e.bossId]).toBeDefined()
      expect(e.rewardIdentity.newFirstKillIds).toHaveLength(0)
      const w=lookupWindow(e.questionId)!
      expect(w.windowId).toBe(e.windowId)
      const span=absoluteWindow(w,e.timing.firstTellTick)
      const [a,b]=span
      expect(b-a).toBeGreaterThanOrEqual(72)
      expect(b-a).toBeLessThanOrEqual(144)
      expect([a-1,a,b-1,b].map(t=>isOpen(t,span))).toEqual([false,true,true,false])
    }
    expect(seen).toEqual(new Set(Object.keys(TOWER_BEASTS)))
    expect(new Set(LIVE.exams.map(e=>e.bossId && TOWER_BOSS_MAP[e.bossId].name).filter(Boolean)))
      .toEqual(new Set(Array.from({length:15},(_,i)=>towerKingAt((i+1)*5).name)))
    for(const w of LIVE.windows) expect(LIVE.exams.filter(e=>e.questionId===w.examId)).toHaveLength(6)
    expect(LIVE.exams.filter(e=>e.role==='guest').map(e=>[e.floor,e.bossId]))
      .toEqual([[195,'calamity_lotus'],[395,'abyss_lord'],[595,'star_devourer']])
  })
  it('4560 次禁选均留两种不同战术且至少一种无指定人物', () => {
    let n=0
    for(const g of [null,...STAR_GUARDIANS.map(x=>x.id)]) for(const f of [null,...LIVE.forms.map(x=>x.weaponFormId)]) {
      if(!g&&!f) continue
      for(const e of LIVE.exams) {
        const routes=routesAfterBan(e,g,f)
        expect(new Set(routes.map(r=>r.tacticId)).size).toBeGreaterThanOrEqual(2)
        expect(routes.some(r=>!r.requiredGuardians.length)).toBe(true)
        n++
      }
    }
    expect(n).toBe(4560)
  })
})
