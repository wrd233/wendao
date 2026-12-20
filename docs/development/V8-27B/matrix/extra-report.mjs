// Derived from native measurements. No fixture generation, RNG or extra paid rewards here.
import {join,resolve} from 'node:path'
import {writeFileSync} from 'node:fs'
import {records} from './verify.mjs'
import {json,dump} from './runtime.mjs'
const out=resolve(process.argv.at(-1)),m=records(out),group=new Map,tot={}
for(const a of m.values()){const [f,s,t,p,r]=a.k.split('/');for(const arm of a.rows){const k=[f,s,t,r,arm.arm].join('/');const b=group.get(k)??{};b[p]=arm;group.set(k,b)}}
for(const [l,r] of [['entrusted','read'],['entrusted','blind'],['read','blind'],['stand','none']]){
 const v={n:0,up:0,down:0,same:0};for(const p of group.values()){const a=p[l],b=p[r];v.n++;if(a.reason==='won'&&b.reason!=='won')v.up++;else if(a.reason!=='won'&&b.reason==='won')v.down++;else v.same++}tot[l+':'+r]=v
}
const cue=json(join(out,'cue-handoff','summary.json')),strong=json(join(out,'occupied-grid','summary.json')),src=json(join(out,'occupied-seat','source-checks.json'))
const extra={fixedControlPairs:tot,cueFollowup:cue,strongerComparator:strong,matchFromIntermediate:src.equalNativeOpenings}
const n=(f)=>({venom_gourd:'毒葫芦',earth_seal:'地印',jiuxiao_armor:'雷甲',water_mirror:'水镜'}[f]);const lines=[]
lines.push('## 对默认托管和空副槽的主动反证','')
const R=tot['entrusted:read'],B=tot['entrusted:blind'];lines.push('在同一装备、层、阶段和种子下，托管与预注册的“读势”对拍 '+R.n+' 组：托管独胜 '+R.up+'，读势独胜 '+R.down+'。与盲动对拍，托管独胜 '+B.up+'，盲动独胜 '+B.down+'。预注册读势会长时间接管，不能由这个失败的操作者推出“懂机制必胜”或“玩家不该接手”。','')
lines.push('独立追加：只在屏幕上已出现的白警示或近身来弹时短暂接手，18/34刻后还给托管。七家成型段、六个预定留出层、两个种子、五个选择，共 '+cue.total+' 场与正式托管同开局：短接手独胜 '+cue.up+'、托管独胜 '+cue.down+'、同胜负 '+cue.same+'；逐击流不同 '+cue.changed+'。不将这批结果倒灌主矩阵，也不把自动本就能赢的局记为操作收益。','')
const rescued=cue.examples.find(e=>e.outcome==='up');if(rescued)lines.push('具体的例外：'+rescued.k+'／'+rescued.arm+'。第一次可见蓄势警示在 '+rescued.firstCue.t+' 刻，距出招 '+rescued.firstCue.delta+' 刻，短接手护身后交回。纯托管 '+rescued.auto[1]+' 刻战死；执行整条短接手策略 '+rescued.practice[1]+' 刻过关，余命 '+rescued.practice[2]+'。不可从整条操作带推断第一次护身单独就会翻盘。','')
lines.push('四个副槽家族另造真正的强旧臂：普通同槽实物已经装备，老竹再实付48/4学习代表手。先独立三臂实战864场，432/432个由旧物真实换下去的开局与核心矩阵终装逐字段相同。六个留出层的站定/原读势比较没有一次胜负翻转，但逐击流并不等同。为避免手法或敌人取样掩盖机会，再扩到原22层、全部五策略和全部三阶段：原先288个强旧臂无需伪装新实战；另外实测 '+strong.additionalMeasuredBorrow+' 个强旧臂、核准 '+strong.directSetupIdentities+' 个等效开局，形成 '+strong.pairComparisons+' 个逐对比较。表中为直戴单独胜 / 同槽旧装+借招单独胜。','')
lines.push('|器物|全体异一|全体异二|留出异一|留出异二|每种全体/留出分母|','|---|---:|---:|---:|---:|---:|')
for(const [f,v] of Object.entries(strong.facts)){const show=(k)=>v[k].up+'/'+v[k].down;lines.push('|'+[n(f),show('all:facet1'),show('all:facet2'),show('hold:facet1'),show('hold:facet2'),v['all:facet1'].n+'/'+v['hold:facet1'].n].join('|')+'|')}
lines.push('','判断替换时优先看这一强对照，不把药葫芦或护甲天然多占一个本来空着的席位，误判为异物机制独有的价值。所有数字是该组条件下的观测，不是自然掉率。')
if(process.argv.includes('--write-summary')){dump(join(out,'extra-stats.json'),extra);writeFileSync(join(out,'EXTRA.md'),lines.join('\n')+'\n')}
console.log(lines.join('\n'))
