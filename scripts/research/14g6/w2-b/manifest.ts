import {strict as a} from 'node:assert';
import {DISCLOSURE_REGISTRY as R} from '../../../../src/data/fiveDomainsContract';
import {STRONG_TUTORIALS} from '../../../../src/data/strongTutorials';
import {MAIN_QUEST, GRAND_QUEST_STAGES} from '../../../../src/data/mainQuest';
import {FUTURE_HORIZON_SYSTEMS} from '../../../../src/data/playerLoopContract';
import {beats,invites} from './programme';
export function manifest(){
 a.equal(beats.length,11);a.equal(R.length,invites.length);a.equal(new Set(invites.map(i=>i[0])).size,R.length);
 a.deepEqual(R.map(x=>x.id).sort(),invites.map(i=>i[0]).sort());
 const teaching=R.map(n=>{const [,beatId,v15Stage,mode,condition]=invites.find(v=>v[0]===n.id)!;a.ok(beats.some(b=>b.id===beatId));a.ok(v15Stage===null||v15Stage>=0);a.ok(v15Stage===null||v15Stage>=n.unlockStage);a.ok((mode==='主动邀约')===(v15Stage!==null));if(mode==='主动邀约')a.equal(n.teachingTier,'T1');
 return {id:n.id,name:n.name,nominalStage:n.unlockStage,v15Stage,mode,condition,beatId,permissionUnchanged:true,unlockRealmIndex:n.unlockRealmIndex,unlockKind:n.unlockKind,teachingTier:n.teachingTier,system:n.system,domain:n.domain};});
 const staged=teaching.filter(r=>r.mode==='主动邀约');
 const bins=Array.from({length:12},(_,i)=>{const lo=i*50+1,hi=lo+49,between=(v:number|null)=>v!==null&&v>=lo&&v<=hi;return {lo,hi,permissionsNominalUnchanged:R.filter(n=>between(n.unlockStage)).length,currentT1Nominal:R.filter(n=>n.teachingTier==='T1'&&between(n.unlockStage)).length,proposedDefaultInvitation:staged.filter(n=>between(n.v15Stage)).length};});
 return {schema:'14g6-beats/1',base:'14891402409462bacffde61cc5507634e59dd128',meaning:{window:'设计的邀请窗口，不是到点收费、封门或放行；证据/兴趣不足不催，也不补弹积压。',nominalStage:'生产表标签，不等于已得权限；原 stage/realm/AND/OR、四印、历史权照原判定。',v15Stage:'主动首邀最早路标；真正时点须有行动实证。null 是依事/按需/静默，无固定教学关号；不表示系统作废。',counterfactual:'当前 T1 与 V15 主动候选（并非实测弹窗次数）；出生0与上界601单列，1–600权限始终不变。'},
   beats:beats.map(b=>({...b,disclosureIds:teaching.filter(n=>n.beatId===b.id).map(n=>n.id)})),teaching,bins,
   totals:{preserved:R.length,systems:new Set(R.map(n=>n.system)).size,strongScripts:STRONG_TUTORIALS.length,repeatedHeadlines:staged.length,modeCounts:Object.fromEntries([...new Set(teaching.map(n=>n.mode))].map(k=>[k,teaching.filter(n=>n.mode===k).length]))},
   beforeActiveLesson:'原主线手动下一步和已支付/正在进行的强引导优先；新邀约不改进度、礼物或可见性，不遮真实操作。',questAnchors:MAIN_QUEST.filter(q=>q.id in GRAND_QUEST_STAGES).map(q=>({id:q.id,stage:GRAND_QUEST_STAGES[q.id as keyof typeof GRAND_QUEST_STAGES]})),horizonAnchors:FUTURE_HORIZON_SYSTEMS.map(h=>({id:h.id,stage:h.unlockStage,realm:h.unlockRealmIndex}))};
}
console.log(JSON.stringify(manifest(),null,2));
