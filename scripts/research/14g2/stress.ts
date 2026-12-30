import { profile } from 'v13-profile'
import { grantGuardianCopy, createStarGuardiansState } from '../../../src/engine/starGuardians/engine'
import { DAO_IDS } from '../../../src/data/daoLadder'
import { REINCARNATION_ARTIFACTS } from '../../../src/data/playerLoopContract'
import { enhanceCapFor } from '../../../src/engine/natalCraft/growth/training'
import { evaluateRealmSuppression } from '../../../src/engine/realmSuppression'
import { createGrandInitialState } from '../../../src/engine/saveEngine'
import { main, assert, team, withLevel, fight, setup, write, start, paid } from './lab'

const rows = []
function take(label,s,floor,p={},detail=false) {
  const z = setup(s,floor,p)
  const b = z.budget
  assert(b.spread<=b.L && b.survival<=Math.sqrt(b.L))
  const w = main(s)
  const row = { label, level:w?.enhance, cap:w && enhanceCapFor(w,s), credit:b.allocation, stars:w?.stars,
    armorBreak:z.artifacts?.armorBreak,old:z.artifacts?.old, awe:z.oldBossAwe, barrier:z.barrier?.active,
    pressure:evaluateRealmSuppression(s,floor).kind,survival:b.survival, ...fight(z,detail) }
  rows.push(row)
  return row
}

for (let i=0;i<8;i++) {
  let prev = 0
  for (const build of ['A','B','C','D']) {
    const {s,floor,plan} = profile(i,build)
    const r = take(build,s,floor,plan)
    assert(r.dps > prev,'nonascending ' + i + build)
    prev = r.dps
  }
}
const {s,plan,floor} = profile(7,'D')
s.daoTiers.gear_soul = 7
for (const stars of [0,1,5]) {
  const boosted = { ...s, reincarnationArtifacts:{ owned:{ ...(stars && {kunlun_forge_anvil:stars}),
      star_myriad_seal:5, primordial_dao_stele:5, ten_thousand_swords_box:5 },pendingChoices:[] } }
  const cap = enhanceCapFor(main(boosted),boosted)
  for (const level of [200,210,cap]) {
    const before = withLevel(boosted,level)
    const first = take('anvil'+stars,before,floor,plan)
    const old = take('anvil'+stars,{...before,towerPeakWave:floor,bestTowerWave:floor},floor,plan)
    assert(!first.old && old.old && old.dps>=first.dps)
  }
}
const extremes = { ...s, realmIndex:11, ascensionCount:1, immortalRank:0, bestTowerWave:600,towerPeakWave:600,
  daoMastery:{ exp:{},naturalTier:Object.fromEntries(DAO_IDS.map(id=>[id,7])) },
  reincarnationArtifacts:{ owned:Object.fromEntries(REINCARNATION_ARTIFACTS.map(a=>[a.id,5])), pendingChoices:[] } }
const max = enhanceCapFor(main(extremes),extremes)
assert.equal(max,430)
for(const level of [200,280,300,330,400,max]) take('immortal',withLevel(extremes,level),601,plan)

const anchor = start()
for(const level of [60,70,78]) {
  const state = paid(anchor,level)
  for (const f of [165,265,415]) take('gap',state,f)
}
const {s:ordinary} = profile(0,'A')
for (const id of ['chen_yi','bo_qing','lu_weiyin','wu_yong']) {
  const sg = grantGuardianCopy(createStarGuardiansState(),id).sg
  const state = team({ ...ordinary, minorSubStage:0, realmSubStage:0, bestTowerWave:14,towerPeakWave:14,
    starGuardians:sg },[id])
  for (const level of [0,3,5]) for (const stage of [15,45,65]) {
    take('life',withLevel(state,level),stage,{},stage === 15 || level===0)
  }
}
// Full stat roster compared against its actual valid active slots, never granted to a natural run.
for (const form of ['sword','gu']) {
  const sg = grantGuardianCopy(s.starGuardians,'bo_qing').sg
  sg.activeSquad.push('bo_qing')
  for (const g of Object.values(sg.owned)) Object.assign(g,{rank:11,natalGuLevel:30,apertureCount:9,engraveLevel:60})
  const hi = withLevel({ ...s,starGuardians:sg,daoMastery:extremes.daoMastery,
    reincarnationArtifacts:extremes.reincarnationArtifacts },330)
  for (const stage of [585,600]) take('maximum',{ ...hi,towerPeakWave:stage-1,bestTowerWave:stage-1 },stage,{ ...plan,form })
}
write('stress.json',rows)
console.log(rows.length, 'cases',rows.filter(x=>x.playerDeath).length,'deaths')
