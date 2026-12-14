// 根目录 node docs/specs/current-design/checks/inventory.mjs > …/current.csv
// 清单按导出表分组。有交集，故不求和。合成世界中的样例探针只向标准错误回报。
import {readProject} from './read-project.mjs'
import {ok, deepEqual} from 'node:assert/strict'
const tables={
 realms:'REALMS',meridians:'ALL_MERIDIANS GREATER_MERIDIAN_ROUTES',daoLadder:'DAO_LADDER',
 destinies:'DESTINIES DAO_UPGRADES',trials:'PRACTICE_TRIALS',karmaRealms:'KARMA_REALMS',
 mainQuest:'MAIN_QUEST STORY_CHAPTERS',sideQuests:'SIDE_QUESTS',lore:'SCENE_LORE',glossary:'GLOSSARY',
 buildings:'CAVE_BUILDINGS',formations:'CAVE_FORMATIONS',herbs:'HERBS PLANTABLE_HERBS',
 pills:'PILLS CRAFTABLE_PILLS HIDDEN_PILLS',alchemyDepth:'SPIRIT_FIRES BATTLE_RECIPES',
 relicsAndTechniques:'RELICS TECHNIQUES',gearSets:'GEAR_SETS LEGENDARY_EFFECTS',
 gearDepth:'REFORGE_AFFIXES NATAL_FORGE_TIERS CORE_TECHNIQUE_SECRETS TECHNIQUE_COMBOS',
 refining:'REFINING_TIERS INSCRIPTIONS',swordDao:'SWORD_SPIRITS SWORD_GRIMOIRE SWORD_TOMB_STAGES',
 talents:'TALENT_NODES',starCores:'STAR_CORES',constellations:'CONSTELLATIONS',laws:'LAWS',
 arena:'ARENA_MASTERS ARENA_PACTS GAUNTLET_BOONS',towerBestiary:'TOWER_BEASTS TOWER_BIOMES',
 roguelike:'TOWER_SEGMENTS ROGUELIKE_BOONS ENCOUNTERS SPECIAL_TOWER_FLOORS',
 towerEvents:'TOWER_EVENTS',towerMilestones:'TOWER_MILESTONES',
 clones:'JOURNEY_EVENTS',bazaar:'BAZAAR_PRODUCTS SCHOOL_CURATED_PRODUCTS BLACK_MARKET_PRODUCTS CURIO_RESERVATIONS',
 gacha:'TREASURE_POOL',curios:'CURIOS CURIO_RESONANCES SYNTHESIS_RECIPES',codex:'CODEX_ENTRIES CODEX_SYNERGIES',
 schools:'SCHOOLS SCHOOL_RANK_DUELS',sect:'DISCIPLE_JOBS DISCIPLE_TRAITS SPIRIT_VEINS',
 sectRivals:'RIVALS',sectRts:'RTS_DOCTRINES RTS_COMMANDERS REGULAR_RTS_MAPS RIVAL_RTS_MAPS DRILL_RTS_MAPS',
 sectRtsRelics:'RTS_SIGNATURE_RELICS RTS_LEGENDARY_SOULS',ascension:'IMMORTAL_TALENTS',
 heartDemon:'IMMORTAL_RANKS',abyss:'ABYSS_CODEX_MILESTONES'
}
const row = arr=>console.log(arr.map(v=>'"'+String(v??'').replaceAll('"','""')+'"').join(','))
await readProject(async get=>{
 const t={}
 for(const file of Object.keys(tables)) Object.assign(t,await get('data/'+file))
 row(['src/data 文件','导出表','标识或表内序号','名称','分组或说明','旧版配置或结构提示'])
 for(const [file,keys] of Object.entries(tables)) for(const k of keys.split(' ')){
  let source=t[k]
  if (k==='SCHOOL_RANK_DUELS') source=Object.values(source).flat()
  const ids=new Set(),size=Object.keys(source).length
  for(const [i,v] of Object.entries(source)){
   const id=v.id??v.itemId??v.wave??v.minWave??i
   ok(!ids.has(id), k+' 重号 '+id)
   ids.add(id)
   const item=v.itemId?(t.RELIC_MAP[v.itemId]??t.TECHNIQUE_MAP[v.itemId]):null
   const name=v.name??v.title??v.term??v.minor??item?.name??t.TECHNIQUE_MAP[i]?.name??
      (Array.isArray(v)?v[0]:typeof v==='string'?v:v.nodes?t.rtsMapName(i):null)
   const info=v.nodes? v.nodes.length+'点 / '+v.edges.length+'边 / '+v.duration+'秒':
      v.tiers?v.tiers.length+'阶':v.trials?v.trials.length+'秘试':v.threshold!==undefined?v.threshold:
      v.dropWave?'塔≥'+v.dropWave:v.sweepMinWave?'扫≥'+v.sweepMinWave:v.price?v.price+'石':v.codexId
   row([file+'.ts',k,id,name,[v.slot,v.archetype,v.rarity,v.category,v.branch,v.kind,
       v.school,v.source,v.defaultAi,v.major,v.upperRealm?'上界标记':''].filter(Boolean).join('/'),info])
  }
  console.error(k,size)
 }
 const census=(list,field)=>Object.fromEntries(Object.entries(Object.groupBy(list,v=>v[field])).map(([k,v])=>[k,v.length]))
 console.error('星印分支',census(t.TALENT_NODES,'branch'),'塔签分系',census(t.ROGUELIKE_BOONS,'archetype'))
 console.error('图鉴分卷',census(t.CODEX_ENTRIES,'category'),'器槽',census(t.RELICS,'slot'))
 for (const [dict,links] of [[t.CODEX_MAP,t.CODEX_SYNERGIES.flatMap(s=>s.requiredCodexIds)],
   [t.TECHNIQUE_MAP,t.TECHNIQUE_COMBOS.flatMap(s=>s.pair)],[t.RELIC_MAP,Object.keys(t.RTS_SIGNATURE_RELICS)],
   [t.BAZAAR_PRODUCT_MAP,Object.values(t.SCHOOLS).flatMap(s=>s.stock)],
   [t.HERB_MAP,t.CRAFTABLE_PILLS.flatMap(s=>Object.keys(s.ingredients))],
   [t.TALENT_MAP,t.TALENT_NODES.flatMap(s=>[s.requires,...s.requiresAny??[]]).filter(Boolean)]]){
   console.error('引用',links.length,'缺',links.filter(id=>!dict[id]))
 }
 const {createInitialState}=await get('engine/saveEngine')
 const {useGameStore:game}=await get('store/useGameStore')
 const base=createInitialState(1700000000000)
 // 每次从同一未收集世界注入结算，不模拟此前所有关卡
 for (const [wave,asc] of [[100,0],[65,1],[95,1],[100,1],[101,1],[115,1]]){
   game.setState({...base,ascensionCount:asc,realmIndex:asc?11:10,bestTowerWave:wave-1,saveNow:()=>{}})
   game.getState().recordCombatProgress(wave,{newCodexIds:[],herbs:{},spiritStones:0},true)
   const state=game.getState()
   const treasures=t.CURIOS.filter(c=>c.source==='abyss'&&state.ownedCurios.includes(c.id))
   const relics=state.ownedRelics.filter(id=>t.RELIC_MAP[id].upperRealm)
   const events=state.discoveredCodex.filter(id=>id.startsWith('codex_event_abyss_'))
   console.error({wave,asc,abyssBestWave:state.abyssBestWave,奇珍:treasures.map(c=>c.name),上界器数:relics.length,新录:events})
   deepEqual(treasures.length,asc&&wave>=101?4:0)
 }
})
