// Loaded ONLY when the player explicitly tracks a field opportunity. STORE performs the
// replay and owns the write. Neither a quote, a row id, an arbitrary victory flag nor a sim can mint.
import {HERB_MAP} from '../../data/herbs';
import type {Stock} from '../../data/natalCraft/lifetimeGrowth/templates';
import type {GameState} from '../../types/game';
import {quoteTrail28,type TrailKind28} from '../../engine/hunt27/field28';
import type {InkSetup,InkResult} from '../../engine/towerFusion';
import type {ArenaState} from '../../engine/towerInk/types';
import {body23,readLifetime} from '../../engine/natalCraft/lifetime/core';
import type {TowerActions} from '../towerActions';

type Stage=GameState&{saveEpoch:number;beginInk:TowerActions['beginInk']};
type Opened={kind:TrailKind28;species:Stock;floor:number;branch:string;epoch:number;life:number;era:number;bout:number;
  closing:number;at:number;worldAt:number;worldEnd:number;stock:number;cost:number;key:Stage['beginInk']};
const next=new WeakMap<Stage['beginInk'],Opened>();
export function bookTrail28(s:Stage,species:Stock,kind:TrailKind28){
  const q=quoteTrail28(s,species,kind);if(!q.ready)return false;
  const at=Date.now(),worldAt=s.lives?.elapsed??0,remaining=300-q.progress;
  next.set(s.beginInk,{kind,species,floor:q.floor,branch:q.branch,epoch:s.saveEpoch,life:s.reincarnationCount,era:s.ascensionCount,
    bout:s.towerInk.bouts,at,closing:at+remaining*1000,worldAt,worldEnd:worldAt+remaining,stock:q.owned,cost:q.seconds,key:s.beginInk});
  return true;
}
export function cancelTrail28(s:Stage){next.delete(s.beginInk);}
function belongs(q:Opened,s:Stage){
  return q.key===s.beginInk&&s.saveEpoch===q.epoch&&s.reincarnationCount===q.life&&s.ascensionCount===q.era&&
    (!q.cost||Date.now()>=q.at&&Date.now()<q.closing&&(s.lives?.elapsed??0)>=q.worldAt&&(s.lives?.elapsed??0)<q.worldEnd);
}
export function issueTrail28(s:Stage,floor:number){
  const q=next.get(s.beginInk);if(!q)return;
  next.delete(s.beginInk);
  if(!belongs(q,s)||q.floor!==floor||s.towerInk.bouts!==q.bout)return;
  const fresh=quoteTrail28(s,q.species,q.kind);
  if(fresh.ready&&fresh.branch===q.branch&&(!q.cost||q.stock===fresh.owned))return q;
}
export function witnessedTechnique28(arena:ArenaState) {
  const inputs=arena.inputs;
  // Mode toggling or waving a stick while an autoplay counter happened is not manual defence.
  // Correlate encounters with the active controller at the actual response. The evaded hit
  // itself must exist; finishing at full HP after regeneration is *not* a no-damage witness.
  let manual=!arena.setup.auto, handled=false, guard=-Infinity, dash=-Infinity, i=0;
  let guardRequest=-Infinity,dashRequest=-Infinity;
  for(const h of arena.log){
    while(i<inputs.length&&inputs[i].tick<=h.tick){
      const entry=inputs[i++],u=entry.input;
      if(u.type==='mode'){
        manual=u.mode==='manual';guard=-Infinity;dash=-Infinity;guardRequest=-Infinity;dashRequest=-Infinity;
      }else if(u.type==='guard')guardRequest=entry.tick;
      else if(u.type==='dash')dashRequest=entry.tick;
      else if(u.type==='point'||u.type==='move'&&(u.x!==0||u.y!==0))manual=true;
    }
    // Accept the actual native cast, not an ignored input during cooldown. An unrelated
    // '避' is also logged when a monster simply misses a stationary hero. It pays no skill premium.
    if(h.kind==='护弧'&&h.tick===guardRequest){manual=true;guard=h.tick;}
    if(h.kind==='闪'&&h.tick===dashRequest){manual=true;dash=h.tick;}
    if(manual&&(h.kind==='化解'&&h.tick-guard<29||['极闪','闪避'].includes(h.kind)&&h.tick-dash<17))handled=true;
  }
  return !handled?0:arena.log.some(h=>h.kind==='来'&&h.actual>0)?1:2;
}
// The input/result in this internal composition belong to the single already-verified Store ticket.
// No new item receives a synthetic batch: standard first/recovery pays the original and determines
// its aspect. A separate herb parcel feeds B's actual paid forge, which remains voluntary.
export function fieldParcel28(q:Opened|undefined,start:GameState,s:Stage,after:GameState,setup:InkSetup,r:InkResult,skill:0|1|2){
  if(!q||!r.won||!belongs(q,s)||q.bout+1!==s.towerInk.bouts||q.floor!==setup.floor)return;
  const quoted=quoteTrail28(s,q.species,q.kind);
  if(!quoted.ready||quoted.branch!==q.branch||q.cost&&quoted.owned!==q.stock)return;
  if(q.kind==='king-trail'&&!setup.enemy.boss)return;
  if(q.kind==='countermarch'&&(start.towerInk.requested!==q.floor||after.bestTowerWave!==q.floor))return;
  if(q.kind==='reunion'){
    const prior=readLifetime(s).items;
    const received=readLifetime(after).items.some(o=>o.species===q.species&&body23(o)&&!prior.some(a=>a.id===o.id&&body23(a)));
    if(!received)return;
  }
  const key=quoted.material,previous=after.herbs[key]??0;
  const n=q.cost?Math.min(2-previous,1+skill):1+skill;
  if(n<1||!Number.isSafeInteger(previous+n))return;
  return {herbs:{...after.herbs,[key]:previous+n},
    discoveredCodex:[...new Set([...after.discoveredCodex,HERB_MAP[key].codexId])],
    ...(q.cost&&{towerInk:{...after.towerInk,suppressionSeconds:after.towerInk.suppressionSeconds-q.cost}})} satisfies Partial<GameState>;
}
