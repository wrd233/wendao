// Read-only report. The flag '--negative' belongs to the verifier, not to this renderer.
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {resolve,join} from 'node:path'
import {holdouts,nearest,reps,policies} from './policies.mjs'
const dir=resolve(process.argv[2]??'.'),get=k=>JSON.parse(readFileSync(join(dir,k)))
const x=get('comparison.json'), pairs=get('paired.json'), tagged=Object.keys(policies)
const names=['炼气初期','炼气圆满','筑基初期','筑基圆满','金丹大道','元婴出窍','化神尊者','化神圆满','炼虚初期','合体初期','大乘圆满','太初真仙']
const labels={manual:'重手动',idle:'轻挂机',twice:'每日两访',daily:'每日一访',hunter:'定向刷装',natal:'本命研究',artisan:'传统强化',rush:'速破境',reserve:'停境积累',alternating:'长短交替'}
const fmt=v=>Number.isInteger(v)?String(v):v.toFixed(1)
console.log('# 实测九种人生\n')
console.log('基点与候选各 135 个普通新档（每种 12 个固定种子、3 个盲留验）。八日内未飞升不等于路走不通，也不把主动停境当作失败。每行采用自己的主动预算，不能横向当成等价人时。正负变化另外由成对逐笔记录展示。\n')
console.log('|意愿|终境中位|前沿层中位|前台分钟中位|最长观测间隔（小时）|有效塔战占比：基点 → 候选|八日内飞升：基点 → 候选（留验）|')
console.log('|---|---|---:|---:|---:|---|---|')
for(const t of tagged){
 const b=x.metrics.base.profiles[t],f=x.metrics.final.profiles[t],sub=pairs.filter(p=>p.id.startsWith('cohort-'+t+'-')&&p.held)
 assert.equal(sub.length,holdouts.length)
 const n=key=>sub.filter(p=>p[key].stage[1]===11).length
 console.log('|'+[labels[t],names[f.realm],f.floor,fmt(f.activeMs/60000),fmt(f.maxObservedGap/3600000),(100*b.gainRate).toFixed(1)+'% → '+(100*f.gainRate).toFixed(1)+'%',b.ascended+'/15 → '+f.ascended+'/15（'+n('base')+'/3 → '+n('final')+'/3）'].join('|')+'|')
}
console.log('\n每行“有效”均以有新器物或药材的实战 / 全部实战，不以被动跨过楼层为入账。飞升的状态已结算本世资产，未飞升的保留现有库存，不能拿两个不同阶段的钱袋直接比富。三张按境的 csv 另列正式门槛动作、实际经营和未用余额。\n')
const paired=x.identical
console.log('在相同自主动作策略下，'+paired.all.n+' 对有 '+paired.all.sameLedger+' 对动作账逐字节相同、'+paired.all.sameV21+' 对终点 V21 逐字节相同；普通新档的 '+paired.holdout.n+' 对独立盲留验中分别为 '+paired.holdout.sameLedger+' 和 '+paired.holdout.sameV21+'。这是这些行动意愿下的实测结果，不把修复特定条件的收入硬算成所有画像普遍加速。\n')
console.log('## 三世与同人交替\n')
console.log('|意愿/种子|首度飞升（小时）|回凡（小时）|次世兵解（小时）|再飞升（小时）|累计前台（分钟）|')
console.log('|---|---:|---:|---:|---:|---:|')
for(const t of ['manual','daily'])for(const seed of reps){
 const r=x.metrics.final.lineages.find(a=>a.role===t&&a.seed===seed)
 console.log('|'+[labels[t]+'/'+seed,...[r.firstAscensionAt,...r.transitions.map(t=>t[1]),r.worldMs].map(n=>fmt(n/3600000)),fmt(r.activeMs/60000)].join('|')+'|')
}
const crossing=pairs.filter(p=>p.id.startsWith('cohort-alternating-'))
console.log('\n长、短回访交替的 '+crossing.length+' 个新档到八日预算或先行飞升为止：'+crossing.map(p=>{const seed=p.id.split('-').at(-1),r=p.final;return seed+' 号，'+names[r.stage[1]]+'、'+r.floor+' 层、前台 '+fmt(r.activeMs/60000)+' 分钟'}).join('；')+'。\n')
console.log('## 同种、同一天、同 15 分钟前台\n')
console.log('|种子|路线|有效局/总局|实有器物种类|灵石|蚀骨毒藤|岁月凝露|')
console.log('|---:|---|---:|---:|---:|---:|---:|')
for(const seed of reps)for(const t of ['manual','idle','alternating']){
 const r=x.metrics.final.triads.find(a=>a.seed===seed&&a.role===t)
 console.log('|'+[seed,labels[t],r.drops.join('/'),r.wallet.gear,r.wallet.stones,r.walletByItem['herb:corrosive_vine']??0,fmt(r.walletByItem.timeDew??0)].join('|')+'|')
}
console.log('\n每个种子的三条路线均从锁妖塔第一层的同一份 V21 与随机位置分出；不把有意静观的前台秒数算作出招次数。17、42、73 的开局 V21 与随机位置彼此不同，而表中这些早期确定供给恰好相同，并非重复计同一个世界。这里的 15 分钟是相同的可支配前台窗口。逐项检查真实 V21 的丹、草、存币和岁华匣，三个种子都能找到手动多于挂机、同时也有挂机多于手动的资源；不是从显示总价挑一种权重拼成分数。不能外推为所有策略、所有日期的必然结果。')
