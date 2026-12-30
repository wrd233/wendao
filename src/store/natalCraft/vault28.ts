/** Optional small handoff for the market host: unlike its legacy set-then-save button,
 * this publishes no purse, pity counter or choice until the real writer acknowledges. */
import type { GameState } from '../../types/game'
import type { TreasureCurrency, TreasureKind } from '../../types/market'
import { drawTreasurePool, exchangeHeavenShards } from '../../engine/gachaEngine'
import { validLifetime23 } from '../../engine/natalCraft/lifetime/validate'
import { hasIssuedTower23 } from '../towerActions'
import { isBattleActive } from '../../engine/combat/battleActivity'
import type { OriginalSession23 } from './index'

type Host = {getState():OriginalSession23}
export const canPublishParcel28=(s:GameState,p:Partial<GameState>)=>validLifetime23({...s,...p})
export function createVaultPayments28(host:Host){
 function write<T>(run:(s:GameState)=>{patch:Partial<GameState>,result:T}|null){
  const s=host.getState();let result:T|undefined,reason='write-not-committed'
  if(s.saveStatus!=='ready')return {ok:false as const,reason:'save-not-ready'}
  if(isBattleActive()||hasIssuedTower23(s))return {ok:false as const,reason:'busy'}
  const ok=s.chronicleAction(live=>{
   if(live!==s||host.getState()!==s||isBattleActive()||hasIssuedTower23(s)){reason='state-changed';return null}
   const d=run(live)
   if(!d||!canPublishParcel28(live,d.patch)){reason='parcel-not-admitted';return null}
   result=d.result;return d.patch
  })
  return ok?{ok:true as const,result:result!}:{ok:false as const,reason}
 }
 return {
  draw:(count:1|10,currency:TreasureCurrency)=>write(s=>{const d=drawTreasurePool(s,count,currency);return d&&{patch:d.nextState,result:d.items}}),
  exchange:(kind:TreasureKind,id:string)=>write(s=>{const d=exchangeHeavenShards(s,kind,id);return d&&{patch:d.nextState,result:d.result}}),
 }
}
