/** Reads independent --check rows, never rolls or awards an item. Redirect stdout to an external report. */
import assert from 'node:assert/strict'
import {readFile,readdir} from 'node:fs/promises'
import {join} from 'node:path'
import {discovery,holdout,policies} from './campaign.mjs'
const [, ,summaryPath,branchesDir,frontierDir]=process.argv;assert(summaryPath)
const result=JSON.parse(await readFile(summaryPath,'utf8')),rows=result.rows
assert(rows.length===96&&result.mode==='full-V21-and-native-combat-replay','all predeclared rows required')
const title={keep:'守旧',try:'见异就试',directed:'定向',mixed:'混合'}
const count=(a,key)=>a.reduce((n,x)=>n+Number(x[key]??0),0),sumfield=(a,k,field)=>a.reduce((n,x)=>n+(x[k]?.[field]??0),0)
const pct=(n,d)=>d?(100*n/d).toFixed(1)+'%':'不适用',dec=n=>Number(n.toFixed(4))
const policyTable=xs=>{const a=['|策略|路线|两世以上|自然实物/异相|真付炉/留存异相|好试演/全部可试|兑现改善/选后精确重现|每千游戏小时好试演|终点老剑实体/含找回权/占槽|观测库存峰值|','|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|']
 for(const k of policies){const b=xs.filter(x=>x.policy===k),v=key=>count(b,key);a.push('|'+[title[k],b.length,b.filter(x=>x.life>=2).length,v('freshGains')+'/'+v('naturalMarks'),v('paidSmiths')+'/'+v('forgedMarks'),v('positivePreviews')+'/'+v('trials'),v('actualImproved')+'/'+v('actualRealizedChoices'),dec(1000*v('positivePreviews')/(b.length*720)),v('oldRetainedBody')+'/'+v('oldRetainedEntitlement')+'/'+v('oldSeatIncludingProjection'),Math.max(...b.map(x=>x.inventoryPeak))].join('|')+'|')}return a.join('\n')}
const samples=[...rows].sort((a,b)=>b.maxUsefulGapHours-a.maxUsefulGapHours||b.maxNovelGapHours-a.maxNovelGapHours||a.seed-b.seed)
const bad=samples.find(x=>x.positivePreviews===0)??samples[0],use=[...rows].filter(x=>x.actualImproved>0).sort((a,b)=>a.seed-b.seed||a.policy.localeCompare(b.policy))[0]
const print=s=>console.log(s)
print('# 三十日自然线：观察到的好东西、没发生的奇迹\n')
print('24 个预登记起点，每个各走四种决策；共 96 条、2,880 策略日、69,120 策略小时。逐条从零建档、精确走到 2,592,000 秒，保存真实获得与持久付款、原物前后档、正式战斗输入与结算。四策略是同一随机世界的配对，不是四次独立抽奖。以下轮回与收益均不含附加反事实。')
print('\n## 全部\n\n'+policyTable(rows))
print('\n发现组 16 个世界，留出组 8 个世界；无筛选地分别重算。三十日共 '+count(rows,'fights')+' 场 Store 真实发动与结算，'+count(rows,'won')+' 胜；'+count(rows,'saves')+' 份去重（路线内）V21 存档经过本版读取器。不同地形签名 '+result.aggregate.distinctTerrain+'，不同世界键 '+result.aggregate.worlds+'。分布模型的一万条不混入此处。')
for(const [group,seeds] of [['发现组',discovery],['留出组',holdout]])print('\n### '+group+'\n\n'+policyTable(rows.filter(x=>seeds.includes(x.seed))))
print('\n## 代价、稀缺程度与负面结果\n')
for(const k of policies){const b=rows.filter(x=>x.policy===k),herbs={};for(const x of b)for(const [name,amount] of Object.entries(x.forgeWallet))if(name.startsWith('herb:'))herbs[name.slice(5)]=(herbs[name.slice(5)]??0)+amount
 print('* '+title[k]+'：养成与制器等确认动作实际花 '+sumfield(b,'wallet','stones')+' 灵石、'+sumfield(b,'wallet','essence')+' 器魄；其中百炼 '+sumfield(b,'forgeWallet','stones')+' 灵石，实耗药材 '+(Object.entries(herbs).map(([k,n])=>k+' '+n).join('、')||'0')+'。'+b.filter(x=>x.positivePreviews===0).length+'/'+b.length+' 条没有任何达到口径的好试演；最长“未再见新组合” '+Math.max(...b.map(x=>x.maxNovelGapHours)).toFixed(2)+' 小时，最长“未观察到更佳试演” '+Math.max(...b.map(x=>x.maxUsefulGapHours)).toFixed(2)+' 小时。')}
