import {describe,it,expect} from 'vitest'
import {seededRandom} from '../../../utils/random'
import {createInitialState} from '../../saveEngine'
import {makeHordeSetup} from '../../towerFusion'
import {createArena} from '../../towerInk'
import type {ArenaHit,ArenaState} from '../../towerInk/types'
import {point} from '../../towerInk/geometry'
import {projectLifetime,readLifetime} from '../lifetime/core'
import {applyLifetime} from '../lifetime/actions'
import {newChannel,stepChannel,type ChannelBuild} from './trajectory'
import type {Shape} from './shaping'
import {forgeGeometry23,readFittedBuild} from './fitted'
import {canonicalShape23,forgeKey23} from './forgeSemantic'
import {confirmForge23,quoteForge23} from './formalForge'

const wood='relic_wooden_sword'
const shape:Shape={payload:'thunder',trigger:'outward',aim:'origin',branches:0,tether:false,hold:0}
const channels=(s:Shape):ChannelBuild=>({species:wood,shape:s,objectId:'geometric-control',sources:['verified-in-fixture']})
// Synthetic geometry for exact distances, not a claim of natural drops or a separately simulated battle.
function geometry(){
 const game=createInitialState(541,seededRandom(541))
 const s=createArena(makeHordeSetup(game,{form:'sword',stance:'A',auto:true},5))
 Object.assign(s.player,{x:0,y:0})
 const target={...s.enemies[0],id:1,x:4,y:0,hp:100000,maxHp:100000,spawnTick:0,role:'射' as const,radius:.15}
 s.enemies=[target,{...target,id:2,x:2,y:-.775},{...target,id:3,x:7,y:4}]
 s.hazards=[]
 return s
}
const cue=(s:ArenaState,kind='去',amount=1,target=1):ArenaHit=>({tick:s.tick,source:0,target,kind,
 x:4,y:0,description:'',actual:amount,damage:amount,poise:0,phase:amount?'常':'空',hp:s.player.hp,enemyHp:300000,shield:0,broken:false,q:false})
const warning=(s:ArenaState,src=3)=>({source:src,shape:'line' as const,start:s.tick,end:s.tick+55,
 from:{x:7,y:4},to:point(s.player),radius:.5,white:true,damage:1,sequence:0,name:'controlled wind-up'})

