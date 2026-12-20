// Descriptive experimental selectors over independent formal knobs, never a runtime class table.
import assert from 'node:assert/strict'
import {E,common,reset,witness,strip,snapshot,wear,objectOf,life,tx,get,plan,commands} from '../../V8-24B/combat/fixtures.mjs'
export const names=['sword-fan','heavy','net','return','guard','wood','wedge','draw']
const w='wooden_sword'
const shape=(trigger,extra={})=>({payload:'native',trigger,aim:'origin',hold:0,branches:0,tether:false,...extra})
const f=(name,sp,form,stance,count,shape,extra={})=>({name,sp,form,stance,count,shape,...extra})
export function world(){
  const s=common();reset(s)
  // The common ward-run already witnessed silk and robe. Prove the heavy blade the same way,
  // then strip it for every branch. Synthetic progress/wardrobe is not a natural acquisition time.
  witness('iron_cleaver');strip()
  const before=snapshot()
  // Trigger the actual post-mastery witness on an unclaimed floor; combat XP without a selected
  // sword manual is NOT silk-tether training. No manual 'methods' assignment in this fixture.
  reset({...before,bestTowerWave:0,towerInk:{...before.towerInk,seen:[],conquered:[],proofs:{},requested:null,trusted:null},
    equippedTechniques:['tech_qingyun_sword'],mainTechniqueId:'tech_qingyun_sword'})
  witness('silk_sword')
  assert(E.readLifetime(get()).methods.includes('silk-tether'),'native mastery did not teach the tether')
  strip()
  return {...snapshot(),bestTowerWave:before.bestTowerWave,towerPeakWave:before.towerPeakWave,towerInk:before.towerInk,
    equippedTechniques:before.equippedTechniques,mainTechniqueId:before.mainTechniqueId}
}
export function recipes(){
  const cases=[],pair=(name,on,off)=>cases.push({...on,name:name+'/on'},{...off,name:name+'/off'})
  // Removing the split relic really changes species and stats; contrast mechanism-local events, not just a DPS delta.
  pair('sword-fan',f('', 'cloud_sword','sword','A',0),f('',null,'sword','A',0))
  pair('heavy',f('','iron_cleaver','blade','B',0,shape('impact')),f('','iron_cleaver','blade','B',0,null))
  const net=shape('outward',{payload:'thunder',aim:'crowd',tether:true,branches:2})
  pair('net',f('',w,'sword','A',9,net),f('',w,'sword','A',9,{...net,branches:0}))
  const back=shape('return',{route:'fold'});pair('return',f('','silk_sword','sword','B',0,back),f('','silk_sword','sword','B',0,shape('return')))
  pair('guard',f('','jiuxiao_armor','blade','A',0,shape('rebound')),f('','jiuxiao_armor','blade','A',0,null))
  pair('wood',f('',w,'sword','A',0,shape('ward',{aim:'threat'})),f('',w,'sword','A',0,shape('outward',{aim:'origin'})))
  pair('wedge',f('',w,'sword','B',0,shape('return',{edge:'wedge'})),f('',w,'sword','B',0,shape('return')))
  const held=shape('return',{payload:'thunder',hold:1})
  pair('draw',f('',w,'sword','B',3,{...held,timing:'counterbeat'}),f('',w,'sword','B',3,held))
  for(let i=0;i<4;i++){
    const a=!!(i&1),b=!!(i&2)
    cases.push(f('source-pressure/'+i,w,'sword','B',3,shape('return',{
      payload:a?'thunder':'native',...(b&&{edge:'wedge'})})))
    cases.push(f('fold-fan/'+i,w,'sword','B',3,shape('return',{payload:'thunder',aim:'crowd',
      tether:true,branches:a?1:0,...(b&&{route:'fold'})})))
    cases.push(f('pressure-guard/'+i,w,'sword','A',0,shape(a?'ward':'outward',{
      aim:'threat',...(b&&{edge:'wedge'})})))
  }
  // Two independently meaningful comparisons: actual choices (money stays unspent on 0/3),
  // then same original/sunk cost of all nine with exactly 0/3/9 installed. Geometry identical.
  for(const n of [0,3,9])for(const arm of ['chosen','housed'])cases.push(f(arm+'/'+n,w,'sword','B',
    arm==='chosen'?n:9,shape('return',{payload:n?'thunder':'native'}),{active:n}))
  return cases
}
export function make(base,r){
  reset(base);const mark=commands.length,p=plan(r.form,r.stance)
  if(r.sp){
    const originalId=wear(r.sp)
    // Keep the same contract on both sides even when this side never installed a forge. This controls
    // for every passive, raw attribute and intrinsic trait of the individual, not only the species.
    if(r.shape||r.name.startsWith('heavy/')||r.name.startsWith('guard/')){
      if(E.listOriginals23().contract!==originalId)life('bind',originalId)
      const rights=objectOf(r.sp).scars
      if(r.sp===w)for(const [i,s] of rights.entries())life(i<r.count?'take':'decline',originalId,{rite:s.id})
      if(r.active===0){
        const denied=E.previewOriginalAction23({type:'forge',id:originalId,shape:{...r.shape,payload:'thunder'},sourceIds:[]})
        assert(!denied.ok&&denied.reason==='no-storm','no-source controlled refusal')
      }
      if(r.shape)tx({type:'forge',id:originalId,shape:r.shape,...(r.active!==undefined&&{sourceIds:
        r.shape.payload==='thunder'?rights.slice(0,r.active).map(x=>x.id):[]})})
    }
  }
  const s=snapshot(),items=E.listOriginals23(),person=items.items.find(x=>x.id===items.contract)
  const licensed=E.swordForms(s)[E.inkForms[r.form]]
  assert(licensed.learned&&(r.stance!=='B'||licensed.second),'form not available: '+r.name)
  if(r.shape){assert.equal(person?.installed?.shape?.edge,r.shape.edge);assert.deepEqual(person.installed.sources.length,r.shape.payload==='thunder'?(r.active??r.count):0)}
  return {s,p,operations:commands.slice(mark),read:{actualSlots:items.slots,contract:items.contract??null,scope:'controlled-late-wardrobe; real V21 confirmation',
    wallet:[s.spiritStones,s.relicEssence,s.herbs.green_spirit_grass??0,s.herbs.corrosive_vine??0],licensed,shape:r.shape??null}}
}
