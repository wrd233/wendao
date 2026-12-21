import { useEffect, useState } from 'react';
import { useWorldStore } from '../../store/worldStore';
import { useGameStore } from '../../store/useGameStore';
import { createHuntJourney27 } from '../../store/hunt27/journey';
import { readHuntCapacity27 } from '../../engine/battleRewards/recovery27';
import { readOriginalProtection27 } from '../../engine/treasures27/choice';
import { readMaterialRoutes25 } from '../../engine/battleRewards/sources25';
import { useSceneUi } from '../layout/SceneUi';
import { stocks } from '../../data/natalCraft/lifetimeGrowth/templates';
import { RELIC_MAP } from '../../data/relicsAndTechniques';
import { explain, nameOf, mark, type Piece } from './reading';
import type { OriginalAction23 } from '../../store/natalCraft';

function useTower() {
  const { memory, followGuide } = useSceneUi();
  return (floor:number)=>{
    memory.current.set('tower-foe',floor);
    followGuide({system:'combat',anchor:'tower-enter',hint:'第 '+floor+' 层',stepHint:'看清对手与用丹，再决定是否入塔。'});
  };
}

export function Materials({id}:{id:string}) {
  const state=useWorldStore();
  const route=readMaterialRoutes25(state,id);
  const go=useTower();
  const fresh=route?.frontier.find(r=>r.open&&r.ifWonNow.max>0);
  const patrol=route?.patrol[0];
  return <>
    {fresh && <button onClick={()=>go(fresh.floor)}>去第 {fresh.floor} 层 · 首通可得 {fresh.ifWonNow.min}～{fresh.ifWonNow.max} 株</button>}
    {patrol && <p>也可镇守第 {patrol.floor} 层，每 {patrol.seconds} 秒得 {patrol.count} 株。</p>}
    {route?.sweep && <p>再扫荡 {route.sweep.nextOpportunity} 次有机会寻到。</p>}
    {!fresh && !patrol && !route?.sweep && <p>眼下没有可用的塔内来源。</p>}
  </>;
}

export function Custody({piece,quote}:{piece:Piece;quote:(s:string,a:OriginalAction23)=>void}) {
  const state=useWorldStore();
  const info=readOriginalProtection27(state,piece.id);
  if(!info.ok)return null;
  const reclaim=info.reclaim;
  const id=nameOf(piece)+' · '+mark(piece);
  return <details data-custody={piece.id}>
    <summary>{info.locked?'已锁定':'未锁定'} · 化去原件</summary>
    <p>{id}。解锁只撤去保护，器物仍在。</p>
    {reclaim.allowed?<button onClick={()=>quote('化去原件',reclaim.action)}>看化去所得</button>:
      <p>{info.locked?'解锁后才能再查能否化去。':explain(reclaim.reason)}</p>}
  </details>;
}

export default function Routes({piece}:{piece:Piece}) {
  const [target,select]=useState(piece.species);
  const [hunt,set]=useState<ReturnType<typeof createHuntJourney27>>();
  const state=useWorldStore();
  const go=useTower();
  useEffect(()=>{
    const controller=new AbortController();
    const visit=createHuntJourney27(useWorldStore.getState,{signal:controller.signal,subscribe:useGameStore.subscribe});
    visit.track(target);
    set(visit);
    return ()=>controller.abort();
  },[target]);
  const answer=hunt?.read();
  const next=answer?.primary;
  const floor=next && 'kind' in next && next.kind==='challenge' && next.species===target ? next.floor:null;
  const capacity=readHuntCapacity27(state,floor??state.bestTowerWave+1);
  return <div data-hunt={target}>
    <label>想寻 <select value={target} onChange={e=>select(e.target.value)}>
      {[...new Set([piece.species,...Object.keys(stocks)])].map(k=><option key={k} value={k}>{k==='relic_wooden_sword'?'青竹剑':RELIC_MAP[k]?.name}</option>)}
    </select></label>
    <p>尚有 {capacity.free} 个空位。{capacity.canAccept?'':'这一战的收获放不下，先查器传中的保护。'}</p>
    {floor && capacity.canAccept ? <button onClick={()=>go(floor)}>去第 {floor} 层备战</button> :
      <p>{!capacity.free?'先在器传中找一件可化去的素坯。':answer?.reason==='held'?'已经持有，可到温养中另铸。':answer?.reason==='original-capacity'?'行囊已满，暂不引路。':'眼下没有确定可取的塔内原件。'}</p>}
    {!!hunt?.details()?.supply.length && <details><summary>其他出处</summary>{hunt?.details()?.supply.map((r,i)=><p key={i}>
      另一路 · {({'old-choice':'旧匣','arena-fixed':'论道首胜',synthesis:'合成','clone-fragments':'分身残片','shard-exchange':'碎片兑换','bazaar-stock':'鬼市','clone-auction':'拍卖','arena-linked':'论道','market-draw':'寻宝'} as Record<string,string>)[r.channel]??'器谱'}
      {r.state==='opportunity'?' · 有机会遇见，未必得手':''}
    </p>)}</details>}
  </div>;
}
