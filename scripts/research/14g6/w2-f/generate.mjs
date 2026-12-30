// Deterministic assembler only. Quantities originate in the W1 source probes and W2 candidate tables.
// No simulation here; no missing input is silently replaced by an assumed result.
import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {createHash} from 'node:crypto';
import {strict as a} from 'node:assert';
const root=fileURLToPath(new URL('../../../../',import.meta.url));
const doc='docs/design/14g6/';
const script='scripts/research/14g6/w2-f/';
const base='14891402409462bacffde61cc5507634e59dd128';
const sources=[];
function source(p){const bytes=fs.readFileSync(path.join(root,p));a(bytes.length>0,'empty input '+p);sources.push({path:p,sha256:createHash('sha256').update(bytes).digest('hex')});return bytes.toString('utf8')}
const json=p=>JSON.parse(source(doc+p));
const arr=(v,n,label)=>{a(Array.isArray(v),label);a.equal(v.length,n,label+' length');return v};
const uniq=(v,label)=>a.equal(new Set(v).size,v.length,label+' unique');
const norm=v=>String(v??'').trim().replace(/^\[\s*\]\s*/, '').replace(/\*\*(.*?)\*\*/g,'$1').replace(/`([^`]+)`/g,'$1').replace(/<br\s*\/?\s*>/gi,'；');
const f=(label,v)=>[label,v??'未提供'];
const explain=v=>v===undefined||v===null?'':typeof v==='string'?v:typeof v==='number'||typeof v==='boolean'?String(v):Array.isArray(v)?v.map(explain).join('；'):Object.entries(v).map(([k,x])=>k+'：'+explain(x)).join('；');
const d=json('w1-a/density.json'), p=json('w2-b/beats.json'), continuous=json('w1-a/continuous.json');
a.equal(d.base,base);
const reg=arr(d.registry,43,'W1 disclosure');uniq(reg.map(x=>x.id),'registry');
const teaching=arr(p.teaching,43,'W2 teaching');uniq(teaching.map(x=>x.id),'teaching');a(teaching.every(x=>x.permissionUnchanged===true),'teaching may not alter permissions');a(teaching.every(x=>x.mode==='主动邀约'?Number.isInteger(x.v15Stage):x.v15Stage===null),'candidate stage must be explicit invite or null');
const ids=new Set(reg.map(x=>x.id));a(teaching.every(x=>ids.has(x.id)),'teaching references unknown node');
const floors=Array.from({length:601},(_,floor)=>({floor,nominal:[],actual:[],t1:[],proposed:[],nominalTotal:0,actualTotal:0,t1Total:0,proposedTotal:0}));
for(const x of d.byFloor){a(Number.isInteger(x.floor)&&x.floor>=0&&x.floor<=600);floors[x.floor].nominal=x.nominal;floors[x.floor].actual=x.first;floors[x.floor].t1=x.nominal.filter(id=>reg.find(y=>y.id===id)?.teachingTier==='T1')}
for(const x of teaching){if(x.v15Stage===null||x.mode!=='主动邀约')continue;a(Number.isInteger(x.v15Stage)&&x.v15Stage>=0,'invalid v15 stage '+x.id);if(x.v15Stage<=600)floors[x.v15Stage].proposed.push(x.id)}
for(const r of floors){const prev=floors[r.floor-1];r.nominalTotal=(prev?.nominalTotal??0)+r.nominal.length;r.actualTotal=(prev?.actualTotal??0)+r.actual.length;r.t1Total=(prev?.t1Total??0)+r.t1.length;r.proposedTotal=(prev?.proposedTotal??0)+r.proposed.length}
a.equal(floors[600].nominalTotal,reg.filter(x=>Number.isInteger(x.unlockStage)&&x.unlockStage<=600).length);a.equal(floors[600].proposedTotal,p.totals.modeCounts['主动邀约']);a.equal(p.totals.preserved,43);
const density={floors,summary:p.totals,exceptions:d.structuralExceptions,probes:{emptyWorldFloors:d.probes.world.emptyFloors,sideActions:d.probes.sideActions.filter(x=>x.nodeOpen&&!x.actionWithoutProof).map(x=>({id:x.id,floor:x.floor,realm:x.realm}))},continuous:{strategy:continuous.strategy,windows:continuous.windows.map(w=>({minute:w.minute,floor:w.floor,realm:w.realm,newCount:w.newNodes.length,events:Object.keys(w.events),missing:w.missing}))},registry:reg.map(x=>{const q=teaching.find(y=>y.id===x.id);return {...x,actualFloor:floors.find(z=>z.actual.includes(x.id))?.floor??null,proposal:{floor:q.v15Stage,note:[q.mode,q.condition,q.beatId].filter(Boolean).join(' · ')}}}),profiles:d.profiles.map(x=>({strategy:x.strategy,total:x.firstUnlocks.length,fourSystems:x.days.reduce((n,y)=>n+y.hoursWithFourSystems,0),fourNodes:x.days.reduce((n,y)=>n+y.hoursWithFourNodes,0),burstHours:x.hourlyNonzero.filter(h=>h.count>=4||h.systems.length>=4).map(h=>({hour:h.hour,nodes:h.count,systems:h.systems.length,ids:h.ids})),dayCounts:x.days.map(y=>({day:y.day,newNodes:y.newNodes})),longestActiveGap:(x.largestActiveGaps[0].gapSec/60).toFixed(1),unseen:x.notSeenByD7.length}))};
// Source W1 route counts and independent W2 budgets, not 6 calendar milestones claimed as fact.
const before=json('w1-b/friction.json'), budget=json('w2-c/budget.json');
const w1=arr(before.profiles,18,'route profiles'),w2=arr(budget.rows,18,'budget rows');
uniq(w1.map(x=>x.stageId+':'+x.minutes),'profile coordinates');
function sec(r){return r.seconds??r.modeledSeconds??null}
const friction=w1.map((x,i)=>{
 const row=w2.find(r=>r.stageId===x.stageId&&r.minutes===x.minutes)??w2[i];
 a.equal(row.minutes,x.minutes,'budget row order/portrait');
 if(row.stageId!==undefined)a.equal(row.stageId,x.stageId,'budget stage');
 for(const k of ['clicks','repeats'])a.equal(row.before[k],x[k],'budget before '+x.stageId+':'+x.minutes+' '+k);
 return {stageId:x.stageId,minutes:x.minutes,fixture:x.fixture,before:{clicks:x.clicks,repeats:x.repeats,entries:row.before.entries??x.scenes,decisions:x.decisions,seconds:x.timing.modeledGesturePlusKilnSec[1]},after:{clicks:row.after.clicks,repeats:row.after.repeats,entries:row.after.entries,decisions:row.after.decisions??null,seconds:sec(row.after)},cap:{clicks:row.cap.clicks,repeats:row.cap.repeats,entries:row.cap.entries,seconds:sec(row.cap)},sameIntents:row.sameIntents??null,growth:{ratios:row.growth?.ratios??{},na:row.growth?.na??[],minimum:row.growth?.min??null,passes:row.growth?.passes??null,legacySingle:row.legacySingleProof?.ratios??{},legacyPasses:row.legacySingleProof?.passes??null,crystalsNew:row.growth?.payout?.crystals??null,crystalsLegacy:row.legacySingleProof?.payout?.crystals??null,crystalsReference:row.growth?.reference?.crystals??null,crystalsDeclined:row.declinedTicketConsent?.payout?.crystals??null}}
});
const anatomy=json('w1-c/anatomy.json'), cutsRaw=json('w2-a/decisions.json');const resources=arr(anatomy.resources,40,'W1 resources'),games=arr(anatomy.games,7,'W1 games'),cutRows=arr(cutsRaw.rows,47,'W2 cut rows');
uniq(cutRows.map(x=>x.kind+':'+x.id),'classification');const zh={keep:'保留',merge:'合并',playground:'可选',automation:'自动化'};
const cuts=cutRows.map(x=>{
 a(x.kind==='resource'||x.kind==='game');a(x.class in zh,'unknown cut '+x.class);const audit=(x.kind==='resource'?resources:games).find(y=>y.id===x.id);a(audit,'missing audit '+x.id);for(const k of ['flow','cost','feedback','labor'])a(Number.isInteger(audit[k])&&audit[k]>=1&&audit[k]<=4,'four scales '+x.id);
 return {id:x.id,name:x.name,kind:x.kind,decision:zh[x.class],flow:audit.flow,cost:audit.cost,feedback:audit.feedback,labor:audit.labor,action:x.decision,reason:[audit.reason,x.retained?'保留：'+explain(x.retained):'',x.tradeoff?'代价：'+explain(x.tradeoff):''].filter(Boolean).join('；'),protect:[x.protect??audit.protect,x.migration?'迁移口径：'+explain(x.migration):''].filter(Boolean).join('；'),location:x.where,measurement:x.metrics?.measurement,sourceSink:[audit.source,audit.sink].filter(Boolean).join(' → ')||'独立玩法实证与已领记录',evidence:[...new Set([...(audit.evidence??[]),...(x.evidence??[])])]}
});
a.equal(cuts.filter(x=>x.kind==='resource').length,40);a.equal(cuts.filter(x=>x.kind==='game').length,7);
a.deepEqual(arr(p.beats,11,'W2 cycle beats').map(x=>x.id),Array.from({length:11},(_,i)=>'B'+String(i+1).padStart(2,'0')));const beats=p.beats.map(b=>({title:b.window,fields:[f('对应关段',b.stage),f('对应境界',b.realm),f('主卡点与交替短缺',b.bottleneck),f('唯一质变钩子',b.hook),f('离开前唯一期待',b.overnight),f('回归三分钟动作',b.return3m),f('披露节点对照',b.disclosureIds?.map(id=>reg.find(n=>n.id===id)?.name??id)),f('卡关类型',b.wall),f('安全门槛 / 失败退路',b.guard??b.failure??b.fallback??'不提前开权限，沿用原门槛'),f('可证伪试玩题',b.trial)]}));
const auto=json('w2-d/automation.json');
a.deepEqual(arr(auto.stages,6,'life steps').map(x=>x.id),['life1','life2','life3','life4','life5','ascended']);const lives=auto.stages.map(x=>({title:x.label,fields:[f('先证明掌握',x.mastery),f('永久接管',x.delegates),f('释放出高阶选择',x.chooses),f('相关神器（加成非门票）',x.artifacts),f('不越级与负对照',x.control),f('量化证据与限制',x.measured),f('老档守则',auto.savePolicy)]}));
uniq(arr(auto.artifacts,9,'artifacts').map(x=>x.id),'artifact IDs');const artifacts=auto.artifacts.map(x=>({name:x.title,description:[x.existing?'现行：'+x.existing:'',x.extra?'提议：'+x.extra:'',x.notRequiredFor?'不设门票：'+x.notRequiredFor:''].filter(Boolean).join('；')}));
const r=json('w1-d/return.json');
const returns=arr(r.rows,15,'return matrix').map(x=>({profile:x.profile,hours:x.hours,net:r.netFields.map((k,i)=>['灵石','灵气','器魄','请星令'][i]+': '+x.offline.net[i]).join('；'),actions:'开启 '+(x.cultivation.opened.join('、')||'无新穴')+'；破境 '+(x.cultivation.breakthroughCompleted?'完成':'未完成')+'；'+x.goals.receiptLabel+'；待满足 '+(x.cultivation.remaining?.join('/')||'无'),battle:'平常 '+x.arena.plain.won+' 胜 / '+x.arena.plain.stop+'；'+(x.arena.charged?'蓄势 '+x.arena.charged.won+' 胜 / '+x.arena.charged.stop:'未触发蓄势对照')}));
const feedbackRaw=json('w2-e/feedback.json');
a.deepEqual(arr(feedbackRaw.surfaces,3,'three feedback panels').map(x=>x.id).sort(),['defeat','horizon','return']);const feedback=feedbackRaw.surfaces.map(x=>({title:x.title,fields:x.fields.map(y=>[y.label,y.value])}));
const cards=[];
const readme=source(doc+'README.md');
for(const line of readme.split(/\r?\n/)){if(!/^\s*\|\s*(?:\*\*)?D[1-8](?:\*\*)?\s*\|/.test(line))continue;
 const cols=line.trim().replace(/^\||\|$/g,'').split(/(?<!\\)\|/).map(norm);a.equal(cols.length,7,'Decision Card must have 7 columns: '+line.slice(0,70));const [id,question,pain,reference,options,recommendation,impact]=cols;a([question,pain,reference,options,recommendation,impact].every(Boolean),'incomplete card '+id);cards.push({id,question,pain,reference,options,recommendation,impact});
}
a(cards.length>=5&&cards.length<=8,'README decision table D1–D8 required');uniq(cards.map(x=>x.id),'cards');
const references=['w1-e/rules.json','w1-f/rules.json'].flatMap(p2=>json(p2).sources.map(s=>({id:s.id,title:s.title??s.id,date:s.date??'核查日 2026-12-30',url:s.url,fact:s.fact,limit:s.limit??'源资料只支持机制；不等于真人留存或分钟结果'}))); // copy small factual source labels, no network fetch
const template=fs.readFileSync(path.join(root,script+'template.html'),'utf8');
a.equal(template.split('__PAYLOAD__').length,2);
const payload={schema:'14g6.workbench.v1',base,density,friction,cuts,beats,lives,artifacts,returns,feedback,cards,references,sources};
const html=template.replace('__PAYLOAD__',()=>JSON.stringify(payload).replace(/</g,'\\u003c'));
const out=path.join(root,doc+'wendao-pacing-simplification-workbench.html');
if(process.argv.includes('--check')){a.equal(fs.readFileSync(out,'utf8'),html,'generated workbench outdated');console.log('Workbench exact replay · '+Buffer.byteLength(html)+' bytes; 600 floors / 18 profiles / 47 cuts / 11 beats / 6 life levels / '+cards.length+' decision cards')}
else{fs.writeFileSync(out,html);console.log('Wrote '+path.relative(root,out)+' · '+Buffer.byteLength(html)+' bytes')}
