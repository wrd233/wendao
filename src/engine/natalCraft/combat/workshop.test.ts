import { describe, expect, it } from 'vitest'
import { seededRandom } from '../../../utils/random'
import { createInitialState } from '../../saveEngine'
import { equipRelicSlot } from '../../gearSetEngine'
import { openV21Laboratory, registerV21Object, previewChange, confirmChange } from '../identity'
import { activeShape,confirmShape,openWorkshop,quoteShape,replayBoundTower } from './workshop'
import type {Shape} from './shaping'
const shape:Shape={trigger:'outward',aim:'crowd',hold:0,payload:'native',branches:1,tether:false}
function workshop() {
 const g=createInitialState(812,seededRandom(812));g.herbs.green_spirit_grass=2
 const hero='s1',object='w1'
 const l=openV21Laboratory(g,'scope-a',hero)
 const r=registerV21Object(l,null,g,{objectId:object,speciesId:'relic_wooden_sword',receipt:'initial',from:'starter'})
 if(!r.ok)throw Error(r.reason)
 const ledger=r.ledger,w=openWorkshop(g,ledger)
 return {g,l:ledger,w,hero,object,consent:{scope:l.header.scope,who:hero,deliberate:true}}
}
describe('材料实验只在具名原物的独立账簿里确认',()=>{
 it('领悟与炼成不同；真值/材料/阶段前置可读，试演不碰资源',()=>{
  const {g,l,w,hero,object,consent}=workshop(),before=structuredClone(g)
  expect(quoteShape(g,l,w,hero,object,{...shape,payload:'thunder'},'no').issues).toContain('no-storm')
  expect(quoteShape(g,l,w,hero,object,{...shape,tether:true},'no').issues).toContain('unlearned')
  const q=quoteShape(g,l,w,hero,object,shape,'first')
  expect(q.issues).toEqual([]);expect(q.cost).toEqual({green_spirit_grass:1});expect(w.spent).toEqual({})
  expect(confirmShape(g,l,w,q,{...consent,deliberate:false})).toMatchObject({ok:false,workshop:w})
  expect(confirmShape(g,l,w,q,consent,()=>false)).toMatchObject({ok:false,workshop:w})
  expect(confirmShape(g,l,w,q,consent,()=>{throw Error('write')})).toMatchObject({ok:false,workshop:w})
  const x=confirmShape(g,l,w,q,consent);if(!x.ok)throw Error(x.reason)
  expect(x.workshop.spent).toEqual({green_spirit_grass:1})
  expect(confirmShape(g,l,x.workshop,q,consent)).toMatchObject({ok:true,duplicate:true,workshop:x.workshop})
  expect(activeShape({...g,herbs:{}},l,x.workshop,hero,object)).not.toBeNull()
  const fight=replayBoundTower(g,l,x.workshop,hero,object,{floor:3,plan:{form:'sword',stance:'A',auto:false}})
  expect(fight.trace.some(e=>e.phase==='hit')).toBe(true);expect(g).toEqual(before)
 })
 it('两个等长但不同的身份分支不可交换旧预览',()=>{
   const {g,l,w,hero,object,consent}=workshop()
   const rename=(name:string)=>confirmChange(l,previewChange(l,hero,'name',{kind:'rename',object,name}),consent)
   const a=rename('云上竹'),b=rename('石上竹');if(!a.ok||!b.ok)throw Error('rename')
   expect(a.ledger.journal.length).toBe(b.ledger.journal.length)
   const first=quoteShape(g,a.ledger,w,hero,object,shape,'same-length')
   expect(first.issues).toEqual([])
   const divergent=confirmShape(g,b.ledger,w,first,consent)
   expect(divergent).toMatchObject({ok:false,workshop:w});expect(w.spent).toEqual({})
 })
 it('同时预览、改炼损失、材料变动、转手、错原物、错档和重新佩戴',()=>{
  const {g,l,w,hero,object,consent}=workshop()
  const first=quoteShape(g,l,w,hero,object,shape,'a'),other=quoteShape(g,l,w,hero,object,{...shape,branches:2},'b')
  expect(confirmShape({...g,herbs:{}},l,w,first,consent).ok).toBe(false)
  const x=confirmShape(g,l,w,first,consent);if(!x.ok)throw Error(x.reason)
  const block=confirmShape(g,l,x.workshop,other,consent);expect(block).toMatchObject({ok:false})
  expect(quoteShape(g,l,x.workshop,hero,object,{...shape,branches:2},'b2').issues).toContain('spent:green_spirit_grass')
  const newShape={...shape,aim:'threat' as const}
  const reforge=quoteShape(g,l,x.workshop,hero,object,newShape,'c')
  expect(reforge.prior?.shape).toEqual(shape);expect(reforge.cost).toEqual({green_spirit_grass:1});expect(reforge.issues).toEqual([])
  expect(confirmShape(g,l,x.workshop,reforge,{...consent,scope:'bad'}).ok).toBe(false)
  expect(activeShape(g,l,x.workshop,hero,'old-lookalike')).toBeNull()
  const undress={...g,...equipRelicSlot(g,'weapon',null)}
  expect(activeShape(undress,l,x.workshop,hero,object)).toBeNull()
  expect(activeShape(g,l,x.workshop,hero,object)).not.toBeNull()
  const gift=confirmChange(l,previewChange(l,hero,'gift',{kind:'gift',object,to:'pupil'}),consent)
  if(!gift.ok)throw Error(gift.reason)
  expect(activeShape(g,gift.ledger,x.workshop,hero,object)).toBeNull()
  // A pupil's signature on a hero's V21 sheet is not a pupil battle snapshot.
  expect(activeShape(g,gift.ledger,x.workshop,'pupil',object)).toBeNull()
  expect(x.workshop.items[object].build.shape).toEqual(shape)
  expect(confirmShape(g,gift.ledger,x.workshop,reforge,consent).ok).toBe(false)
 })
})
