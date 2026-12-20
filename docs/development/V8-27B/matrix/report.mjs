// Prints a Markdown report derived exclusively from sealed raw rows. Redirect outside the repository first.
import {readFileSync,existsSync} from 'node:fs'
import {join,resolve} from 'node:path'
const out=resolve(process.argv[2]),q=JSON.parse(readFileSync(join(out,'summary.json'),'utf8')),L=JSON.parse(readFileSync(join(out,'matrix-lock.json'),'utf8'))
const order=['wooden_sword','silk_sword','iron_cleaver','venom_gourd','earth_seal','jiuxiao_armor','water_mirror'],names=['青竹','丝剑','重刀','毒葫芦','地印','雷甲','水镜'],say=console.log
const modes=['none','stand','blind','read','entrusted'],mn=['无输入','原地出招','盲动','读势同带','正式托管'],sn={first:'首次使用',formed:'成型强化+3',reunion:'下一世+5'}
say('# 七家同敌实测\n');say('同一批正式装备分叉，'+q.total.toLocaleString('en-US')+'场原生战斗（不是同数目的正式 Store 发奖）。胜 '+q.counts.won+'、战死 '+q.counts.slain+'、超时 '+q.counts.timeout+'。22个塔层，'+q.rosters+'种实际敌列指纹。剔除同一种策略仅种子标签改变、整条输入实际相同的重复后，保留 '+q.distinctInputDesignCells+' 个装备/对手/阶段/策略输入单元；不把故意的负对照说成独立打法。原始分组校验摘要 `'+q.canonicalRows+'`，封存生产输入 `'+L.engine+'`。\n')
say('|器物|异相一：实打/场（有命中场）|异相二：实打/场（有命中场）|留出：异一对异二胜↑/↓|留出：异一对旧竹胜↑/↓|留出：异二对借招胜↑/↓|全局消融：去掉异一、异二后的反向对比*|')
say('|---|---:|---:|---:|---:|---:|---|')
const pair=(f,rel,scope='hold')=>{const a=f.pairs[scope+':'+rel];return a.up+'/'+a.down}
for(const [i,f] of order.entries()){const v=q.byFamily[f],a=v.performance.facet1,b=v.performance.facet2,c=rel=>{const p=v.pairs['public:'+rel],h=v.pairs['hold:'+rel];return (p.up+h.up)+'/'+(p.down+h.down)}
say('|'+[names[i],a.hits+'/'+a.n+'（'+a.hitBattles+'）',b.hits+'/'+b.n+'（'+b.hitBattles+'）',pair(v,'facet1:facet2'),pair(v,'facet1:old'),pair(v,'facet2:borrow'),c('facet1:without1')+'；'+c('facet2:without2')].join('|')+'|')}
say('\n* 所有“↑/↓”均从前者看：前者单独胜/后者单独胜；消融为“同一件完整异相 vs 同原件禁该异相”。同输多活、同赢快慢不会混进这些数。零翻转不能写成显著胜场。详细分家、分留出和可重放例见外包 summary.json / witness-index.json。\n')
say('|阶段/手法|战斗|胜|死|超时|');say('|---|---:|---:|---:|---:|')
for(const [k,a] of [...Object.entries(q.byStage),...Object.entries(q.byPolicy)])say('|'+[sn[k]??mn[modes.indexOf(k)],a.n,a.wins,a.deaths,a.timeouts].join('|')+'|')
say('\n最长实际战斗 '+q.maxTick+' 刻，最大逐击日志 '+q.maxNative+' 条，最大器物轨迹 '+q.maxTrail+' 条，共有同时在途飞行上限观测 '+q.maxFlight+'（硬上限9）。性能是实际观测上界，不把云端批处理速度等同手机 FPS。\n')
say('## 为什么新物不等于永久换掉旧物\n')
for(const [i,f] of order.entries()){
 const ex=Object.entries(q.exemplars).filter(([k])=>k.startsWith(f+':hold:')),find=(s)=>ex.find(([k])=>k.endsWith(s));const p=find(':facet1:old:up')??find(':facet2:old:up')??find(':facet1:borrow:up')??find(':facet2:borrow:up'),n=find(':facet1:old:down')??find(':facet2:old:down')??find(':facet1:borrow:down')??find(':facet2:borrow:down')
 const show=z=>z?z[1].key+'（'+z[1].l+' '+z[1].one[0]+'/'+z[1].one[1]+'刻；'+z[1].r+' '+z[1].two[0]+'/'+z[1].two[1]+'刻）':'本留出集未见严格胜负翻转'
 say('- '+names[i]+'：直戴胜例 '+show(p)+'；保留/借招胜例 '+show(n)+'。')}