describe('器随人道·真实发招与有限载荷',()=>{
 it('凡常默认仍是相同实物；守脉不能凭空蓄势，硬胚不能折返，旁引不能凭空牵引',()=>{
  const base={shape,sources:['R']},defaults={shape:{...shape,timing:'steady' as const,route:'sealed' as const},sources:['R']}
  expect(forgeKey23(defaults)).toBe(forgeKey23(base));expect(canonicalShape23(defaults.shape)).toEqual(shape)
  const bad=(a:Shape,species:string=wood)=>forgeGeometry23(species,a,['R'])
  expect(bad({...shape,timing:'counterbeat'})).toBe('needs-hold')
  expect(bad({...shape,trigger:'ward',timing:'counterbeat',hold:1})).toBe('wrong-beat')
  expect(bad({...shape,route:'fold',trigger:'impact'},'relic_iron_cleaver')).toBe('no-flex')
  expect(bad({...shape,aim:'relay'})).toBe('needs-tether')
  expect(bad({...shape,route:'fold',aim:'relay',tether:true,hold:1,branches:1,timing:'counterbeat'})).toBe('no-room')
  expect(bad({...shape,hold:NaN as 0})).toBe('invalid')
  for(const carrier of [wood,'relic_silk_sword'])expect(bad({...shape,aim:'relay',tether:true,route:'fold'},carrier)).toBeNull()
 })
 it('形体从原点折回；去、回各耗一次定额，原体空失也不得补回第一份',()=>{
  const launch=(route:Shape['route'],outMiss=false)=>{
   const s=geometry(),b=channels({...shape,route}),c=newChannel()
   for(s.tick=1;s.tick<=42;s.tick++){
    if(outMiss&&s.tick===8)s.enemies[0].y=4
    stepChannel(s,c,b,s.tick===1?[cue(s)]:s.log.slice(-2))
   }
   return {hits:c.log.filter(e=>e.phase==='hit'),c}
  }
  const full=launch('sealed'),fold=launch('fold'),miss=launch('fold',true)
  expect(full.hits.map(h=>h.target)).toEqual([1])
  expect(fold.hits.map(h=>h.target)).toEqual([1,2]);expect(fold.c.counter).toBe(1)
  expect(fold.hits[0].amount/full.hits[0].amount).toBeCloseTo(.55,4)
  expect(fold.hits[1].amount/full.hits[0].amount).toBeCloseTo(.45,4)
  expect(miss.hits.map(h=>h.target)).toEqual([2]);expect(miss.hits[0].amount).toBe(fold.hits[1].amount)
  expect(fold.c.peak).toBe(1);expect(fold.c.flights).toHaveLength(0)
 })
 it('一击先蓄；同拍、旧线、虚击、仿造子弹、切托管都不能续期或洗冷却',()=>{
  const s=geometry(),c=newChannel(),b=channels({...shape,timing:'counterbeat',hold:1})
  s.tick=1;s.hazards=[warning(s)];stepChannel(s,c,b,[cue(s,'去',0,0),cue(s,'竹折留雷')]);expect(c.armedAt).toBeUndefined()
  s.tick=2;stepChannel(s,c,b,[cue(s)]);s.hazards=[warning(s)];stepChannel(s,c,b,[]);expect(c.armedAt).toBe(2);expect(c.counter).toBe(0)
  s.tick=6;stepChannel(s,c,b,[cue(s)]);expect(c.armedAt).toBe(2)
  s.tick=9;s.hazards=[warning(s)];stepChannel(s,c,b,[]);expect(c.armedAt).toBeUndefined();expect(c.counter).toBe(1)
  expect(c.log[0]).toMatchObject({why:'stored-beat-met-threat',target:3})
  s.tick=11;s.mode='manual';s.hold=true;stepChannel(s,c,b,[cue(s)])
  expect(c.armedAt).toBeUndefined();expect(c.last).toBe(9)
  const wait=newChannel()
  s.tick=100;stepChannel(s,wait,b,[cue(s)])
  s.tick=147;stepChannel(s,wait,b,[cue(s)]);expect(wait.armedAt).toBe(100)
  s.tick=191;s.hazards=[warning(s)];stepChannel(s,wait,b,[cue(s)])
  expect(wait.armedAt).toBeUndefined();expect(wait.counter).toBe(0);expect(wait.expiredWindows).toBe(1)
 })
 it('预储只拦自己这一拍命中的正在出招者；旧/旁路/红招不受牵连',()=>{
  for(const parryable of [true,false]){
   const s=geometry(),c=newChannel(),b=channels({...shape,timing:'counterbeat',hold:1})
   s.tick=1;stepChannel(s,c,b,[cue(s)])
   s.tick=3
   if(!parryable)s.enemies[2].role='王'
   s.hazards=[{...warning(s),white:false,end:s.tick+138}, {...warning(s),start:2,sequence:91}, {...warning(s,2),sequence:92}]
   stepChannel(s,c,b,[])
   for(s.tick=4;s.tick<=24;s.tick++)stepChannel(s,c,b,[])
   expect(c.defused).toBe(parryable?1:0)
   expect(s.hazards.some(h=>h.start===3&&h.source===3)).toBe(!parryable)
   expect(s.hazards.filter(h=>h.sequence>=91)).toHaveLength(2)
  }
 })
 it('牵丝只寻真实第二身；孤敌、空挥、待入场、满额通道不获命中',()=>{
  for(const [caseName,expectTarget] of [['cluster',2],['single',null],['empty',null],['later',null]] as const){
   const s=geometry(),c=newChannel(),b=channels({...shape,aim:'relay',tether:true});s.tick=1
   if(caseName!=='cluster')s.enemies=s.enemies.slice(0,caseName==='later'?2:1)
   if(caseName==='later')s.enemies[1].spawnTick=200
   const hit=caseName==='empty'?cue(s,'去',0,0):cue(s)
   stepChannel(s,c,b,[hit],0)
   expect(c.flights).toHaveLength(0);expect(c.log.find(e=>e.phase==='launch')?.target).toBe(expectTarget)
   expect(c.log.at(-1)?.why).toBe(caseName==='cluster'?'flight-cap':'no-flight')
   expect(s.log).toHaveLength(0)
  }
 })
 it('同雷量换绑保留有证源物权，不重买同一草藤；无材料可换但伪源、旧票、重报仍拒绝',()=>{
  const g=createInitialState(661);g.realmIndex=4;g.herbs.green_spirit_grass=1;g.herbs.corrosive_vine=1
  const book=readLifetime(g),o=book.items.find(x=>x.species===wood)!,ids=['1/0/breakthrough/2/1','1/0/breakthrough/4/2']
  book.rites=2;book.methods=['silk-tether'];book.contract=o.id;book.slots.weapon=o.id;o.phase='body';o.used=2
  o.scars=ids.map((id,i)=>({id,life:1,target:String(2+i*2),kind:'breakthrough',choice:'taken',undo:2}))
  const a={...g,...projectLifetime(g,book)},s={...shape,aim:'relay' as const,tether:true,branches:1 as const}
  const q=quoteForge23(a,o.id,s,'install',[ids[0]])
  const first=confirmForge23(a,q,true);if(!first.ok)throw Error(first.reason)
  const b={...a,...first.patch},rebind=quoteForge23(b,o.id,s,'sources',[ids[1]])
  expect(rebind).toMatchObject({ok:true,cost:{}})
  const update=confirmForge23(b,rebind,true);if(!update.ok)throw Error(update.reason)
  const c={...b,...update.patch};expect(c.herbs).toEqual(b.herbs);expect(readFittedBuild(c)?.sources).toEqual([ids[1]])
  expect(applyLifetime(c,{kind:'undo',id:o.id,rite:ids[1]})).toMatchObject({ok:false,reason:'sealed-or-installed'})
  expect(applyLifetime(c,{kind:'undo',id:o.id,rite:ids[0]}).ok).toBe(true)
  expect(quoteForge23(c,o.id,s,'again',[ids[1]])).toMatchObject({ok:false,reason:'unchanged',cost:{}})
  expect(quoteForge23(c,o.id,s,'wrong',['foreign'])).toMatchObject({ok:false,reason:'source-not-taken'})
  expect(confirmForge23(c,q,true).ok).toBe(false)
 })
})
