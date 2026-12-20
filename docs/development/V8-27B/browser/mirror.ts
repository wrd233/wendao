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
const briefName:Record<string,string>={keep:'继续使用青竹',plain:'直接佩戴白坯',natural:'直接佩戴近镜',forged:'直接佩戴远镜',borrow:'青竹借用镜招'};
const formatNum=(n:number)=>Number.isInteger(n)?String(n):n.toFixed(2);
const fmt=(r:any)=>{out.value=JSON.stringify(r);const s=state(),ls:string[]=[];if(r.error){status.textContent='动作未完成：'+r.error;return;}
 const w=(window as any).__inputs.witness,identity=(id:string)=>id===old?'旧青竹':id===ids.natural?'近镜 '+id:id===ids.forged?'远镜 '+id:id||'未佩戴';
 const after=r.after, before=r.before;
 if(r.runs){ls.push('第 '+w.floor+' 层｜同敌试演：未落账，亦不领奖');for(const x of r.runs)ls.push((x.result.won?'胜  ':'负  ')+briefName[x.arm]+' · '+x.result.ticks+' 刻');ls.push('账本未动：'+(r.unchanged?'是':'否'));}
 else if(r.result){ls.push('第 '+w.floor+' 层｜正式实战：'+(r.result.won?'胜':'负'),briefName[r.winner]+' · '+r.result.ticks+' 刻 · '+r.hits.length+' 条命中记录','自身余命 '+formatNum(r.result.hp)+'，敌方余命 '+formatNum(r.result.enemyHp),'已结算场次 '+before.bouts+' → '+after.bouts,'实战灵石 '+before.stones+' → '+after.stones+'；器魄 '+after.ess,'剑位：'+identity(after.slots.weapon)+'；甲位：'+identity(after.slots.armor));
 const diff=(after.mirrors||[]).filter((x:any)=>x.used!==(before.mirrors.find((b:any)=>b.id===x.id)?.used??x.used));ls.push(diff.length?'实戴镜增加经历：'+diff.map((x:any)=>identity(x.id)).join('、'):'出借的镜子没有获得参战经历。');}
 else if(r.opt)ls.push('查无这件原物，保留、试穿、借招均拒绝。','存档保持原样：'+(r.unchanged?'是':'否'));
 else if(r.options){ls.push('物权已核对；无持有权的器物不能试穿。',...s.mirrors!.filter(x=>[ids.natural,ids.plain,ids.forged].includes(x.id)).map(x=>(x.aspect===1?'近镜':x.aspect===2?'远镜':'白坯')+' '+x.id+' · '+(x.source.startsWith('tower:')?'塔内实得':x.source.startsWith('smith:directed')?'百炼所得':'普通锻造')+' · 参战 '+x.used+' 次'),'剑位：'+identity(s.slots?.weapon)+'；甲位：'+identity(s.slots?.armor),'只读，无消耗。');}
 else if(after&&before){ls.push(r.kind, (r.winner?briefName[r.winner]+'；':'')+'本次实扣 '+(before.stones-after.stones)+' 灵石／'+(before.ess-after.ess)+' 器魄','灵石 '+before.stones+' → '+after.stones+'，器魄 '+before.ess+' → '+after.ess,'剑位：'+identity(after.slots.weapon)+'；甲位：'+identity(after.slots.armor),'战斗计数 '+before.bouts+' → '+after.bouts);}
 else ls.push(r.kind);status.textContent=ls.join('\n');};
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