print('\n“好试演”是一种当时可直接穿戴的新组合在原敌／原输入下改善结果且改变命中轨迹，不等于稀有件一概更好；预览从不算玩家已换装。这是整套换装的结果（含物种、原培养与槽位变化），不能单凭此表宣称收益由异相单独造成；真正的异相归因需对照本版战斗消融。所有可合法试演中：由败转胜 '+count(rows,'winUp')+'、由胜转败 '+count(rows,'winDown')+'、较差 '+count(rows,'worsened')+'、命中轨迹完全相同 '+count(rows,'neutralTrace')+'。曾经看见但不能用的拒绝原因见原始表。')
print('\n负例，按“最长未发生有效试演、再按最长新组合空窗”排序，而非挑成功：'+bad.seed+' / '+title[bad.policy]+'，自然首获 '+bad.freshGains+'、百炼 '+bad.paidSmiths+'、好试演 '+bad.positivePreviews+'，最长有效空窗 '+bad.maxUsefulGapHours+' 小时，老剑终态 '+bad.oldState+'。'+(use?'正例取有实战兑现的最小种子：'+use.seed+' / '+title[use.policy]+'，同敌被正式重现 '+use.actualRealizedChoices+' 次，确认有改善 '+use.actualImproved+' 次。':'未见任何可证实的实战换装改善。'))
const bySpecies={};for(const x of rows)for(const [k,v] of Object.entries(x.speciesObserved)){const a=bySpecies[k]??={n:0,mark1:0,mark2:0};a.n+=v.actualOriginals;a.mark1+=v.mark1;a.mark2+=v.mark2}
print('\n|原生物种|实战入库本体|异相一|异相二|已标异相比例（配对描述）|\n|---|---:|---:|---:|---:|')
for(const [k,v] of Object.entries(bySpecies))print('|'+[k,v.n,v.mark1,v.mark2,pct(v.mark1+v.mark2,v.n)].join('|')+'|')
print('\n## 取舍和边界\n\n实际获得六种塔源需先打到相应前沿，已经持有同种的重复挑战不当作新抽样。回访采用 12 小时，四策略都在第三十一层之前主动关闭自动推进；全放置玩家不会有相同首获覆盖。这是游戏时间，不是 30 天真人在线观察。未上手、槽位未开、同名非同体、飞升后仅为虚影均不包装成实际收益。高频百炼的消耗、背包占用与空窗是策略代价，不是新增日课。')
if(branchesDir){const ls=await readdir(branchesDir),data=[];for(const seed of [...discovery,...holdout]){const f=seed+'-keep.json';assert(ls.includes(f));data.push(JSON.parse(await readFile(join(branchesDir,f),'utf8')))}
 const tests=data.flatMap(x=>x.study.cases??[]),matched=tests.filter(x=>x.digest),bought=data.filter(x=>x.recapture.status==='exact-uid-returned')
 print('\n### 独立重开守旧档：想找回老剑或想借一手时\n\n24 份真实守旧主档各自另开分叉：'+matched.length+' 场保存前后正式结算；'+matched.filter(x=>x.arm==='borrow').length+' 次实付 48/4 的分支比较（每个分支各自从同一原档开始，不合计为玩家日常支出）。'+bought.length+'/24 份最终在最多三次十连内用实际余额找回同 UID 老剑；找回者实付 '+[...new Set(bought.map(x=>x.recapture.rolls.reduce((n,r)=>n+r.paid,0)))].sort((a,b)=>a-b).join('、')+' 灵石。市场随机输入预登记但不声称和主路尚未发生的下一抽相同。')}
if(frontierDir){
 const pairs=[];for(const seed of [...discovery,...holdout]){const x=JSON.parse(await readFile(join(frontierDir,seed+'-keep','comparison.json'),'utf8'));assert(x.priorSteward.seed===seed&&x.activeFrontier.seed===seed&&x.priorSteward.world===x.activeFrontier.world);pairs.push(x)}
 const bucket=x=>Object.entries(x.reduce((a,k)=>(a[k]=(a[k]??0)+1,a),{})).map(([n,k])=>n+' 种×'+k+' 世界').join('、')
 const sizes=(field,xs)=>xs.map(p=>new Set(p[field].sources.map(s=>s.species)).size)
 print('\n### 同一世界、相同装备策略，仅改变首小时前沿习惯\n\n24 个守旧种子在第一小时旧操作（早开托管、前台目标 20）实际取得的塔源：'+bucket(sizes('priorSteward',pairs))+'；主动保住前沿到 31 的真实塔源：'+bucket(sizes('activeFrontier',pairs))+'。仅 8 个留出世界中分别是 '+bucket(sizes('priorSteward',pairs.filter(p=>holdout.includes(p.activeFrontier.seed))))+' 与 '+bucket(sizes('activeFrontier',pairs.filter(p=>holdout.includes(p.activeFrontier.seed))))+'。这是两组预先明说的动作差异，不是调高掉率，也不单独识别“是否开托管”这一参数的因果效应。凡第一小时后才取得的水镜一律不算。')
}
print('\n复算源模块指纹：\x60'+result.closureHash+'\x60（'+result.sourceModules+' 个实际生产依赖）。单条 \x60run27.json\x60 内四份原始文件的字节与 SHA-256 可独立复核。')
