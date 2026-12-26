import {describe,it,expect} from 'vitest'
import {listItemCatalog} from '../../../engine/itemCatalog'
import {getOriginalPlate,getLifetimeItemPlate,loadLifetimePlate,loadMatureBambooStudy,type BodyLook23} from '.'
const bamboo:BodyLook23={id:'one',species:'relic_wooden_sword',form:'relic_wooden_sword',innate:'ordinary',phase:'body'}
describe('lifelong optical contract (never awards a body)',()=>{
 it('retains all true catalogue IDs and full names without reporting category art as a real original',()=>{
  expect(listItemCatalog()).toHaveLength(569)
  for(const r of listItemCatalog())for(const px of [16,24,32,48,96]){
   const p=getLifetimeItemPlate(r,px)!;expect(p.ref).toEqual({kind:r.kind,id:r.id}); expect(p.fullName).toBeTruthy();expect(p.originalId).toBeNull()
   expect(p.innate).toBeNull(); expect(p.glyph).toBeTruthy()
   if(r.kind==='codex')expect(p.family).toBe('category')
   if(r.kind==='seed')expect(p.kindQualifier).toBe(true)
  }
 })
 it('fixes the three photographed shapes without changing species, slots, names or the ability to wear them',async()=>{
  for(const [id,name,slot] of [['jiuxiao_armor','紫霄雷甲','armor'],['shennian_mask','剑傀面具','ornament'],['danhuo_robe','烈火法衣','armor']]){
   const ref={kind:'relic' as const,id:'relic_'+id},a=getLifetimeItemPlate(ref,16)!,b=getLifetimeItemPlate(ref,48)!
   expect(a).toMatchObject({fullName:name,nativeSlot:slot,layer:'micro',nameRequired:true,sheet:'23-optical'})
   if(id==='shennian_mask')expect(a.visualClass).toBe('face-mask');expect(b.layer).toBe('legacy');expect(b.sheet).toBe('22-or-older');expect(await loadLifetimePlate(a)).not.toEqual(await loadLifetimePlate(b))
  }
 })
 it('two bodies of a species retain separate knots and accessible names, not guessed thunder or maturation',async()=>{
  const a=getOriginalPlate({...bamboo,name:'故里'},16)!,b=getOriginalPlate({...bamboo,id:'two',name:'新竹',innate:'twin'},16)!
  expect(a).toMatchObject({originalId:'one',personalName:'故里',innate:null,sheet:'23-optical',glyph:'trait--bamboo-ordinary'})
  expect(b).toMatchObject({originalId:'two',personalName:'新竹',innate:'twin',rareMark:'twin-node',glyph:'trait--bamboo-twin',sheet:'23-optical',shortNameNeeded:true})
  const imgs=await Promise.all(['stout','swift','storm-knot','twin'].map(innate=>loadLifetimePlate(getOriginalPlate({...bamboo,innate},24))))
  expect(new Set(imgs).size).toBe(4);expect(imgs.every(x=>x&&!x.startsWith('data:'))).toBe(true)
  expect(getOriginalPlate({...bamboo,form:'crucible',innate:'twin'},32)).toMatchObject({unresolvedAppearance:true,innate:null})
  expect(getOriginalPlate({...bamboo,phase:'projection',innate:'twin'},32)).toMatchObject({unresolvedAppearance:true,innate:null})
  const silk={...bamboo,species:'relic_silk_sword',form:'relic_silk_sword',innate:'linger'}
  expect(getOriginalPlate(silk,32)).toMatchObject({unresolvedAppearance:true,innate:'linger'})
 })
 it('unknown handles and unsafe dimensions give no image, study must be an explicit, size-appropriate call',async()=>{
  for(const id of ['bad','../ref','__proto__']) expect(getLifetimeItemPlate({kind:'relic',id},24)).toBeNull()
  for(const n of [-1,0,NaN,Infinity])expect(getOriginalPlate(bamboo,n)).toBeNull()
  expect(await loadMatureBambooStudy(24)).toBeTruthy(); expect(await loadMatureBambooStudy(193)).toBeNull()
 })
})
