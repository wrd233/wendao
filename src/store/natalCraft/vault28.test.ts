import {afterEach,expect,it,vi} from 'vitest'
import {createInitialState,parseSave,serializeSave,SAVE_KEY} from '../../engine/saveEngine'
import {readVault28,applyVault28} from '../../engine/natalCraft/vault28'
import {readLifetime} from '../../engine/natalCraft/lifetime/core'
import {seededRandom} from '../../utils/random'
import {saveSession} from '../saveSession'
import {useWorldStore as store} from '../worldStore'
import {commitOriginalAction23,previewOriginalAction23} from './index'
import {createVaultPayments28} from './vault28'
import type {GameState} from '../../types/game'
const stamp=1798471800000,get=store.getState,wood='relic_wooden_sword',payments=createVaultPayments28(store)
const prior=get()
function mount(raw?:string){
 vi.spyOn(Date,'now').mockReturnValue(stamp)
 const f={...createInitialState(stamp,seededRandom(11)),realmIndex:4,spiritStones:3000,relicEssence:10}
 f.unlockedSystems=[...new Set([...f.unlockedSystems,'market' as const])];f.herbs={...f.herbs,green_spirit_grass:30}
 const map=new Map([[SAVE_KEY,raw??serializeSave(f,stamp)]]);let failed=false
 const storage={getItem:(k:string)=>map.get(k)??null,setItem:(k:string,v:string)=>{if(failed&&k===SAVE_KEY)throw Error('primary rejected');map.set(k,v)},removeItem:(k:string)=>map.delete(k)}
 vi.stubGlobal('localStorage',storage);vi.stubGlobal('window',{localStorage:storage})
 const loaded=saveSession.load();expect(loaded.saveStatus).toBe('ready')
 store.setState({...loaded.state,saveEpoch:get().saveEpoch+1,saveStatus:'ready'})
 return {raw:()=>map.get(SAVE_KEY)!,fail:()=>{failed=true}}
}
function make(n:number){
 for(let i=0;i<n;i++){const q=previewOriginalAction23({type:'growth',action:{kind:'smith',species:wood,method:'plain',keep:'all'}})
  if(!q.ok)throw Error(q.reason);expect(commitOriginalAction23(q.ticket,{deliberate:true}).ok).toBe(true)}
}
function commit(id:string){return get().chronicleAction((s:GameState)=>{const a=applyVault28(s,id,'release');return a.ok?a.patch:null})}
afterEach(()=>{store.setState(prior);vi.restoreAllMocks();vi.unstubAllGlobals()})
it('actual primary rejects a release: exact UID, sibling, wallet and paid chronology stay unchanged and can retry on remount',()=>{
 const d=mount();make(2);const row=readVault28(get()).items.find(o=>!o.protected)!,uid=row.id,sibling=row.replacement!
 const pres=d.raw(),purse=get().relicEssence,seq=readLifetime(get()).seq;d.fail();expect(commit(uid)).toBe(false)
 expect(d.raw()).toBe(pres);expect(get().saveStatus).toBe('unavailable');expect(get().relicEssence).toBe(purse);expect(readLifetime(get()).items.some(o=>o.id===uid)).toBe(true)
 const d2=mount(pres);expect(commit(uid)).toBe(true);const once=d2.raw()
 expect(commit(uid)).toBe(false);expect(d2.raw()).toBe(once)
 const saved=parseSave(once,stamp)!;expect(saved.relicEssence).toBe(purse+2);expect(saved.relicLifetime!.seq).toBe(seq)
 expect(saved.relicLifetime!.items.some(o=>o.id===sibling)).toBe(true);expect(saved.relicLifetime!.items.some(o=>o.id===uid)).toBe(false)
})
it('A integration: the new writer never reports a gacha prize, debits a stone or advances pity on rejected primary',()=>{
 const d=mount(),initial=d.raw(),balance=get().spiritStones,turn=get().gacha.totalDraws;d.fail()
 const denied=payments.draw(1,'stones');expect(denied).toEqual({ok:false,reason:'write-not-committed'})
 expect(d.raw()).toBe(initial);expect([get().spiritStones,get().gacha.totalDraws]).toEqual([balance,turn])
 const d2=mount(initial);const ok=payments.draw(1,'stones');expect(ok.ok).toBe(true)
 expect(parseSave(d2.raw(),stamp)!.gacha.totalDraws).toBe(turn+1);expect(get().spiritStones).toBe(balance-300)
})
it('live market never publishes a prize or charge when the primary write fails',()=>{
 const d=mount(),initial=d.raw(),balance=get().spiritStones;d.fail()
 const turn=get().gacha.totalDraws
 expect(get().drawTreasurePool(1,'stones')).toEqual([])
 expect(get().gacha.totalDraws).toBe(turn)
 expect(d.raw()).toBe(initial);expect(get().spiritStones).toBe(balance)
})

it('rejects a failed market exchange and publishes one result only after a successful retry',()=>{
 const d=mount()
 const full={...get().gacha,heavenShards:12}
 store.setState({gacha:full})
 const initial=d.raw()
 d.fail()
 expect(get().exchangeHeavenShards('technique','tech_taixu_heart')).toBeNull()
 expect(get().gacha.heavenShards).toBe(12)
 expect(d.raw()).toBe(initial)
 const next=mount(initial)
 store.setState({gacha:full})
 expect(get().exchangeHeavenShards('technique','tech_taixu_heart')).toBeTruthy()
 expect(parseSave(next.raw(),stamp)?.gacha.heavenShards).toBe(0)
 expect(get().exchangeHeavenShards('technique','tech_taixu_heart')).toBeNull()
})
