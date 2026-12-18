import { describe,it,expect } from 'vitest'
import { createInitialState } from '../../saveEngine'
import { seededRandom } from '../../../utils/random'
import type { GameState } from '../../../types/game'
import { projectLifetime,readLifetime,newOriginal } from '../lifetime/core'
import { activeForge23,quoteForge23,confirmForge23,previewForge23 } from './formalForge'
import { checkBuild,type Shape } from './shaping'
import { forgeKey23 } from './forgeSemantic'
import { readFittedBuild,forgeGeometry23 } from './fitted'
const wood='relic_wooden_sword'
const A:Shape={payload:'thunder',trigger:'return',aim:'origin',hold:0,branches:1,tether:true}
const B:Shape={...A,trigger:'outward'}
const flip:Shape={tether:true,branches:1,route:'sealed',hold:0,aim:'origin',trigger:'return',payload:'thunder'}
const r=['1/0/breakthrough/1/1','1/0/breakthrough/2/2']
// Deliberately prepared late-game ledger for mechanical boundaries; it is not claimed as a natural acquisition.
function state(herbs=7){
 const s=createInitialState(817,seededRandom(211));s.realmIndex=4
 s.herbs.green_spirit_grass=herbs;s.herbs.corrosive_vine=herbs
 const book=readLifetime(s),o=book.items.find(x=>x.species===wood)!
 o.phase='body';o.used=2;book.rites=2;o.scars=r.map((id,i)=>({id,kind:'breakthrough',target:String(i+1),life:1,choice:'taken'}))
 book.slots.weapon=o.id;book.contract=o.id;book.methods=['silk-tether']
 return {...s,...projectLifetime(s,book)}
}
const id=(s:GameState)=>s.relicLifetime!.contract!
const o=(s:GameState)=>s.relicLifetime!.items.find(x=>x.id===id(s))!
function fit(s:GameState,shape:Shape,key:string,sources?:string[]){
 const q=quoteForge23(s,id(s),shape,key,sources),v=confirmForge23(s,q,true)
 expect(q.reason).toBeUndefined();if(!v.ok)throw Error(v.reason);return {...s,...v.patch}
}
describe('正式按原物落锤：结构等价不收费，真正改炼才扣现有材料',()=>{
 it('属性次序、显隐封存、不同请求号与相同来源重排在最后一份材料后仍是零价',()=>{
   const before=state(1),beforeBytes=JSON.stringify(before),key=id(before)
   const p=quoteForge23(before,key,A,'A',r), swapped=quoteForge23(before,key,flip,'A',[...r].reverse())
   expect(p.fingerprint).toBe(swapped.fingerprint);expect(p.cost).toEqual({green_spirit_grass:1,corrosive_vine:1})
   const s=fit(before,A,'A',r)
   expect([s.herbs.green_spirit_grass,s.herbs.corrosive_vine]).toEqual([0,0])
   expect(quoteForge23(s,key,flip,'different',[...r].reverse())).toMatchObject({reason:'unchanged',cost:{}})
   expect(confirmForge23(s,p,true)).toEqual({ok:false,reason:'unchanged'})
   expect(JSON.stringify(before)).toBe(beforeBytes);expect(activeForge23(s,key)?.sources).toEqual(r)
 })
 it('A→B→A 必须确认为两次不同改炼，旧 A 票永不能反向覆盖 B',()=>{
   const before=state(),key=id(before),p=quoteForge23(before,key,A,'op-A')
   const a=fit(before,A,'op-A'),b=fit(a,B,'op-B')
   expect(confirmForge23(b,p,true)).toEqual({ok:false,reason:'requote'})
   const a2=fit(b,flip,'op-A-again')
   expect([a2.herbs.green_spirit_grass,a2.herbs.corrosive_vine]).toEqual([4,4])
   expect(forgeKey23(o(a2).installed!)).toBe(forgeKey23(o(a).installed!))
 })
 it('仅改变选定的实证来源、材料、发动、落点或等待拍数也要报价，重复、未知和不兼容来源拒绝',()=>{
   const st=state(),s=fit(st,A,'first',[r[0]]),key=id(s)
   const variants:[Shape,string[],string][]=[
    [A,[r[1]],'source'],[{...A,tether:false},[r[0]],'material'],[B,[r[0]],'trigger'],
    [{...A,aim:'crowd'},[r[0]],'aim'],[{...A,hold:1},[r[0]],'hold'],[{...A,route:'crossing'},[r[0]],'route']]
   for(const [p,ids,k] of variants)expect(quoteForge23(s,key,p,k,ids).ok).toBe(true)
   expect(quoteForge23(s,key,A,'foreign',['other-sword'])).toMatchObject({reason:'source-not-taken'})
   expect(quoteForge23(s,key,A,'dup',[r[0],r[0]])).toMatchObject({reason:'bad-source'})
   expect(quoteForge23(s,key,{...A,payload:'native'},'native',r)).toMatchObject({reason:'bad-source'})
   expect(quoteForge23(s,key,{...A,hold:2,route:'crossing'},'over',r)).toMatchObject({reason:'no-room'})
 })
 it('材料波动、领悟变化、改名/改契、明确拒绝和确权中断不产生补丁或扣款',()=>{
   const s=state(),key=id(s),q=quoteForge23(s,key,A,'first')
   expect(confirmForge23(s,q,false)).toEqual({ok:false,reason:'not-confirmed'})
   for(const f of [(g:GameState)=>g.herbs.green_spirit_grass++, (g:GameState)=>o(g).name='新号',
    (g:GameState)=>g.relicLifetime!.methods.splice(0), (g:GameState)=>o(g).scars[0].choice='later',
    (g:GameState)=>g.relicLifetime!.contract=null,(g:GameState)=>o(g).holder='sect:q']){
     const changed=structuredClone(s);f(changed);const before=JSON.stringify(changed)
     const result=confirmForge23(changed,q,true);expect(result.ok).toBe(false);expect(result).not.toHaveProperty('patch')
     expect(JSON.stringify(changed)).toBe(before)
   }
 })
 it('旧种调用歧义拒绝；同型新物不因同名和旧装备记录借走旧剑的雷与打法',()=>{
   const st=state(),s=fit(st,A,'first'),book=readLifetime(s),orig=o(s),other=newOriginal(book,wood,'targeted:double-node','twin')
   book.seq++;other.used=1;book.items.push(other)
   const both={...s,...projectLifetime(s,book)}
   expect(quoteForge23(both,wood,A,'legacy')).toMatchObject({reason:'unknown-or-ambiguous'})
   expect(activeForge23(both,orig.id)?.objectId).toBe(orig.id)
   expect(activeForge23(both,other.id)).toBeNull()
   const hand=readLifetime(both);hand.slots.weapon=other.id
   const swapped={...both,...projectLifetime(both,hand)};expect(readFittedBuild(swapped)).toBeUndefined()
   const otherBook=readLifetime(swapped);otherBook.contract=other.id
   const bound={...swapped,...projectLifetime(swapped,otherBook)};expect(activeForge23(bound)).toBeNull()
   expect(quoteForge23(bound,other.id,A,'theft',r)).toMatchObject({reason:'source-not-taken'})
   expect(quoteForge23(bound,other.id,A,'empty')).toMatchObject({reason:'no-storm'})
 })
 it('未立契、未佩戴、借出、投影、少一份自有证据、悬空或占双槽均不激活；模拟不写正式状态',()=>{
   const s=fit(state(),A,'first'),q=previewForge23(s,id(s),B),saved=JSON.stringify(s)
   expect(q.previewOnly).toBe(true);expect(q.build).not.toBeNull();checkBuild(s,q.build!)
   expect(readFittedBuild(s)?.shape.trigger).toBe('return');expect(JSON.stringify(s)).toBe(saved)
   for(const f of [(g:GameState)=>g.relicLifetime!.contract=null, (g:GameState)=>g.equippedBySlot.weapon=null,
    (g:GameState)=>g.equippedRelics.splice(0),(g:GameState)=>delete g.relicLifetime!.slots.weapon,(g:GameState)=>g.relicLifetime!.slots.natal=id(g),
    (g:GameState)=>o(g).holder='pupil',(g:GameState)=>o(g).owner='pupil',(g:GameState)=>o(g).phase='projection',
    (g:GameState)=>o(g).used=0,(g:GameState)=>o(g).scars[0].choice='later',(g:GameState)=>g.natalWeaponId=null]){
     const g=structuredClone(s);f(g);expect(readFittedBuild(g)).toBeUndefined()
   }
   const unbound=structuredClone(s);unbound.relicLifetime!.contract=null
   const dry=previewForge23(unbound,id(s),A);expect(dry).toMatchObject({previewOnly:true,reason:'unbound',build:{sources:r}})
   expect(readFittedBuild(unbound)).toBeUndefined();expect(()=>checkBuild(unbound,activeForge23(s)!)).toThrow()
 })
 it('孤剑破天只允许第一件真实装备，后槽深炼不会绕过试炼：报价、提交、正式战斗判定一致',()=>{
   const st=state(),book=readLifetime(st),robe=newOriginal(book,'relic_jiuxiao_armor','unknown')
   book.seq++;robe.used=1;robe.scars=structuredClone(o(st).scars);book.items.push(robe);book.slots.armor=robe.id;book.contract=robe.id
   const start={...st,...projectLifetime(st,book)},shape:Shape={...A,trigger:'rebound',branches:0}
   const ready=fit(start,shape,'fit-robe');expect(readFittedBuild(ready)?.objectId).toBe(robe.id)
   const trial={...ready,trials:{...ready.trials,activeId:'lone_sword'}}
   const q=quoteForge23(trial,robe.id,shape,'denied')
   expect(q).toMatchObject({ok:false,reason:'unworn',cost:{}})
   expect(confirmForge23(trial,q,true)).toEqual({ok:false,reason:'unworn'})
   expect(readFittedBuild(trial)).toBeUndefined()
   const b=readLifetime(trial);delete b.slots.weapon
   const solo={...trial,...projectLifetime(trial,b)}
   expect(readFittedBuild(solo)?.objectId).toBe(robe.id)
 })
 it('七个载体共享边界，拒绝伪造来源、借剑材料给重刀、子弹自触发及错拍',()=>{
   expect(forgeGeometry23('relic_jiuxiao_armor',{...A,trigger:'rebound',branches:0},r)).toBeNull()
   expect(forgeGeometry23('relic_iron_cleaver',{...A,trigger:'impact'},r)).toBe('no-flex')
   expect(forgeGeometry23(wood,{...A,trigger:'child-impact'},r)).toBe('self-trigger')
   expect(forgeGeometry23(wood,{...A,trigger:'reflection'},r)).toBe('wrong-beat')
 })
})
