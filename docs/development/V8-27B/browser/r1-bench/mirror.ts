/* Wiring witness only: this file is never imported by game startup or the formal HUD. */
import {useWorldStore} from '../../../../src/store/worldStore'
import {SAVE_KEY} from '../../../../src/engine/saveEngine'
import {readTreasureChoices27,tryTreasureChoice27} from '../../../../src/engine/treasures27/choice'
import {aspect27} from '../../../../src/engine/treasures27/aspect'
import {previewOriginalAction23,commitOriginalAction23,readOriginalDebit24} from '../../../../src/store/natalCraft'
import {createArena,stepArena,queueInput,inkResult} from '../../../../src/engine/towerInk'
const get=useWorldStore.getState, key=SAVE_KEY, old='old:relic_wooden_sword',ids=(window as any).__inputs.ids;
const out=document.querySelector('output')!, status=document.querySelector('pre')!;
const state=()=>{const g=get(),b=g.relicLifetime;return {ready:g.saveStatus,stones:g.spiritStones,ess:g.relicEssence,bouts:g.towerInk.bouts,slots:b?.slots,contract:b?.contract,
  mirrors:b?.items.filter(o=>o.species==='relic_water_mirror').map(o=>({id:o.id,source:o.source,aspect:aspect27(o),used:o.used}))}};
const fmt=(result:any)=>{out.value=JSON.stringify(result);const s=state();status.textContent=JSON.stringify({kind:result.kind,price:result.price,before:result.before,after:result.after,trial: result.runs?.map((r:any)=>[r.arm,r.outcome,r.result?.won,r.result?.ticks]),winner:result.winner,state:s},null,2).slice(0,3600);};
function button(id:string,fn:()=>unknown){document.getElementById(id)!.onclick=()=>{try{fmt(fn());}catch(error){fmt({error:String(error)})}status.dataset.done=id;};}
const source=(arm:string)=>arm==='forged'?ids.forged:arm==='plain'?ids.plain:ids.natural;
const act=(arm:string)=>arm==='borrow'?'borrow':arm==='keep'?'keep':'equip';
const pick=(arm:string)=>({sourceId:source(arm),keeperId:old});
const witness=(window as any).__inputs.witness;
const winner=(window as any).__inputs.winner;
function txn(action:any){const q=previewOriginalAction23(action);if(!q.ok)throw Error('quote '+q.reason);const r=commitOriginalAction23(q.ticket,{deliberate:true});if(!r.ok)throw Error('commit '+r.reason);return {response:r,debit:readOriginalDebit24(q.ticket)};}
function decide(arm:string){const o=readTreasureChoices27(get(),pick(arm))[act(arm)];if(!o.ok)throw Error(o.reason);return o;}
button('inspect',()=>{const s=localStorage.getItem(key);const options=(['keep','plain','natural','forged','borrow'] as const).map(arm=>({arm,choice:readTreasureChoices27(get(),pick(arm))[act(arm)]}));return {kind:'读物权',state:state(),options,unchanged:s===localStorage.getItem(key)};});
button('wrong',()=>{const s=localStorage.getItem(key);const opt=readTreasureChoices27(get(),{sourceId:'unowned-never27',keeperId:old});return {kind:'拒绝别物',opt,unchanged:s===localStorage.getItem(key)};});
button('practice',()=>{const s=localStorage.getItem(key);const runs=['keep','plain','natural','forged','borrow'].map(arm=>{const r=tryTreasureChoice27(get(),pick(arm),act(arm),witness);if(!r.ok)throw Error(r.reason);
 const z=r.trial.after;return {arm,claim:r.outcomeClaim,outcome:r.authority,tapeAll:r.trial.matchesSubmittedTape,source:r.sourceId,keeper:r.keeperId,actualDebit:r.actualDebit,result:z.result,hits:z.hits,events:z.relicEvents};});
 return {kind:'五路同敌试演',winner,runs,unchanged:s===localStorage.getItem(key)};});
button('choose',()=>{const before=state(),o=decide(winner);const tx=o.action?txn(o.action):null;return {kind:'正式使用',winner,price:o.price,tx,before,after:state()};});
button('battle',()=>{const before=state(),g=get(),p=g.beginInk(witness.plan,witness.floor,'chosen');if(!p||!get().launchInk(p))throw Error('formal tower refused');
 const arena=createArena(p);let cursor=0;while(arena.status==='running'){while(witness.tape[cursor]?.tick===arena.tick+1)queueInput(arena,witness.tape[cursor++].input);stepArena(arena);}
 const result=inkResult(arena),accepted=get().settleInk(p,result);if(!accepted)throw Error('unaccepted bout');
 return {kind:'正式动作实战与结算',winner,cursor,result,hits:arena.log,before,after:state()};});
button('pay',()=>{const before=state(),o=decide('borrow');if(!o.action)throw Error('already learned');const tx=txn(o.action);return {kind:'第一次付费',price:o.price,tx,before,after:state()};});
button('refit',()=>{const before=state(),u=txn({type:'study',action:{kind:'unfit',objectId:old}}),o=decide('borrow');const tx=o.action?txn(o.action):null;return {kind:'卸下、免费装回',price:o.price,u,tx,before,after:state()};});
