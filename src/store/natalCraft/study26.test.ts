import { afterEach, describe, expect, it, vi } from 'vitest'
import { createInitialState, parseSave, SAVE_KEY, serializeSave } from '../../engine/saveEngine'
import { actLives } from '../../engine/chronicle/lives'
import { runInkDuel } from '../../engine/towerInk'
import { readLiveRelics } from '../../engine/towerInk/lifetime'
import { seededRandom } from '../../utils/random'
import { readLifetime } from '../../engine/natalCraft/lifetime/core'
import { validLifetime23 } from '../../engine/natalCraft/lifetime/validate'
import { sourceKey26, readFittedStudy26 } from '../../engine/natalCraft/research/fitted26'
import { applyStudy26, listStudySources26, readStudy26, type StudyCommand26 } from '../../engine/natalCraft/research/study26'
import type { GameState } from '../../types/game'
import { saveSession } from '../saveSession'
import { useWorldStore } from '../worldStore'
import { beginOriginalTrial23, cancelOriginalAction23, commitOriginalAction23, prepareOriginalRematch24,
  previewOriginalAction23, forecastOriginalStudyTrial26, readOriginalDebit24, type OriginalAction23 } from './index'

const day=1798471800000, wood='old:relic_wooden_sword', silk='relic_silk_sword', yes={deliberate:true} as const
const plan={form:'sword',stance:'A',auto:true} as const, get=useWorldStore.getState
function quoted(action:OriginalAction23) {
  const q=previewOriginalAction23(action)
  if (!q.ok) throw Error(q.reason)
  return q
}
function paid(action:OriginalAction23) {
  const {ticket}=quoted(action), r=commitOriginalAction23(ticket,yes)
  if (!r.ok || r.duplicate) throw Error(JSON.stringify(r))
  return readOriginalDebit24(ticket)!
}
const study=(action:StudyCommand26):OriginalAction23=>({type:'study',action})
const learn=(sourceId='r1',fit=true)=>study({kind:'learn',objectId:wood,sourceId,fit})
const fit=()=>study({kind:'fit',objectId:wood,key:'silk-recall'})
const unfit=()=>study({kind:'unfit',objectId:wood})
const specimen=new Map<number,string>()
function mount(bytes:string) {
  const map=new Map([[SAVE_KEY,bytes]])
  let broken=false
  const storage={getItem:(k:string)=>map.get(k)??null,setItem:(k:string,v:string)=>{
    if (broken && k===SAVE_KEY) throw Error('study test primary write failed')
    map.set(k,v)
  }}
  vi.stubGlobal('localStorage',storage); vi.stubGlobal('window',{localStorage:storage})
  const {state,saveStatus}=saveSession.load(); expect(saveStatus).toBe('ready')
  useWorldStore.setState({...state,saveEpoch:get().saveEpoch+1,saveStatus,soundEnabled:false})
  return {map,raw:()=>map.get(SAVE_KEY)!,fail:()=>{broken=true}}
}
/** Fixed-gate test world, not a natural lifetime. Never adds a completion or relic.
 * Identical live F1..5 / F1..31 prefix is cached and is not counted as multiple independent inputs. */
function world(end=5) {
  vi.spyOn(Date,'now').mockReturnValue(day)
  vi.spyOn(Math,'random').mockImplementation(seededRandom(17))
  if (specimen.has(end)) return mount(specimen.get(end)!)
  const fresh=createInitialState(day,seededRandom(17))
  const d=mount(serializeSave({...fresh,realmIndex:2,unlockedSystems:[...new Set<GameState['unlockedSystems'][number]>([...fresh.unlockedSystems,'combat'])],
    spiritStones:2000,relicEssence:100},day))
  for(let f=1;f<=end;f++){
    const opening=get().beginInk(plan,f,'chosen')
    if(!opening||!get().launchInk(opening)) throw Error('not issued: '+f)
    expect(get().settleInk(opening,runInkDuel(opening))).toBe(true);expect(get().bestTowerWave).toBe(f)
    if(f===5) paid({type:'life',action:{kind:'bind',id:wood}})
  }
  specimen.set(end,d.raw())
  return d
}
afterEach(()=>{vi.restoreAllMocks();vi.unstubAllGlobals()})

