// Isolated evidence consumer, not a shipped page. Uses public Store + actual signed trial, never writes simulation results into the ledger.
import {useWorldStore} from '../../../../src/store/worldStore'
import {previewOriginalAction23,commitOriginalAction23,beginOriginalTrial23,cancelOriginalAction23,cancelOriginalTrial23} from '../../../../src/store/natalCraft'
import {readOriginalAppearance25} from '../../../../src/engine/equipmentJourney/lifetime/appearance25'
import {readOriginalBout25, readOriginalMove25} from '../../../../src/engine/equipmentJourney/lifetime/fightFeed25'
import {SAVE_KEY} from '../../../../src/engine/saveEngine'
const id=new URL(location.href).searchParams.get('id')!
const read=()=>useWorldStore.getState(),appearance=()=>readOriginalAppearance25(read(),id)
const out=document.querySelector('output')!,result=document.querySelector('pre')!
let observed:ReturnType<typeof readOriginalBout25>|null=null
function present(label:string,value:unknown,raw:unknown=value){out.value=JSON.stringify(raw);result.textContent=label+'\n'+JSON.stringify(value,null,2)}
document.querySelector('#facts')!.addEventListener('click',()=>{const f=appearance()!;present('实际原物',{id:f.id,species:f.species,source:f.journey.source,rights:f.journey.rights,occupied:f.active?.occupied},f)})
document.querySelector('#trial')!.addEventListener('click',()=>{
 const frozen=localStorage.getItem(SAVE_KEY), obj=appearance()!
 const q=previewOriginalAction23({type:'life',action:{kind:'rename',id,name:'证据用未确认题名'}})
 if(!q.ok)return present('报价拒绝',q)
 const trial=beginOriginalTrial23({floor:59,plan:{form:'sword',stance:'A',auto:true},recordEvents25:true,tape:[{tick:1,input:{type:'aim',x:1,y:0}}]},q.ticket)
 if(!trial.ok)return present('试战拒绝',trial)
 observed=readOriginalBout25(trial.before);if(!observed)throw Error('no captured fight');
 const first=observed.traces.find(x=>x.phase==='launch'&&x.objectId===id)
 const impact=observed.traces.find(x=>x.phase==='hit'&&x.amount>0&&x.objectId===id)
 const sample=(event:typeof first)=>event?readOriginalMove25(observed!,{objectId:id,lane:event.lane,root:event.root}):null
 const value={result:trial.before.result,clock:observed.clock,floor:observed.floor,uid:obj.id,rights:obj.journey.rights,occupied:obj.active?.occupied,actors:observed.participants,counts:{impacts:observed.impacts.length,traces:observed.traces.length,sorted:observed.order.length},readOnly:localStorage.getItem(SAVE_KEY)===frozen}
 cancelOriginalTrial23(trial.trial);cancelOriginalAction23(q.ticket)
 present('正式引擎：只读试演，不结算',{...value,result:{ticks:value.result.ticks,won:value.result.won,hp:value.result.hp}}, {...value,trial:observed,move:sample(first),firstActualHit:sample(impact),wrongOwner:first?readOriginalMove25(observed,{objectId:id+'-invalid',lane:first.lane,root:first.root}):null})
})
document.querySelector('#choice')!.addEventListener('click',()=>{
 const pre=appearance()!,scar=pre.journey.rites.find(r=>r.choice==='open');if(!scar)return present('没有待决机会',{code:'no-open-witness'})
 const q=previewOriginalAction23({type:'life',action:{kind:'take',id,rite:scar.id}});if(!q.ok)return present('拒绝',q)
 const c=commitOriginalAction23(q.ticket,{deliberate:true}),dup=commitOriginalAction23(q.ticket,{deliberate:true}),post=appearance()!
 present('真实主动取雷；没有自动改装',{ok:c.ok,duplicate:dup.ok&&'duplicate' in dup&&dup.duplicate===true,uid:id,rite:scar.id,before:pre.journey.rights,after:post.journey.rights,activeBefore:pre.active?.sources,activeAfter:post.active?.sources,used:post.used})
})
