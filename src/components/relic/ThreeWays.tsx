import { useState } from 'react';
import { readTreasureChoices27, tryTreasureChoice27, type TreasureArm27 } from '../../engine/treasures27/choice';
import { useWorldStore } from '../../store/worldStore';
import { ARENA_HZ } from '../../engine/towerInk';
import { explain, nameOf, scenario, type Piece } from './reading';
import type { OriginalAction23 } from '../../store/natalCraft';

const labels = {keep:'照旧', equip:'换装', borrow:'旧器借招'};
const arms:TreasureArm27[]=['keep','equip','borrow'];
function compare(sourceId:string,keeperId:string,floor:number) {
  const s=useWorldStore.getState(), pick={sourceId,keeperId}, input=scenario(floor);
  const choices=readTreasureChoices27(s,pick);
  return arms.map(arm=>{
    const choice=choices[arm];
    const trial=tryTreasureChoice27(s,pick,arm,input);
    const price=choice.ok ? choice.price : 'price' in choice && choice.price && typeof choice.price==='object' && 'stones' in choice.price && 'essence' in choice.price ? choice.price : null;
    const fee=price ? price.stones||price.essence ? price.stones+' 灵石、'+price.essence+' 器魄':'免费':'';
    const result=trial.ok ? trial.trial.after.result:null;
    const summary=result ? (result.won?'胜':'败')+' · '+(result.ticks/ARENA_HZ).toFixed(2)+' 秒 · 余血 '+Math.round(result.hp) :
      !choice.ok ? choice.reason==='no-distinct-representative-hand'?'这件没有不同的招式可借。':explain(choice.reason) : '此法暂不可试';
    return {arm,fee,summary,action:choice.ok && trial.ok && trial.confirmable ? choice.action:null,
      short:!choice.ok && choice.reason==='materials', keeper:choice.ok && choice.keeperWorn};
  });
}
export default function ThreeWays({source,keeper,floor,quote}:{
  source:Piece;keeper:Piece;floor:number;quote?:(label:string,a:OriginalAction23)=>void
}) {
  const [rows,show]=useState<ReturnType<typeof compare>>();
  return <details className="three-ways" onToggle={e=>show(e.currentTarget.open?compare(source.id,keeper.id,floor):undefined)}>
    <summary>同敌再试 · 让{nameOf(keeper)}借招</summary>
    <p>第 {floor} 层，同一套打法。仅作推演，未付费、未换装。</p>
    {rows?.map(({arm,fee,summary,action,short,keeper:stays})=><div key={arm} data-arm={arm}>
      <b>{labels[arm]}</b>　{summary}
      <small>{fee}{short?' · 材料不足，先看效果':''}
        {arm==='equip' && stays?' · 原器仍在身上':''}</small>
      {arm==='borrow' && action && quote && <button data-borrow onClick={()=>quote('借招 · '+nameOf(keeper)+' 学 '+nameOf(source)+' · '+fee,action)}>看借招花费</button>}
    </div>)}
    {keeper.study26?.fitted && quote && <button data-unfit onClick={()=>quote('让'+nameOf(keeper)+'换回原招，已付花费不退',{type:'study',action:{kind:'unfit',objectId:keeper.id}})}>换回原招</button>}
    <p>借招不消耗原件。换回原招时，学过的招式仍在，花费不退。</p>
  </details>;
}
