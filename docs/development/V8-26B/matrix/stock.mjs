import assert from 'node:assert/strict'
import {join,resolve} from 'node:path'
import {pathToFileURL} from 'node:url'
import {arms,donors,hash} from './cases.mjs'
const root=resolve(process.env.V826_MATRIX_TREE??process.cwd())
export const F=await import(pathToFileURL(join(root,'docs/development/V8-24B/combat/fixtures.mjs')))
export const {E,get,reset}=F
export const P=await import(pathToFileURL(join(root,'docs/development/V8-25B/matrix/protocol.mjs')))
const {engine}=await import(pathToFileURL(join(root,'docs/development/V8-22B/combat/api.mjs')))
const H=await engine("export {getTowerSegment} from './src/data/roguelike';export {damageInSegment} from './src/engine/combat/runRules'")
const {common,strip,witness,snapshot,wear,tx,life,plan,now,commands}=F
const money=s=>({stones:s.spiritStones,essence:s.relicEssence,herbs:s.herbs.green_spirit_grass??0,vines:s.herbs.corrosive_vine??0})
const eligible=(s,p)=>E.swordForms(s)[E.inkForms[p.form]]
export function stock(kind='final',subset=arms,rightsTaken=3){
 Date.now=()=>now;Math.random=E.seededRandom(260347)
 // Isolated late-game finite budget. Initial access can be synthetic; every payment, observation, wearing, forge and launch is real.
 const initial=common(),all=Object.values(donors).map(x=>'relic_'+x)
 const missing=all.filter(x=>!initial.ownedRelics.includes(x));if(missing.length)Object.assign(initial,E.collectRelics(initial,missing,{source:'unknown',sourceId:'comparison',eventKey:'v826-common-wardrobe'}))
 Object.assign(initial,{spiritStones:1200,relicEssence:100,herbs:{...initial.herbs,green_spirit_grass:40,corrosive_vine:40}})
 reset(initial);strip();for(const name of Object.values(donors)){witness(name);strip()}
 const learner=wear('wooden_sword')
 if(!F.objectOf('wooden_sword').used)witness('wooden_sword')
 if(E.listOriginals23().contract!==learner)life('bind',learner)
 for(let n=0;n<3;n++)tx({type:'growth',action:{kind:'enhance',objectId:learner}})
 const rights=F.objectOf('wooden_sword').scars.map(r=>r.id)
 assert.equal(rights.length,9)
 const ordinary=snapshot(),preResearchMoney=money(ordinary)
 for(let i=0;i<9;i++)life(i<rightsTaken?'take':'decline',learner,{rite:rights[i]})
 const start=commands.length,donorIds=Object.fromEntries(Object.entries(donors).map(([k,x])=>[k,F.objectOf(x).id]))
 assert.equal(new Set(Object.values(donorIds)).size,6)
 if(kind==='final')for(const [key,sourceId] of Object.entries(donorIds)){
  const id=F.objectOf(donors[key]);assert(id.used>0&&id.owner==='self'&&id.holder==='self'&&id.phase==='body')
  tx({type:'study',action:{kind:'learn',sourceId,objectId:learner}})
 }
 const trained=snapshot(),ledger=commands.slice(start),out=new Map()
 for(const b of subset){
  reset(b.tag==='traditional'?ordinary:trained);const mark=commands.length
  if(b.shape)tx({type:'forge',id:learner,shape:b.shape,sourceIds:rights.slice(0,b.count)})
  if(b.key&&kind==='final')tx({type:'study',action:{kind:'fit',objectId:learner,key:b.key}})
  const g=snapshot(),p=plan(b.form,b.stance),licence=eligible(g,p)
  assert(licence.learned&&(p.stance!=='B'||licence.second))
  const setup=E.makeHordeSetup(g,p,1),live=setup.living?.find(x=>x.objectId===learner&&!x.source)
  assert.equal(live?.sources.length??0,b.count)
  if(kind==='final')assert.equal(live?.study26?.key??null,b.key,'fitted study absent from authorized body: '+b.id)
  const save=JSON.parse(E.serializeSave(g,now)),record={b,learner,donorIds,paidFrom:preResearchMoney,remaining:money(g),prior:b.tag==='traditional'?[]:ledger,operations:commands.slice(mark),p,
   body:live??null,rights:E.readLifetime(g).items.find(o=>o.id===learner).scars.map(r=>r.choice),save}
  for(const v of Object.values(record.remaining))assert(v>=0)
  out.set(b.id,{g,p,record})
 }
 return out
}
export function opening(row,floor,realm=6){
 reset(realm===row.g.realmIndex?row.g:{...row.g,realmIndex:realm});const setup=get().beginInk(row.p,floor);assert(setup&&get().launchInk(setup),'official floor launch '+floor)
 const a=E.createArena(setup)
 const roster=a.enemies.map(({id,name,role,maxHp,maxPoise,x,y,spawnTick,wave})=>({id,name,role,maxHp,maxPoise,x,y,spawnTick,wave:wave??1}))
 const h=setup.enemy,segment=H.getTowerSegment(floor),armor=segment.armorReduction,probe=H.damageInSegment(segment,h.hp,h.hp,'sword');return {setup,meta:{floor,realm,name:h.name,domain:h.domain,domainId:h.domainId,speed:h.speed,defense:h.defense,enemyHP:h.hp,
  armor,armorWitness:{templateHP:h.hp,normalProbe:probe,unwarded:H.damageInSegment(segment,h.hp,h.hp,'sword',1)},armorMath:'segment normal sword ward applied by damageInSegment before makeInkSetup player.attack; not enemy.defense (normally zero)',bodies:roster.length,starting:roster.filter(x=>!x.spawnTick).length,
  chasers:roster.filter(e=>e.role==='追').length,casters:roster.filter(e=>e.role==='射').length,guards:roster.filter(e=>e.role==='挡').length,
  solo:roster.length===1&&roster[0].role==='王',poise:Math.max(...roster.map(e=>e.maxPoise)),roster,enemyDigest:hash([setup.enemy,armor,roster,setup.pills])}}
}
