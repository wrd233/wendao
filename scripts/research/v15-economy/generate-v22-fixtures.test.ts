import { readFileSync } from 'node:fs'
import { createHash } from 'node:crypto'
import { expect, it } from 'vitest'
import { parseSave, serializeSave, resumeCultivation } from '../../../src/engine/saveEngine'
import { buildHomecomingSingleAction } from '../../../src/engine/progressionEconomy/homecoming'
import { nextInvitation } from '../../../src/engine/tutorialDirector'
import { evaluateReincarnationGate } from '../../../src/engine/reincarnationArtifactEngine'
import { canStartAscension, startAscension } from '../../../src/engine/ascensionEngine'
import { mainWeapon } from '../../../src/data/strongTutorials'
import manifest from './generated-v22-fixtures/manifest.json'

const fixtures = ['f0-fresh','f64-wake','f99-to-100','f165-investment','first-rebirth','f600-ascension']
const read = (file:string) => readFileSync('scripts/research/v15-economy/generated-v22-fixtures/'+file,'utf8')
it('六个独立 V22 主档均由 strict 用例实际读取，回访只计一夜',()=>{
  expect(manifest.fixtures.map(x=>x.fixtureId)).toEqual(fixtures)
  for(const f of manifest.fixtures) {
    expect(manifest.cases.some(row=>row.savePath===f.savePath)).toBe(true)
    const bytes=read(f.savePath)
    const s=parseSave(bytes,f.clockMs)!
    expect(serializeSave(s,f.savedAt)).toBe(bytes)
    expect(s.bestTowerWave).toBe([0,64,99,164,200,600][fixtures.indexOf(f.fixtureId)])
    if(s.bestTowerWave===64) {
      const w=resumeCultivation(s,f.clockMs)
      expect(w.pendingOfflineSummary?.elapsedSec).toBe(28800)
      expect(w.relicEssence).toBe(s.relicEssence)
      expect(resumeCultivation(w,f.clockMs).spiritStones).toBe(w.spiritStones)
    }
    if(s.bestTowerWave===164) expect(mainWeapon(s)).toMatchObject({stars:3,enhance:60})
    if(s.bestTowerWave===200) expect(evaluateReincarnationGate(s).ready).toBe(true)
    if(s.bestTowerWave===600) {
      expect(canStartAscension(s)).toBe(true)
      expect(startAscension(s)).toBeNull()
    }
  }
})

it('核验每个外部用例的物理字节、来源、二次回读和预算/邀约资格',()=>{
  expect(manifest.schema).toBe('v15.generated-qa.v1')
  expect(manifest.synthetic).toBe(true)
  expect(new Set(manifest.cases.map(x=>x.id)).size).toBe(40)
  for(const f of manifest.cases) {
    const raw=read(f.savePath)
    expect(createHash('sha256').update(raw).digest('hex')).toBe(f.generatedSHA)
    expect(f.sourceSHA).toBe(manifest.commit)
    expect(f.srcTree).toBe(manifest.srcTree)
    const s=parseSave(raw,f.clockMs)!
    expect(s.schemaVersion).toBe(22)
    const canon=serializeSave(s,f.clockMs)
    expect(serializeSave(parseSave(canon,f.clockMs)!,f.clockMs)).toBe(canon)
    if(f.kind==='budget' && f.profile!=='new') {
      const w=resumeCultivation(s,f.clockMs)
      expect(w.pendingOfflineSummary).toBeTruthy()
      expect(buildHomecomingSingleAction(w,w.pendingOfflineSummary).kind).toBe(f.profile==='poor'?'wait':'breakthrough')
    }
    if(f.kind==='invite') expect(nextInvitation(s,f.clockMs)?.id).toBe(f.eligible?f.nodeId:undefined)
  }
})
