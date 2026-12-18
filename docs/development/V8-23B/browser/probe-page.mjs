// AUDIT ONLY. No second inventory, local DB, injected runtime state, or independent transition logic.
import {useWorldStore} from '../../../../src/store/worldStore.ts';
import {listOriginals23,previewOriginalAction23,commitOriginalAction23,cancelOriginalAction23,beginOriginalTrial23,recheckOriginalTrial23} from '../../../../src/store/natalCraft/index.ts';
const W=()=>useWorldStore.getState(),$=id=>document.getElementById(id);
let ticket,trial,request,last={},sealed;
const note=(stage,value)=>{last={stage,...value};$('relay').textContent=JSON.stringify(last,null,2);$('feedback').textContent=stage+' · '+(value.ok===false?value.reason:value.duplicate?'已办理，不重扣':'已核对');};
function brush(){
 const book=listOriginals23(),s=W(),prior=$('object').value,bag=$('objects');bag.replaceChildren();$('object').replaceChildren();
 for(const o of book.items){
  const option=document.createElement('option');option.value=o.id;option.textContent=(o.name||o.fullName)+' · '+o.id;$('object').append(option);
  const line=document.createElement('li'),title=document.createElement('b'),sub=document.createElement('small');
  title.textContent=(o.name||o.fullName)+'　'+'✦'.repeat(o.stars);
  const wear=Object.values(book.slots).includes(o.id),pact=book.contract===o.id;
  sub.textContent=[o.id,o.source,o.innate,wear?'正佩':'未佩',pact?'有契':'无契','经历 '+o.used,'劫痕 '+o.scars.length,o.phase,o.holder||'不明'].join(' · ');
  line.append(title,sub);line.dataset.uid=o.id;line.dataset.worn=String(wear);line.dataset.contract=String(pact);line.onclick=()=>{$('object').value=o.id;refreshScar()};bag.append(line);
 }
 if(book.items.some(o=>o.id===prior))$('object').value=prior;refreshScar();
 $('wallet').textContent='灵石 '+Math.floor(s.spiritStones)+'　器魄 '+Math.floor(s.relicEssence)+'　青灵草 '+(s.herbs.green_spirit_grass||0);
 $('status').textContent='第 '+(s.reincarnationCount+1)+' 世　境 '+s.realmIndex+'　塔 '+s.bestTowerWave+'　'+s.saveStatus;
 $('observed').textContent=JSON.stringify({book,realm:s.realmIndex,life:s.reincarnationCount,trib:s.tribulation,rawStatus:s.saveStatus,stones:s.spiritStones,essence:s.relicEssence,herbs:s.herbs},null,2);
}
function refreshScar(){const id=$('object').value,o=listOriginals23().items.find(x=>x.id===id);$('scar').replaceChildren();for(const sc of o?.scars??[]){const t=document.createElement('option');t.value=sc.id;t.textContent=sc.id+' · '+sc.choice;$('scar').append(t);}}
function cmd(){
 const id=$('object').value,kind=$('operation').value;
 if(kind==='plain'||kind==='directed')return {type:'growth',action:{kind:'smith',species:'relic_wooden_sword',method:kind,keep:kind==='plain'?'all':'special',...(kind==='directed'?{target:'twin'}:{})}};
 if(['star','enhance','refine','quality'].includes(kind))return {type:'growth',action:{kind,objectId:id}};
 if(kind==='forge'||kind==='forge-sealed')return {type:'forge',id,shape:{payload:'thunder',trigger:'return',aim:'origin',branches:1,tether:false,hold:0,...(kind==='forge-sealed'?{route:'sealed'}:{})}};
 return {type:'life',action:{kind,id,...(kind==='rename'?{name:$('name').value}:{}),...(kind==='gift'?{to:'1:qingxuan'}:{}),...(['take','defer','decline','undo'].includes(kind)?{rite:$('scar').value}:{})}};
}
$('object').onchange=refreshScar;
$('quote').onclick=()=>{if(ticket)cancelOriginalAction23(ticket);request=cmd();const q=previewOriginalAction23(request);ticket=q.ok?q.ticket:null;
 $('commit').disabled=!ticket;$('cancel').disabled=!ticket;$('trial').disabled=!ticket;
 const view=q.ok?{ok:true,preview:q.preview}:{ok:false,reason:q.reason};note('试演',{...view,request});brush();};
$('commit').onclick=()=>{const result=commitOriginalAction23(ticket,{deliberate:true});note('落定',{...result,request});brush();};
$('cancel').onclick=()=>{const yes=cancelOriginalAction23(ticket);note('撤回',{ok:yes});ticket=null;$('commit').disabled=$('trial').disabled=$('cancel').disabled=true;brush();};
$('trial').onclick=()=>{const q=beginOriginalTrial23({floor:5,plan:{form:'sword',stance:'A',auto:true}},ticket);
 // Freeze exact input, scene and every returned trace; keep full data in evidence, not in the save.
 trial=q.ok?q.trial:null;if(q.ok){const {trial:_trial,...rest}=q;sealed=rest;$('tape').textContent=JSON.stringify(sealed);note('同敌试战',{ok:true,before:q.before.result,after:q.after.result,enemy:q.encounter.enemy});}
 else note('同敌试战',q);brush();};
$('verify-trial').onclick=()=>{note('已落定后复核',recheckOriginalTrial23(trial,'after'));brush();};
$('game').onclick=()=>{location.href='/';};brush();