describe('V26B paid, one-seat observation through actual equipment transactions',()=>{
  it('keeps every read, repeated rehearsal, refused consent and cancelled offer off disk; pays one named receipt',()=>{
    const d=world(), before=d.raw(), donor=readLifetime(get()).items.find(o=>o.id==='r1')
    const facts=readStudy26(get(),wood,'r1')!
    expect(facts).toMatchObject({learned:[],fitted:null,active:null,source:{canLearn:true,retainsSource:true,
      id:'r1',species:silk,originSource:'tower:4:0:0:tower:4:frontier:0',price:{stones:48,essence:4}}})
    expect(listStudySources26(get(),wood).filter(d=>d.canLearn).map(x=>x.id)).toEqual(['r1','r2'])
    const cancelled=quoted(learn()).ticket; expect(cancelOriginalAction23(cancelled)).toBe(true)
    expect(commitOriginalAction23(cancelled,yes)).toMatchObject({ok:false,reason:'closed'})
    const q=quoted(learn()), competing=quoted(learn())
    expect(commitOriginalAction23(q.ticket)).toEqual({ok:false,reason:'not-confirmed'})
    const t=beginOriginalTrial23({floor:5,plan,recordEvents25:true},q.ticket); if(!t.ok)throw Error(t.reason)
    expect(t.opening.before.enemy).toEqual(t.opening.after.enemy)
    expect(t.keys.before).not.toBe(t.keys.after)
    expect(prepareOriginalRematch24(t.trial,'after')).toMatchObject({ok:false,reason:'not-confirmed'})
    expect(d.raw()).toBe(before); expect(readOriginalDebit24(q.ticket)).toBeNull()
    expect(commitOriginalAction23(q.ticket,yes)).toMatchObject({ok:true,duplicate:false})
    const after=d.raw(), debit=readOriginalDebit24(q.ticket)!
    expect(debit.changes.map(l=>[l.resource,l.change])).toEqual([['stones',-48],['essence',-4]])
    expect(commitOriginalAction23(q.ticket,yes)).toEqual({ok:true,duplicate:true})
    expect(commitOriginalAction23(competing.ticket,yes)).toMatchObject({ok:false,reason:'already-learned'})
    expect(readOriginalDebit24(competing.ticket)).toBeNull();expect(d.raw()).toBe(after)
    expect(readLifetime(get()).items.find(o=>o.id==='r1')).toEqual(donor)
    expect(readFittedStudy26(parseSave(after,day)!,wood)).toEqual({key:'silk-recall',originId:'r1',originSpecies:silk,recipientId:wood})
    const rem=prepareOriginalRematch24(t.trial,'after');if(!rem.ok)throw Error(rem.reason)
    expect(rem.launch()).toBe(true)
    const actual=runInkDuel(rem.setup), signed=rem.settle(actual); if(!signed.ok)throw Error(signed.reason)
    expect(signed.comparison).toBe('matched');expect(signed.readAcceptedTurn25?.()?.actual).toEqual(actual)
    expect(readLifetime(get()).items.find(o=>o.id===wood)?.used).toBe(6)
  })

  it('records all six real first-clear sources but never fits more than one or copies a source body or a thunder receipt',()=>{
    const d=world(31), b=readLifetime(get()), offers=listStudySources26(get(),wood).filter(q=>q.canLearn)
    expect(offers).toHaveLength(6)
    expect(offers.map(q=>q.originSource?.split(':')[1])).toEqual(['4','5','23','26','29','31'])
    for(const [i,offer] of offers.entries()){
      const learned=paid(learn(offer.id,i>0))
      expect(learned.changes.map(x=>x.change)).toEqual([-48,-4])
      if (i===0) expect(readFittedStudy26(get(),wood)).toBeNull()
      else {
        expect(readLiveRelics(get())?.filter(l=>l.study26).map(l=>[l.objectId,l.study26!.key,l.sources])).toEqual([[wood,offer.key,[]]])
      }
    }
    const after=parseSave(d.raw(),day)!, book=readLifetime(after), m=readStudy26(after,wood)!
    expect(m.learned).toHaveLength(6);expect(new Set(m.learned.map(x=>x.originId)).size).toBe(6)
    expect(m.learned.every(l=>l.key===sourceKey26(l.originSpecies)&&l.recipientId===wood)).toBe(true)
    expect(book.items.map(o=>[o.id,o.species,o.stars,o.innate,o.scars])).toEqual(b.items.map(o=>[o.id,o.species,o.stars,o.innate,o.scars]))
    expect(paid(unfit()).changes).toEqual([]);expect(readLiveRelics(get())?.some(l=>l.study26)).not.toBe(true)
    expect(paid(fit()).changes).toEqual([]);expect(readFittedStudy26(get(),wood)?.originId).toBe('r1')
    expect(previewOriginalAction23(fit())).toMatchObject({ok:false,reason:'unchanged'})
  })

  it('does not teach by catalogue name, projection, pending gift/roll, idle namesake, or by borrowing a pupil’s body',()=>{
    world(); const raw=serializeSave(get(),day), s=parseSave(raw,day)!
    for(const [who,why] of [[silk,'missing-source'],[wood,'native-hand'],['not-an-id','missing-source']]){
      expect(readStudy26(s,wood,who)?.source?.reason).toBe(why)
    }
    for(const phase of ['replica','projection','absent'] as const){
      const f=structuredClone(s);f.relicLifetime!.items.find(x=>x.id==='r1')!.phase=phase
      expect(applyStudy26(f,{kind:'learn',objectId:wood,sourceId:'r1'})).toEqual({ok:false,reason:'source-not-held'})
    }
    const unused=structuredClone(s);unused.relicLifetime!.items.find(x=>x.id===wood)!.used=0
    expect(readStudy26(unused,wood,'r1')?.source?.reason).toBe('unused')
    const none=structuredClone(s);none.relicEssence=3;expect(readStudy26(none,wood,'r1')?.source?.reason).toBe('materials')
    const pending=structuredClone(s);pending.lives!.plan.gift={item:silk,id:'1:qingxuan'}
    expect(readStudy26(pending,wood,'r1')?.source?.reason).toBe('pending-operation')
    expect(applyStudy26(s,{kind:'learn',objectId:wood,sourceId:'r1',fit:2} as unknown as StudyCommand26)).toMatchObject({ok:false,reason:'invalid-study'})
    expect(get().chronicleAction(live=>actLives(live,{type:'admit',id:'1:qingxuan'}))).toBe(true)
    const waiting=quoted(learn())
    paid({type:'life',action:{kind:'lend',id:'r1',to:'1:qingxuan'}})
    expect(commitOriginalAction23(waiting.ticket,yes)).toEqual({ok:false,reason:'source-not-held'})
    expect(readOriginalDebit24(waiting.ticket)).toBeNull()
    paid({type:'life',action:{kind:'return',id:'r1'}})
    paid(learn());const studied=readStudy26(get(),wood)!, donorBefore=readLifetime(get()).items.find(o=>o.id==='r1')!
    paid({type:'life',action:{kind:'gift',id:'r1',to:'1:qingxuan'}})
    const out=readStudy26(get(),wood,'r1')!;expect(out.active).toEqual(studied.active);expect(out.learned).toEqual(studied.learned)
    expect(out.source?.reason).toBe('source-not-held')
    expect(readLifetime(get()).items.find(o=>o.id==='r1')).toMatchObject({owner:'pupil:1:qingxuan',source:donorBefore.source})
  })

  it('keeps the paid hand, but not its active authority, on an unworn, unbound, or transferred beneficiary',()=>{
    world();paid(learn());paid({type:'life',action:{kind:'unwear',id:wood}})
    expect(readStudy26(get(),wood)).toMatchObject({fitted:'silk-recall',active:null})
    expect(paid(unfit()).changes).toEqual([]);expect(previewOriginalAction23(fit())).toMatchObject({ok:false,reason:'unworn'})
    paid({type:'life',action:{kind:'equip',id:wood}});paid(fit())
    paid({type:'life',action:{kind:'release',id:wood}});expect(readFittedStudy26(get(),wood)).toBeNull()
    paid({type:'life',action:{kind:'renew',id:wood}});expect(readFittedStudy26(get(),wood)?.key).toBe('silk-recall')
    expect(get().chronicleAction(live=>actLives(live,{type:'admit',id:'1:qingxuan'}))).toBe(true)
    paid({type:'life',action:{kind:'gift',id:wood,to:'1:qingxuan'}})
    expect(readStudy26(get(),wood)).toMatchObject({fitted:'silk-recall',active:null})
    expect(previewOriginalAction23(unfit())).toMatchObject({ok:false,reason:'not-held-body'})
  })

  it('never mints a right or publishes a preview on a failed/stale V21 write; a reload needs new consent',()=>{
    const broken=world(), before=broken.raw(), q=quoted(learn())
    broken.fail();expect(commitOriginalAction23(q.ticket,yes)).toEqual({ok:false,reason:'write-not-committed'})
    expect(get().saveStatus).toBe('unavailable');expect(broken.raw()).toBe(before);expect(readOriginalDebit24(q.ticket)).toBeNull()
    expect(readStudy26(get(),wood)?.learned).toEqual([])
    const recovered=world();expect(commitOriginalAction23(q.ticket,yes)).toMatchObject({ok:false,reason:'save-changed'})
    const stale=quoted(learn()), another=serializeSave({...get(),spiritStones:504},day)
    recovered.map.set(SAVE_KEY,another)
    expect(commitOriginalAction23(stale.ticket,yes)).toEqual({ok:false,reason:'write-not-committed'})
    expect(get().saveStatus).toBe('stale');expect(readOriginalDebit24(stale.ticket)).toBeNull();expect(recovered.raw()).toBe(another)
    mount(another);const once=paid(learn());expect(once.changes[0].after).toBe(456)
  })

  it('rejects tampered source, sibling, timestamp, doubled hand or unseen selection in native V21; no legacy default is written',()=>{
    const d=world(), original=d.raw()
    expect(JSON.stringify(parseSave(original,day)!.relicLifetime)).not.toContain('study26')
    readStudy26(get(),wood,'r1');expect(d.raw()).toBe(original)
    paid(learn());const accepted=d.raw()
    const check=(f:(w:NonNullable<ReturnType<typeof readLifetime>['items'][number]['study26']>)=>void)=>{
      const raw=JSON.parse(accepted) as GameState;f(raw.relicLifetime!.items.find(o=>o.id===wood)!.study26!)
      expect(validLifetime23(raw)).toBe(false);expect(parseSave(JSON.stringify(raw),day)).toBeNull()
    }
    const wrong=JSON.parse(accepted) as GameState
    wrong.relicLifetime!.items.find(o=>o.id===wood)!.study26!.lessons[0].originId='r2'
    expect(readFittedStudy26(wrong,wood)).toBeNull() // even an unparsed caller cannot substitute an extant wrong-species source
    check(x=>{x.lessons[0].recipientId='r2'});check(x=>{x.lessons[0].originId='r2'})
    check(x=>{x.lessons[0].originSource='unknown'});check(x=>{x.lessons[0].originId='r999999'})
    check(x=>{x.lessons[0].life=2});check(x=>{x.lessons[0].epoch=9})
    check(x=>{x.lessons.push({...x.lessons[0]})}); check(x=>{x.fitted='mirror-turn'})
    check(x=>{x.lessons.length=0});expect(readStudy26(get(),wood)!.learned).toHaveLength(1)
  })

  it('refuses a nonfinite or too-coarse wallet instead of silently charging zero or the wrong price',()=>{
    const d=world(), raw=d.raw(), s=parseSave(raw,day)!
    for(const balance of [{spiritStones:2**60},{relicEssence:2**58}]) {
      expect(applyStudy26({...s,...balance},{kind:'learn',objectId:wood,sourceId:'r1'})).toEqual({ok:false,reason:'unrepresentable-payment'})
      useWorldStore.setState({...s,...balance})
      expect(previewOriginalAction23(learn())).toEqual({ok:false,reason:'unrepresentable-payment'})
      expect(d.raw()).toBe(raw)
    }
    expect(applyStudy26({...s,spiritStones:Infinity},{kind:'learn',objectId:wood,sourceId:'r1'})).toEqual({ok:false,reason:'invalid-balance'})
    const q=applyStudy26({...s,spiritStones:100.25},{kind:'learn',objectId:wood,sourceId:'r1'})
    expect(q.ok&&q.patch.spiritStones).toBe(52.25)
  })

  it('lets an eligible owner with no stones rehearse the actual hand, never launch its unpaid result or borrow eligibility',()=>{
    world();const d=mount(serializeSave({...get(),spiritStones:0,relicEssence:0},day))
    const before=d.raw()
    const free=forecastOriginalStudyTrial26(wood,'r1',{floor:5,plan})
    if(!('mode' in free)||!free.result.ok)throw Error('no rehearsal')
    expect(free.withheld).toBe('materials');expect(free.result.opening.before.enemy).toEqual(free.result.opening.after.enemy)
    expect(free.result.keys.before).not.toEqual(free.result.keys.after);expect(free).not.toHaveProperty('ticket')
    expect(free.result).not.toHaveProperty('trial')
    expect(forecastOriginalStudyTrial26(wood,'r99',{floor:5,plan})).toEqual({ok:false,reason:'missing-source'})
    expect(previewOriginalAction23(learn())).toEqual({ok:false,reason:'materials'})
    expect(d.raw()).toBe(before);expect(readFittedStudy26(get(),wood)).toBeNull()
  })

  it('retains an exact paid smith-source receipt even after the named donor is safely reclaimed, never twice',()=>{
    world();useWorldStore.setState({herbs:{corrosive_vine:1}})
    const made=paid({type:'growth',action:{kind:'smith',species:silk,method:'plain',keep:'all'}})
    const source=made.objectId!;expect(source).not.toBe('r1')
    // Both donors are equally real; consent binds only the selected physical spare.
    const donor=readLifetime(get()).items.find(o=>o.id===source)!
    paid(learn(source));const prior=readStudy26(get(),wood)!.learned
    expect(prior[0]).toMatchObject({originId:source,originSource:donor.source})
    expect(previewOriginalAction23(learn('r1'))).toMatchObject({ok:false,reason:'already-learned'})
    paid({type:'growth',action:{kind:'reclaim',objectId:source}})
    const restored=parseSave(serializeSave(get(),day),day)!;expect(restored).not.toBeNull()
    expect(restored.relicLifetime!.items.some(o=>o.id===source)).toBe(false)
    expect(readFittedStudy26(restored,wood)?.originId).toBe(source);expect(readStudy26(restored,wood)!.learned).toEqual(prior)
    expect(previewOriginalAction23(learn(source))).toMatchObject({ok:false,reason:'missing-source'})
    expect(previewOriginalAction23({type:'growth',action:{kind:'reclaim',objectId:source}})).toMatchObject({ok:false})
  })
})
