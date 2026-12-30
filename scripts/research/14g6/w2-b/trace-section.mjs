import {readFileSync} from 'node:fs';
const q=JSON.parse(readFileSync('docs/design/14g6/w2-b/pacing-evidence.json','utf8'));
const out=['<!-- NATURAL-PACE BEGIN -->','**同一真实轨迹有多少次首教候选？** 各列为「当前未掌握、非历史、脚本已就绪的 T1 / 仅隔15活跃分钟 / 加上任意60活跃分钟至多3次的推荐上界」，不是弹窗计数。','',
'|打法|开局首小时|七日内最多的一小时|七日合计|','|---|---:|---:|---:|'];
for(const p of q.timeline)out.push('|'+[p.strategy,[p.firstHour[0],p.gapOnlyComparator.firstHour,p.firstHour[1]].join(' / '),[p.peakFixedHour[0],p.gapOnlyComparator.peakFixedHour,p.peakFixedHour[1]].join(' / '),[p.d7Totals[0],p.gapOnlyComparator.d7Total,p.d7Totals[1]].join(' / ')].join('|')+'|');
out.push('','**这些是示范位置，不是解锁承诺。** 由同一真实进度档取窗口端点；每格记「关段 / 境段」。演武过程中可提前跨域，因此与源码名义关表不同。','',
 '|节拍（取样端点）|休闲剑形|巧搭蛊形|','|---|---|---|');
for(let i=0;i<q.visitRanges[0].windows.length;i++){
 const w=q.visitRanges[0].windows[i],z=q.visitRanges[1].windows[i];const f=s=>s.floors.join('→')+' / r'+s.realms.join('→r');
 out.push('|'+[w.beat+'（'+w.from+'→'+w.to+'）',f(w),f(z)].join('|')+'|');
}
out.push('','D8–14、D15–30没有从零实测的同口径玩家轨迹：分别按尚在200/r4的低频档、已到350/r6的开宗档，及450/r8–600/r10的洞核/法则/赴镜条件分流；不是每个人在相应日都已经过这些关。多世同看当世真杀与旧峰，不拿历史上界当当前权。测试把第14天仍在9关、第一天已达100关、刚读入的50关老市场玩家放在一起：前一位不开放首领，第二位可主动直逛市坊，第三位保留市坊不重教。','<!-- NATURAL-PACE END -->');
console.log(out.join('\n'));
