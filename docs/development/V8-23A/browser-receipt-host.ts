// Audit-only consumer: minimal controls, exactly the public actions a future 22C panel uses.
// Never included by the product. No direct setState, no fake victory, no supplied random/strategy.
import {claimArenaChoice,readArenaChoice,readArenaEntry,startArenaEncounter} from '../../../src/store/firstJourney/arena';
import {useWorldStore} from '../../../src/store/worldStore';

const get=useWorldStore.getState;
let current:ReturnType<typeof startArenaEncounter>=null;
let displayedChoice:ReturnType<typeof readArenaChoice>=null;
let redemption:ReturnType<typeof claimArenaChoice>|null=null;
const status=document.querySelector('output')!;
const output=document.querySelector('pre')!;
const facts=document.querySelector<HTMLOListElement>('#facts')!;
const canvas=document.querySelector('canvas')!;
const input=document.querySelector('textarea')!;
function read(){
  const result=current?.read()??null,s=get();
  if(!displayedChoice)displayedChoice=readArenaChoice();
  output.textContent=JSON.stringify({preview:readArenaEntry('lu_qingsong'),result,redemption,
    actual:{stones:s.spiritStones,essence:s.relicEssence,tokens:s.immortalSeekTokens,cores:s.ownedStarCores,
      head:s.pendingCuratedPick,queue:s.queuedCuratedPicks,won:s.lifeDefeatedMasters,saved:s.saveStatus}},null,2);
  status.value=result?.state??'ready';
  const labels:Record<string,string>={spiritStones:'灵石',immortalSeekTokens:'寻仙令',relicEssence:'器魄'};
  const values=result?.state==='credited'
    ? [...result.receipt.ledger.amounts.map(x=>(labels[x.id]??x.id)+' '+(x.delta>=0?'+':'')+x.delta),
      '本场新增匣：'+result.receipt.newBoxes,'原匣仍待领取：'+(result.receipt.entry.oldHead?'有':'无')]
    : ['待领取原匣：'+(s.pendingCuratedPick?'有':'无'),'当前灵石：'+s.spiritStones,'当前器魄：'+s.relicEssence];
  facts.replaceChildren(...values.map(x=>{const line=document.createElement('li');line.textContent=x;return line;}));
}
function on(name:string,fn:()=>void){document.querySelector<HTMLButtonElement>('#'+name)!.onclick=()=>{fn();read();};}
on('load',()=>{if(!get().importSaveBase64(input.value))throw Error('fixture rejected');displayedChoice=null;redemption=null;input.value='';});
on('challenge',()=>{current?.close();current=startArenaEncounter('lu_qingsong',{receipts:true,onEnd:()=>queueMicrotask(read)});if(!current)throw Error('encounter unavailable');current.duel.start(canvas);});
on('assist',()=>{if(!current)throw Error('start first');current.duel.setAssist(true);});
on('close',()=>current?.close());
on('redeem',()=>{if(!displayedChoice)throw Error('no old entitlement to claim');redemption=claimArenaChoice(displayedChoice,displayedChoice.optionIds[0]);});
read();
