// Audit-only view. It never serializes a trial, writes storage, awards resources or edits a ledger.
import * as official from './src/store/natalCraft/index.ts';
import {useWorldStore} from './src/store/worldStore.ts';
const $=x=>document.getElementById(x);let ticket,trial,request;const book=()=>official.listOriginals23();
function paint(){const b=book(),s=useWorldStore.getState(),o=b.items.find(x=>x.id===b.contract)??b.items[0];$('item').textContent=[o.fullName,o.id,'同行 '+o.used,'已取 '+o.scars.filter(x=>x.choice==='taken').length+' / '+o.scars.length,'灵石 '+Math.floor(s.spiritStones),'器魄 '+s.relicEssence].join('　');$('book').textContent=JSON.stringify(b);}
function note(v,stage){$('response').textContent=JSON.stringify(v);$('summary').textContent=stage+(v.ok?'：'+(v.duplicate?'此前已办理':v.after?'原装 '+v.before.result.ticks+' 拍，拟装 '+v.after.result.ticks+' 拍':'原物状态已核对'):'：'+v.reason);paint();}
$('quote').onclick=()=>{if(ticket)official.cancelOriginalAction23(ticket);request=JSON.parse($('request').value);const q=official.previewOriginalAction23(request);ticket=q.ok?q.ticket:null;const {ticket:omit,...result}=q;note(result,'报价');};
$('cancel').onclick=()=>{const yes=official.cancelOriginalAction23(ticket);note({ok:yes},'撤回');};
$('commit').onclick=()=>{const value=official.commitOriginalAction23(ticket,{deliberate:true});const fn=Reflect.get(official,'readOriginalDebit24');note({...value,debit:fn?fn(ticket):null},'落定');};
$('trial').onclick=()=>{const q=official.beginOriginalTrial23({floor:Number($('floor').value),plan:{form:'sword',stance:'A',auto:true},tape:[]},ticket);trial=q.ok?q.trial:null;const {trial:omit,...rest}=q;note(rest,'封存对决');};
$('recheck').onclick=()=>note(official.recheckOriginalTrial23(trial,'after'),'复核');$('game').onclick=()=>location.href='/';paint();

$('prepare-after').onclick=()=>{const f=Reflect.get(official,'prepareOriginalRematch24');if(!f){note({ok:false,reason:'not-in-baseline'},'接线边界');return;}const v=f(trial,'after');if(!v.ok)note(v,'验已办');else{const withdrawn=v.cancel();note({ok:true,unlaunchedReturn:withdrawn},'得到未启动的正式票，当场退票');}};
