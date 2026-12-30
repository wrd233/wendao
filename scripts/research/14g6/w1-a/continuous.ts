import {strict as a} from 'node:assert';
import {DISCLOSURE_REGISTRY} from '../../../../src/data/fiveDomainsContract';
import {evaluateDisclosureNode} from '../../../../src/engine/disclosureEngine';
import {grandCultivationGoal} from '../../../../src/engine/tribulationEngine';
import {grandIdleStonesPerMin} from '../../../../src/data/grandTower';
import {readLifetime} from '../../../../src/engine/natalCraft/lifetime/core';
import type {GameState} from '../../../../src/types/game';
type Driver = {time:number;play:(end:number)=>void;events:{at:number,wave:number,name:string}[]};
type Store = {getState:()=>GameState;subscribe:(f:(s:GameState)=>void)=>()=>void};
const mock=globalThis as typeof globalThis & {__w1aClock:(v:number)=>void;__w1aSeed:()=>void};
export function audit({newRun,store}:{newRun:(expert:boolean)=>Driver,store:Store}){
  mock.__w1aSeed();mock.__w1aClock(0);
  const run=newRun(false), first=new Map<string,{id:string,wallSec:number,floor:number}>();
  const watch=(s:GameState)=>{mock.__w1aClock(run.time);for(const n of DISCLOSURE_REGISTRY){
    if(!first.has(n.id)&&evaluateDisclosureNode(s,n.id).unlocked)first.set(n.id,{id:n.id,wallSec:+run.time.toFixed(2),floor:s.bestTowerWave});
  }};
  watch(store.getState());const stop=store.subscribe(watch);
  const windows=[];let oldSec=-1,oldEv=0;
  for(const m of [5,15,30,60,120,150,180]){
    run.play(m*60); const s=store.getState(),book=readLifetime(s),w=book.items.find(o=>o.id===book.slots.weapon);
    const rows=run.events.slice(oldEv), newNodes=[...first.values()].filter(e=>e.wallSec>oldSec);
    windows.push({minute:m,floor:s.bestTowerWave,realm:s.realmIndex,seen:first.size,newNodes,
      events:rows.reduce<Record<string,number>>((acc,e)=>{acc[e.name]=(acc[e.name]??0)+1;return acc;},{}),
      weaponLevel:w?.enhance??0,stageStoneRatePerMinute:grandIdleStonesPerMin(s.bestTowerWave),
      missing:grandCultivationGoal(s).gates.filter(g=>g.current<g.required).map(g=>g.label)});
    oldSec=m*60;oldEv=run.events.length;
    process.stderr.write('不下线对照 '+m+'m 层='+s.bestTowerWave+' 节点='+first.size+'\n');
  }
  stop();
  const at120=windows.find(w=>w.minute===120)!;
  a.equal(at120.floor,164);a.equal(at120.seen,23);
  console.log(JSON.stringify({strategy:'休闲剑形，前 120m 与自然线完全相同，随后不下线再玩 60m。原 Run.play 不变，150m 新采样本身是一个决策停点。',windows},null,2));
}
