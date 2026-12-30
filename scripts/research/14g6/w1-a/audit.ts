import {structural} from './floors';
import { ok, strictEqual as eq } from 'node:assert';
import { DISCLOSURE_REGISTRY as reg, type DisclosureNodeId } from '../../../../src/data/fiveDomainsContract';
import { evaluateDisclosureNode as node } from '../../../../src/engine/disclosureEngine';
import { STRONG_TUTORIALS as tutorials, scriptFor } from '../../../../src/data/strongTutorials';
import { readFutureHorizonStations } from '../../../../src/engine/futureHorizonEngine';
import { readHorizonMilestones } from '../../../../src/engine/horizonMilestones';
import { currentStep } from '../../../../src/engine/questEngine';
import type { GameState } from '../../../../src/types/game';

type Driver = {time:number; play:(absoluteSeconds:number)=>void; tick:(delta:number,offline?:boolean)=>void};
type Store = {getState:()=>GameState; subscribe:(fn:(state:GameState)=>void)=>()=>void};
type Event = {id:DisclosureNodeId, wallSec:number,activeSec:number,floor:number,realm:number,reason:string,teachingTier:string};
const round=(v:number)=>Math.round(v*100)/100;
const sysFor=(e:Event)=>reg.find(i=>i.id===e.id)!.system;
const mock=globalThis as typeof globalThis & {__w1aClock:(s:number)=>void;__w1aSeed:()=>void};
function profile(expert:boolean, newRun:(expert:boolean)=>Driver, store:Store){
  mock.__w1aSeed(); mock.__w1aClock(0);
  const run=newRun(expert); let idleSec=0;
  const first:Event[]=[]; const seen=new Set<DisclosureNodeId>();
  const snapshots:unknown[]=[]; const visits:{wall:[number,number],active:[number,number]}[]=[];
  const firstStage:{floor:number,wallSec:number,activeSec:number,realm:number}[]=[];
  const readyAt=new Map<string,{unlockedAt:number;eligibleAt:number|null;mastered:boolean}>();
  const allT1=new Map<string,ReturnType<typeof scriptFor>>(tutorials.map(t=>[t.id,scriptFor(t.id)] as const));
  let checkedWave=-1; const observe=(s:GameState)=>{
    mock.__w1aClock(run.time);
    if(s.bestTowerWave>checkedWave) {
      firstStage.push({floor:s.bestTowerWave,wallSec:round(run.time),activeSec:round(run.time-idleSec),realm:s.realmIndex}); checkedWave=s.bestTowerWave;
    }
    for(const d of reg){
      if(!seen.has(d.id)){
        const actual=node(s,d.id);
        if(!actual.unlocked) continue;
        first.push({id:d.id,wallSec:round(run.time),activeSec:round(run.time-idleSec),floor:s.bestTowerWave,realm:s.realmIndex,reason:actual.reason,teachingTier:d.teachingTier}); seen.add(d.id);
        if(allT1.has(d.id)) readyAt.set(d.id,{unlockedAt:round(run.time),eligibleAt:null,mastered:false});
      }
    }
    for(const [id, timings] of readyAt) {
      if(timings.eligibleAt!==null) continue;
      const t=allT1.get(id)!; const mastered=t.mastered(s);
      if(!t.ready || t.ready(s) || mastered) {timings.eligibleAt=round(run.time);timings.mastered=mastered;}
    }
  };
  observe(store.getState()); const unsub=store.subscribe(observe);
  let periodStart=0,activeStart=0;
  const snapshot=(label:string)=>{
    const s=store.getState();
    process.stderr.write((expert?'巧搭':'休闲')+' '+label+' 最高 '+s.bestTowerWave+'／首次 '+seen.size+'\n');
    snapshots.push({label,wallSec:round(run.time),activeSec:round(run.time-idleSec),floor:s.bestTowerWave,realm:s.realmIndex,
      seen:seen.size,quest:currentStep(s)?.id??null,stations:readFutureHorizonStations(s).map(st=>st.id),
      followingMilestones:readHorizonMilestones(s,3).map(st=>({stage:st.stage,title:st.title}))});
  };
  const sleep=(delta:number)=>{
    visits.push({wall:[round(periodStart),round(run.time)],active:[round(activeStart),round(run.time-idleSec)]});
    idleSec+=delta; mock.__w1aClock(run.time+delta); run.tick(delta,true);periodStart=run.time;activeStart=run.time-idleSec;
  };
  for(const m of [5,15,30,60,120]) {run.play(m*60);snapshot(m+'m');}
  sleep(8*3600);snapshot('首夜8h未花');run.play(run.time+900);snapshot('醒后15m');
  for(let day=1; day<=7;day++){sleep(day*86400-run.time-1200);run.play(day*86400);snapshot('D'+day);}
  visits.push({wall:[round(periodStart),round(run.time)],active:[round(activeStart),round(run.time-idleSec)]});unsub();
  const end=round(run.time), endActive=round(run.time-idleSec); const eps=1e-6;
  const hours=Array.from({length:Math.ceil(end/3600)},(_,h)=>{
    const rows=first.filter(e=>e.wallSec>=3600*h&&(e.wallSec<(h+1)*3600||(h===167&&e.wallSec===(h+1)*3600)));
    const systems=[...new Set(rows.map(sysFor))];
    return {hour:h,count:rows.length,systems,ids:rows.map(e=>e.id),T1:rows.filter(e=>e.teachingTier==='T1').length};
  });
  const days=Array.from({length:7},(_,i)=>{const dayHours=hours.slice(i*24,(i+1)*24);
    return {day:i+1,newNodes:dayHours.reduce((a,b)=>a+b.count,0),hoursWithAny:dayHours.filter(h=>h.count).length,
      hoursWithFourNodes:dayHours.filter(h=>h.count>=4).length,hoursWithFourSystems:dayHours.filter(h=>h.systems.length>=4).length};});
  const gaps=(key:'wallSec'|'activeSec')=>{const events=[...new Set([0,...first.map(e=>e[key]),key==='wallSec'?end:endActive])].sort((a,b)=>a-b);
    return events.slice(1).map((to,i)=>({from:events[i],to,gapSec:round(to-events[i])})).sort((a,b)=>b.gapSec-a.gapSec).slice(0,5);};
  eq(first.length,seen.size);eq(firstStage[0].floor,0);eq(end,7*86400);eq(endActive,16500);
  eq(days.reduce((a,b)=>a+b.newNodes,0),first.length);ok(first.every(e=>e.activeSec<=e.wallSec+eps));
  return {strategy:expert?'巧搭':'休闲',firstUnlocks:first,firstStage,days,activeVisits:visits,snapshots,hourlyNonzero:hours.filter(h=>h.count),
    largestWallGaps:gaps('wallSec'),largestActiveGaps:gaps('activeSec'),firstAfter120m:first.find(e=>e.wallSec>7200)??null,
    T1readyFromEligible:[...readyAt].map(([id,v])=>({id,...v})),notSeenByD7:reg.filter(d=>!seen.has(d.id)).map(d=>d.id)};
}
export function audit({newRun,store}:{newRun:(expert:boolean)=>Driver,store:Store}){
  const profiles=[profile(false,newRun,store),profile(true,newRun,store)];process.stdout.write(JSON.stringify({schema:'14g6-disclosure/1',base:'14891402409462bacffde61cc5507634e59dd128', clock:'first 120m live, 8h away, 15m live, then 20m ending each wall day through D7; active seconds exclude all away intervals; no UI rendered',...structural(),profiles},null,2)+'\n');
}
