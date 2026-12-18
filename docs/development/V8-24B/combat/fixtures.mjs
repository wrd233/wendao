// Isolated Node V21 fixtures only. Import the checkout's actual Store/engines, never a duplicate combat model.
import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'
import {engine} from '../../V8-22B/combat/api.mjs'
export const sha=x=>createHash('sha256').update(JSON.stringify(x)).digest('hex')
export const now=1996000140123
export const E=await engine(`
 export * from './src/store/natalCraft'
 export * from './src/engine/equipmentJourney/lifetime/trial'
 export * from './src/engine/equipmentJourney/lifetime/battleFacts'
 export * from './src/engine/natalCraft/lifetime/core'
 export * from './docs/development/V8-22B/identity/rites'
 export {useGameStore as store} from './src/store/useGameStore'
 export {readGrowthBattle} from './src/engine/natalCraft/growth/battle'
 export {activeGearSets} from './src/engine/gearSetEngine'
 export {resolveGearMechanisms} from './src/engine/towerInk/attunement'
 export {inkForms,inkMedicine,openInkFloor} from './src/engine/towerFusion'
 export {swordForms} from './src/engine/swordDeck/equipment'
 export {relicTrail} from './src/engine/towerInk/lifetime'`)
export const get=E.store.getState,plan=(form='sword',stance='A')=>({form,stance,auto:true})
const prefix=id=>'relic_'+id
export const commands = []
export const snapshot=()=>{const s=E.parseSave(E.serializeSave(get(),now),now);assert(s,'valid V21');return s}
export function reset(s) {
  E.store.setState({...structuredClone(s),relicLifetime:structuredClone(s.relicLifetime),saveEpoch:get().saveEpoch+1,
    saveStatus:'ready',saveNow:()=>{}})
}
export function tx(command) {
  const q=E.previewOriginalAction23(command);assert(q.ok,JSON.stringify({command,reason:q.reason}))
  const r=E.commitOriginalAction23(q.ticket,{deliberate:true});assert(r.ok,JSON.stringify({command,r}))
  commands.push({command,quote:q.preview.wallet??null,outcome:r.receipt??null})
  return r
}
export function life(kind,id,extra={}) { return tx({type:'life',action:{kind,id,...extra}}) }
export const objectOf=sp=>{const o=E.listOriginals23().items.find(x=>x.species===prefix(sp)&&x.holder==='self'&&x.phase==='body')
  assert(o,'missing specimen: '+sp);return o}
export const wear=sp=>{const o=objectOf(sp);if(!Object.values(E.listOriginals23().slots).includes(o.id))life('equip',o.id);return o.id}
export const strip=()=>{for(const id of Object.values(E.listOriginals23().slots))life('unwear',id)}
export function witness(species){
  const selected=wear(species)
  const fixture=get().beginInk(plan(),1)
  assert(fixture&&get().launchInk(fixture),'formal first-use start')
  const result=E.runInkDuel(fixture)
  assert(get().settleInk(fixture,result));assert(objectOf(species).used>0)
  commands.push({entry:1,actual:true,id:selected,won:result.won,ticks:result.ticks})
}
const all=['cloud_sword','iron_cleaver','jiuxiao_spear','silk_sword','jiuxiao_armor','wooden_sword','venom_gourd','star_cannon',
  'danhuo_beads','zhoutian_ruler','qingming_case','taixu_blade','danhuo_fan','danhuo_robe','sun_furnace']
