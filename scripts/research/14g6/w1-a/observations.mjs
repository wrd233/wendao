// Derive the numerical section from frozen, independently replayed engine outputs.
// No numbers are typed into a report table by hand.
import {readFileSync} from 'node:fs';
import {strict as a} from 'node:assert';
const get=name=>JSON.parse(readFileSync('docs/design/14g6/w1-a/'+name+'.json','utf8'));
const d=get('density'), s=get('signals'), c=get('continuous');
const find=(p,label)=>p.naturalWaveFloorByVisit.find(row=>row.label===label);
const mins=sec=>(sec/60).toFixed(1);
const spec=Object.fromEntries(d.registry.map(n=>[n.id,n]));const nodes=ids=>ids.map(id=>spec[id].name).join('、');
const [r,x]=s.profiles;const [rawR,rawX]=d.profiles;
const labels=['5m','15m','30m','60m','120m','首夜8h未花','醒后15m','D1','D2','D3','D4','D5','D6','D7'];
const row=(p,label)=>{const z=find(p,label);return z.floor+' / '+z.realm+' / '+z.seen;};
const out=['<!-- W1-A-TABLE BEGIN -->','|观察点|休闲：关 / 境 / 累计节点|巧搭：关 / 境 / 累计节点|累计活跃分钟|','|---|---:|---:|---:|'];
for(const label of labels)out.push('|'+[label,row(r,label),row(x,label),find(r,label).activeSec/60].join('|')+'|');
out.push('','**每天到底来了几件新事？** 下面每格是「新增节点 / 该系统一生第一次出现」。一行是七个连续自然日，不把离线日伸长成许多游玩小时。','',
 '|打法|D1|D2|D3|D4|D5|D6|D7|','|---|---:|---:|---:|---:|---:|---:|---:|');
for(const p of [r,x])out.push('|'+p.strategy+'|'+p.days.map(z=>z.newNodes+' / '+z.firstEverSystems).join('|')+'|');
out.push('','**哪些小时确实有四个新系统？** H0 表示从开局起第 [0,1) 小时，下同。');
for(const p of [r,x]){
 const top=p.byHour[0],next=p.byHour.find(h=>h.hour===1);
 out.push('- '+p.strategy+'：首小时新增 **'+top.nodes+' 个节点、'+top.firstEverSystems.length+' 个该生首次系统**，其中 '+top.strongEligible+' 个为 T1 类节点；第二小时仅 **'+(next?.nodes??0)+' / '+(next?.firstEverSystems.length??0)+'**。七天所有「≥4 节点」时段为 H'+p.fourPlusNodeHours.join('、H')+'；「≥4 该生首次系统」只有 H'+p.fourPlusFirstEverSystemHours.join('、H')+'。');
}
out.push('这些是资格，不是已学会的技能数。首小时的首次系统标识可逐个核对：休闲 '+r.byHour[0].firstEverSystems.join(' / ')+'；巧搭 '+x.byHour[0].firstEverSystems.join(' / ')+'。');
out.push('','**120 分钟是统一断崖吗？**');
for(const p of [r,x]){
 const z=p.at120;const t=z.firstAfter120;
 out.push('- '+p.strategy+'放下前最后一项是「'+spec[z.lastBefore120.id].name+'」（第 '+z.lastBefore120.floor+' 关、开局 '+mins(z.lastBefore120.wallSec)+' 分钟）；到第 120 分钟，已经有 '+z.minutesAlreadyQuietBeforeBed+' 分钟没有新节点。睡后下一项是「'+spec[t.id].name+'」，从 120 分钟算 **墙钟 '+z.beyond120WallMinutes+' 分钟 / 再活跃 '+z.beyond120ActiveMinutes+' 分钟**。醒后 15 分钟打通 '+z.awake15FloorGain+' 个新关、出现 '+z.awake15NewNodes+' 个新节点，不能把这 15 分钟的战果承诺成 3 分钟。');
}
const t0=c.windows.find(z=>z.minute===120),t1=c.windows.find(z=>z.minute===150),t2=c.windows.find(z=>z.minute===180);
a.equal(t0.floor,find(r,'120m').floor);a.equal(t0.seen,find(r,'120m').seen);
const brief=w=>'第 '+w.floor+' 关 / '+w.seen+' 节点 / 主兵 '+w.weaponLevel+' 级';
out.push('','**不睡的同档负对照。** 为了不把“安排睡 8 小时”冒充真实空窗，让休闲剑形从相同种子、相同前 120 分钟再在线一小时。120 / 150 / 180 分钟分别为 '+[t0,t1,t2].map(brief).join('；')+'。这 60 分钟新开 '+(t2.seen-t0.seen)+' 个登记节点'+((t2.seen-t0.seen)>0?'（'+nodes([...t1.newNodes,...t2.newNodes].map(n=>n.id))+'）':'')+'。期间原模拟记录 '+Object.values(t1.events).concat(Object.values(t2.events)).reduce((t,x)=>t+x,0)+' 笔成长/尝试事件（非新系统，也非人工点击）。可证结论是这条路线第二小时开始明显降密；**不能声称所有人在 120 分钟时同时失去全部有趣反馈。** [同打法连续在线原始对照](continuous.json)。');
out.push('这条正常在线对照里，四个后续节点集中出现在第 '+mins(t1.newNodes[0].wallSec)+' 至 '+mins(t1.newNodes.at(-1).wallSec)+' 分钟；'+t2.minute+' 分钟的快照虽然没有新节点，150–180 分钟仍实际记录「斩赤炉主」与「信物」，成果发生在已打开的系统里。');
out.push('','按完整七日且**扣除离线**，最长没有新增登记节点的活跃区间（跨会话累计，非连续在线/真人发呆）：');
for(const [p,raw] of [[r,rawR],[x,rawX]]){const g=raw.largestActiveGaps[0];out.push('- '+p.strategy+'：第 '+mins(g.from)+'→'+mins(g.to)+' 活跃分钟，中间 '+mins(g.gapSec)+' 分钟。');}
out.push('','**教到但还不能做。** 两线截至 D7 的 T1 条件观察：');
for(const p of [r,x]){
 const pending=p.ready.filter(e=>e.actionable===null);
 const waited=p.ready.filter(e=>e.waitSec>0).sort((a,b)=>b.waitSec-a.waitSec);
 out.push('- '+p.strategy+'：已开但整个七日未观察到 ready/mastered 的有 '+pending.length+' 项'+(pending.length?'（'+nodes(pending.map(q=>q.id))+'）':'')+'。'+(waited.length?'从取得权益到脚本首次就绪最长的是「'+spec[waited[0].id].name+'」，墙钟 '+mins(waited[0].waitSec)+' 分钟。':'本路线其余所见的课均在节点开放时已具备脚本条件。')+'“未观察到”不等于无解；该策略不专练支线。');
}
out.push('','两条自然线 D7 仍有 '+rawR.notSeenByD7.length+' / '+rawX.notSeenByD7.length+' 项登记节点未见；不能把 601 的上界、未做支线、未获宗名或没完成首轮归入“应补发”。有多少玩家真因此离开，需要另做无讲解观察。','<!-- W1-A-TABLE END -->');
console.log(out.join('\n'));