say('\n十四个异相跨世核对单独见 carry/ 和 carry.mjs。大规模矩阵的次世是从真实归来的旧青竹与该世库存分叉，不冒称每件用于次世分组的异相都从上世带来。首次带回掉落重抽还可合法升星/精炼，凭真实回单核对，不把增长错判为串号。\n')
say('## 不能从这份实验推出什么\n')
say('1. 强弱是这21组有真实物权的控制资金档和固定22层、两套操作者扰动下的条件结果，不是人口胜率；低境界锁甲并未取消。\n2. 跨世实验只证明原件保真，不测日历掉率。另看自然30日与世界序列审计。\n3. 平台功耗改变绘制频率，不是第三种对战敌手。真实分屏、冷屏和后台行为由浏览器报告说明。\n4. 稀有物不能学走；青竹组借的是丝剑，非伪造青竹教给自身。未配/未触发/被普通伤害早已打死时不计算潜在效果。')

say('\n## 强对照：旧装备不故意空着副槽\n')
say('武器类的旧臂保留原本命青竹；甲和法器的基本旧臂仅保留这柄剑，不能拿副槽为空本身制造“新物必胜”。主矩阵的普通同槽对照是真实普通原件，保留它与先穿它再换新之后的正式开局另行逐字段核验。额外把这件普通甲/法器继续穿着，向青竹实付借一手，以相同留出敌人、操作带对比：')
const saved=join(out,'occupied-seat','comparison.json'),c=existsSync(saved)?saved:join(out,'occupied-seat-verdict.json');if(existsSync(c)){
 const a=JSON.parse(readFileSync(c));say('|器物|直戴异一独胜/旧装＋借招独胜|直戴异二独胜/旧装＋借招独胜|每异相分母|');say('|---|---:|---:|---:|');for(const f of Object.keys(a)){const [v,w]=[a[f].facet1,a[f].facet2];say('|'+[names[order.indexOf(f)],v.up+'/'+v.down,w.up+'/'+w.down,v.up+v.down+v.same].join('|')+'|')}
}else say('该额外原始对照未附，本表不宣称已复算。')

const replay=join(out,'replay','summary.json');if(existsSync(replay)){const r=JSON.parse(readFileSync(replay));say('\n## 最终生产树独立复算\n');say('最终闭包 `'+r.reviewedClosure+'`，相对测量源差 '+r.changedSources.length+' 个源文件。逐场重新开战 '+r.fullyResimulated.toLocaleString('en-US')+'/'+r.fullRawRows.toLocaleString('en-US')+'，每项战果、逐击/物理轨迹摘要、来源、操作带及器物归因全部一致。另有留出层 '+r.modeTriples+' 组装备场景，各在 rich / eco / still 三档重新开战，共 '+r.extraModeReplays+' 次，零差异。这些重复验证不扩充强弱实验分母。')}

say('\n## 两个不该被均值掩盖的失败\n')
const evidence=join(out,'witness-index.json');if(existsSync(evidence)){
 for(const marker of ['wooden_sword:public:facet2:without2:down','earth_seal:hold:facet1:without1:down']){const e=JSON.parse(readFileSync(evidence)).find(v=>v.n===marker);if(!e)continue;const v=JSON.parse(readFileSync(join(out,'witness',e.file))),f=v.a.info.fact;
 say('- '+e.key+'：异相实命中 '+f.hit+' 次、扣血 '+f.damage+'、占用蓄意 '+f.charge+'，最终 '+v.a.result.reason+'；同一个原件只去异相则 '+v.b.result.reason+'，余命 '+Number(v.b.result.hp.toFixed(4))+'。两边实际发动神通 '+v.a.result.casts+' / '+v.b.result.casts+'。同一条原生禀赋通道被改写，不能以“曾经命中过”就判定值得装。')} }
const more=join(out,'EXTRA.md');if(existsSync(more)){say('');say(readFileSync(more,'utf8').trimEnd())}
