// 参数是 5A C17 脚本 CAPTURE=1 得到的临时合成档包。只导出战斗参数，不生成或写入游戏存档。
import {readProject} from './read-project.mjs'
import {readFileSync} from 'node:fs'
import {gunzipSync} from 'node:zlib'
import {ok} from 'node:assert/strict'
const pack=JSON.parse(gunzipSync(readFileSync(process.argv[2])))
await readProject(async get=>{
  const {parseSave}=await get('engine/saveEngine')
  const {computeDerivedStats}=await get('engine/modifierEngine')
  const {towerProbe}=await get('engine/towerAutoEngine')
  const {towerWorldLimit}=await get('engine/combat/runRules')
  const {achievedTowerMilestone}=await get('engine/towerProgress')
  const {immortalProtection}=await get('engine/ascensionEngine')
  const {karmaBattleProfile}=await get('engine/karmaEngine')
  const {equipmentPatch}=await get('engine/gearSetEngine')
  const {RELIC_MAP,TECHNIQUE_MAP}=await get('data/relicsAndTechniques')
  const rows=[]
  for(const checkpoint of ['w12','r2','r3','r4','r5','r6','r7','r8']){
   const raw=pack[checkpoint]
   const b=parseSave(raw,JSON.parse(raw).lastSavedAt)
   ok(b,checkpoint)
   for(const weapon of [null,'relic_wooden_sword','relic_iron_cleaver','relic_jiuxiao_spear','relic_jiuyou_blade','relic_zhoutian_ruler']){
    if(weapon)ok(RELIC_MAP[weapon],weapon)
    const s=weapon?{...b,...equipmentPatch({...b.equippedBySlot,weapon}),
        ownedRelics:[...new Set([...b.ownedRelics,weapon])]}:b
    const stats=computeDerivedStats(s)
    const profile={realmIndex:s.realmIndex,manualFirstClears:s.towerManualFirstClears,bossInsightLevels:s.bossInsightLevels,
         bossBreakStacks:s.bossBreakStacks,intentWave:s.towerAuto.blockedBossWave,maxWave:towerWorldLimit(false,0),
         spirit:s.spirit,spiritStones:s.spiritStones,ascended:false,immortalHpMultiplier:immortalProtection(s),
         karma:karmaBattleProfile(s),boonRerolls:achievedTowerMilestone(s)>=10?1:0,
         wishArchetype:s.wishArchetype,archetypes:[...s.equippedTechniques.map(id=>TECHNIQUE_MAP[id]?.archetype),
          ...s.equippedRelics.map(id=>RELIC_MAP[id]?.archetype)].filter(Boolean)}
    const probe=[null,...Array.from({length:100},(_,i)=>+towerProbe(s,stats,i+1).ratio.toPrecision(9))]
    const boundary=probe.reduce((best,x,w)=>w>0&&!(w%5)&&Math.abs(Math.log(x))<Math.abs(Math.log(probe[best]))?w:best,5)
    rows.push({checkpoint,swap:weapon??'',realWeapon:s.equippedBySlot.weapon,originallyOwned:b.ownedRelics.includes(weapon),
      current:s.bestTowerWave,form:stats.combatForm.id,toxicity:s.pillToxicity,boundary,stats,profile,probe})
   }
  }
  console.log(JSON.stringify(rows))
})