export function common(){
  // Formal repeated rites on ONE old bamboo; three lives' late eligibility is prepared, not natural progress.
  const v=E.createNineStormRun().game
  const s={...v,realmIndex:6,daoTiers:{...v.daoTiers,gear_soul:4},spiritStones:1920,relicEssence:64,
    herbs:{...v.herbs,green_spirit_grass:24,corrosive_vine:24},bestTowerWave:99,towerPeakWave:Math.max(v.towerPeakWave,99),
    equippedTechniques:[],mainTechniqueId:null,battlePillSlots:[null,null],pills:{...v.pills,battle_fury:4},
    unlockedSystems:[...new Set([...v.unlockedSystems,'combat','alchemy'])]}
  // Common synthetic wardrobe grant labelled QA, not natural drop/time; figures compare equipment not procurement.
  Object.assign(s,E.collectRelics(s,all.map(prefix),{source:'unknown',sourceId:'fixture',eventKey:'comparison-wardrobe'}))
  reset(s);strip()
  // Both demonstrations receive identical F1 mastery / spoils / defenses before any branch.
  witness('silk_sword');strip();witness('jiuxiao_armor');strip()
  const base=snapshot(),b=E.readLifetime(base),wood=b.items.find(x=>x.species===prefix('wooden_sword'))
  assert.equal(wood.scars.length,9);assert(wood.scars.every(x=>x.choice==='open'||x.choice==='later'))
  return base
}
export const specs=[
 {id:'sword-fan',sp:'cloud_sword',form:'sword',stance:'A',sign:['分剑']},
 {id:'single-cleave',sp:'iron_cleaver',form:'blade',stance:'B',sign:['劈','扫']},
 {id:'storm-chain',sp:'jiuxiao_spear',form:'thunder',stance:'B',sign:['链雷','导雷']},
 {id:'silk-return',sp:'silk_sword',form:'sword',stance:'B',sign:['丝牵原性'],forge:'return'},
 {id:'defensive-robe',sp:'jiuxiao_armor',form:'blade',stance:'A',sign:['衣纹原性','反震'],forge:'rebound'},
 {id:'green-wood',sp:'wooden_sword',form:'sword',stance:'A',sign:['竹折原性'],forge:'ward'},
 {id:'venom',sp:'venom_gourd',form:'gu',stance:'A',sign:['毒爆','毒雾','蛊']},
 {id:'orbit',sp:'star_cannon',form:'star',stance:'B',sign:['星环','星阵','束']},
]
export function configure(base,b){
  reset(base);const id=wear(b.sp)
  if(b.forge){
    if(E.listOriginals23().contract!==id)life('bind',id)
    if(b.id==='green-wood')for(const {id:rite} of objectOf(b.sp).scars)life('decline',id,{rite})
    tx({type:'forge',id,shape:{payload:'native',trigger:b.forge,aim:b.forge==='ward'?'threat':'origin',
      hold:0,branches:0,tether:false}})
  }
  const s=snapshot(),licensed=E.swordForms(s)[E.inkForms[b.form]]
  assert(licensed.learned&&(b.stance!=='B'||licensed.second),'form not actually unlocked')
  return s
}
export const tick=(t,type,v={})=>({tick:t,input:{type,...v}})
const manual=tick(1,'mode',{mode:'manual'}),auto=t=>tick(t,'mode',{mode:'auto'})
export const tapes=[
 [], [manual], [manual,tick(20,'q')], [manual,tick(180,'q')],
 [manual,tick(1,'point',{x:-3,y:2}),tick(62,'dash'),tick(110,'aim',{x:1,y:0}),tick(170,'q')],
 [manual,tick(1,'move',{x:.8,y:-.4}),tick(52,'move',{x:0,y:0}),tick(195,'guard'),auto(320)],
 [manual,tick(24,'hold',{hold:true}),tick(111,'hold',{hold:false}),tick(150,'art'),auto(290)],
 [tick(16,'point',{x:2,y:1}),tick(127,'guard'),auto(200)],
 [manual,tick(1,'point',{x:0,y:2}),tick(88,'dash'),tick(183,'art'),tick(230,'q'),auto(420)],
 [manual,tick(1,'point',{x:2,y:-1.5}),tick(190,'guard'),tick(205,'q'),auto(490)],
]
export const heldTapes=[
 [manual,tick(12,'point',{x:1.5,y:.1}),tick(73,'dash'),tick(219,'point',{x:-4,y:2}),auto(450)],
 [manual,tick(89,'aim',{x:-1.2,y:.3}),tick(185,'art'),tick(253,'guard'),auto(519)],
 [manual,tick(19,'point',{x:-1.5,y:-2.1}),tick(99,'guard'),tick(135,'q'),auto(440)],
]
export function field(setup,tape) {
  const a=E.createArena(setup);let c=0
  const roster=a.enemies.map(({id,role,name,x,y,maxHp,spawnTick,wave})=>({id,role,name,x,y,maxHp,spawnTick,wave:wave??1}))
  while(a.status==='running'){const next=a.tick+1;while(tape[c]?.tick===next)E.queueInput(a,tape[c++].input);E.stepArena(a)}
  return {a,result:E.inkResult(a),roster,facts:E.trialBattleFacts24(a),used:c}
}
