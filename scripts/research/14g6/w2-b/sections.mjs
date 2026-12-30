// Deterministic human-readable schedule companion; detailed source IDs stay in the JSON.
import {readFileSync} from 'node:fs';
const p=JSON.parse(readFileSync('docs/design/14g6/w2-b/beats.json','utf8'));
const out=[];
for(const b of p.beats){
 out.push('### '+b.id+' '+b.window+'｜'+b.hook,'');
 out.push('**在哪儿**：'+b.stage+'；'+b.realm+'。','');
 out.push('**卡点与取舍**：'+b.wall+'。'+b.bottleneck+'。','');
 out.push('**离开时只留一句**：'+b.overnight+'。','');
 out.push('**回来三分钟**：'+b.return3m+' **走不通就换路**：'+b.fallback,'');
 out.push('**对表**：'+b.disclosureIds.map(id=>{const q=p.teaching.find(n=>n.id===id);return q.name+'（'+q.mode+'）';}).join('；')+'。 **验收题**：'+b.trial,'');
}
console.log(out.join('\n'));
