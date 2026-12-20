"""Render readable tables directly from independently recomputed disk evidence."""
import json,sys
from pathlib import Path
m=json.loads(Path(sys.argv[1]).read_text());out=Path(sys.argv[2]);lines=[]
names={'main':'主路','hunter':'专猎','wander':'随缘','idle':'挂机'}
def say(s=''):lines.append(s)
def fmt(x,n=2):return ('%.*f'%(n,x)).rstrip('0').rstrip('.') if n else str(round(x))
def q(z,unit=1,n=2):return ' / '.join('未达' if z[k] is None else fmt(z[k]/unit,n) for k in ('p10','p50','p90'))
def percent(x):return fmt(100*x,1)+'%' if x is not None else '无发行'
def gb(v,k):return m['versions'][v]['strategies'][k]
def table(cols):say('|'+cols+'|');say('|'+('|'.join('---' for _ in cols.split('|')))+'|')
say('# 两小时与三十日：同世界、四种真实操作预算');say()
say('每版 128 个原生世界 × 4 策略 × 2 小时，加 32 个世界 × 4 策略 × 30 日；两版共 1,280 条正式存档生成的路线，留 1,280 个完整分日 V21。不是现实留存研究。按全分母报告 P10 / P50 / P90，超出时限的分位数记「未达」。[方法与重跑](README.md) · [机器摘要](sealed/metrics.json) · [逐世界事实](sealed/world-facts.json.gz)。');say()
say('## 第一次筑基、第一次真物与二世');say()
table('两小时策略|版本|筑基 分|首件有用新物的同敌试演 分|主动投入 分|20分钟已获新物|实物 / 同世同种重复 / 最高异相')
for k,n in names.items():
 for v,t in [('base','冻结'),('candidate','28A')]:
  a=gb(v,'short')[k];g=a['ms'];s=a['signed'];say(f"|{n}|{t}|{q(g['foundation'],60000)}|{q(g['firstUseful'],60000)}|{q(g['active'],60000)}|{a['early'][2]['atLeastOneBody']}/{a['n']}|{s['awards']} / {s['dupe']} / {s['highest']}|")
say();table('三十日策略|版本|实飞 / 入二世 / 分母|首飞 游戏日|上界胜后实入第二世 游戏日|主动投入 分|签收塔战＋寻宝战')
for k,n in names.items():
 for v,t in [('base','冻结'),('candidate','28A')]:
  a=gb(v,'long')[k];g=a['ms'];s=a['signed'];say(f"|{n}|{t}|{g['asc']['observed']} / {g['second']['observed']} / {a['n']}|{q(g['asc'],86400000)}|{q(g['second'],86400000)}|{q(g['active'],60000)}|{s['fights']}＋{s['hunts']}|")
say();say('主路同种子两版中位破境（毫秒）：')
for key,n in [('firstMajor','初入境'),('foundation','筑基'),('realm4','境4'),('realm6','境6'),('realm10','境10'),('asc','飞升')]:
 a=gb('base','long')['main']['ms'][key]['p50'];b=gb('candidate','long')['main']['ms'][key]['p50'];say(f'- {n}：{a:,} → {b:,}（{percent(b/a-1)}）。')
say('首件有用按已确实归属、同敌同补给试演更快或优于败局计算，并非所有玩家都已确认换装。主动投入是战斗/仪式/决策模型占用的游戏时间，不是人的思考速度。二世已主动返回并再战一层；随后按既定偏好维持，不推断第二次飞升。')
say();say('## 绕路、重复和最差尾部');say()
table('三十日策略|版本|六类实际发行数（塔/原工坊）|任一异相 / 最高相|同世同种重复率|连续普通 P10/P50/P90|最差5%（种子:连续普通/总发行）|未得最高相 / 分母')
for k,n in names.items():
 for v,t in [('base','冻结'),('candidate','28A')]:
  a=gb(v,'long')[k];s=a['signed'];d=a['dry'];worst='；'.join(f'{x[0]}:{x[1]}/{x[2]}' for x in d['worst5pct']);say(f"|{n}|{t}|{s['awards']}（{s['tower']}/{s['smith']}）|{s['rare']} / {s['highest']}|{percent(a['perLifeSpeciesRepeatFraction'])}|{q(d['maxConsecutiveOrdinary'],1,0)}|{worst}|{d['noHighestYet']}/{a['n']}|")
say();say('候选三类遭遇：进场 / 战胜 / 对应药材库存总净差（含普通收益与使用，不把全部药材归功于新机制）。')
for k,n in names.items():
 f=gb('candidate','long')[k]['newSource'];say('- '+n+'：'+('；'.join(f'{src} {x[0]}/{x[1]}/{x[2]:+}' for src,x in f.items()) if f else '三类均为零，世界主路仍然可走。'))
say();say('原型研究第一次误向旧控制器索要28场的“本次战后票”，把旧控制器无票错计为无材料。17号曾仅记到4物。修正后两版均走真实既有原工坊：原料、真报价和破境储备都满足才下单，重复提交只读先前回执。此候选在35层胜后扣40石和1腐藤见到第五件，40层败后不能用该战造物；冻结同种子两次锻成共六件。旧偏差不计入验收。');say()
table('额外预留反事实 世界/长度|获物：冻结旧路 / 候选拒绝新 / 候选接受新|付费锻 三臂|候选拒绝时是否复现冻结实际经济及战果指纹')
for x in m['decline']:say(f"|{x['seed']} / {x['kind']}|{' / '.join(map(str,x['originals']))}|{' / '.join(map(str,x['paid']))}|{'是' if x['identicalToBaseEvents'] else '否'}|")
say('这六个是同一世界的分支，不是新增独立样本。付费工坊、稳定材料、重新找回实物、遇见可打对手是不同目标；优先所有新提示未必最快刷出最高相。最高相连空、尚未得相和零实物遭遇分别保留在 metrics 的 dry 字段。');say()
say('## 世界指纹与再战成本');say();table('短程策略|版本|地脉世界 / 实际全事件指纹 / 不含出生种子时间与地脉的战果经济指纹|保留世界|同策略基线→候选配对筑基差 秒')
for k,n in names.items():
 for v,t in [('base','冻结'),('candidate','28A')]:
  a=gb(v,'short')[k];z=m['pair']['short'][k]['deltaFoundationMs'];say(f"|{n}|{t}|{a['distinctWorld']} / {a['distinctEvents']} / {a['distinctSeedlessEvents']}|{a['holdout']['n']}|{q(z,1000)}|")
say('短程出生地脉均独立，若除去种子/时钟后战果汇合，按实际重复率报告，不充作128份互异战术。')
say();table('候选三十日|个人塔战累计败局|同世同敌同层有重试 / 其中再胜|自己选择的间隔 秒|其他主动时间 秒|入场石')
for k,n in names.items():
 a=gb('candidate','long')[k];r=a['reversalsOnRetriedFloor'];say(f"|{n}|{a['signed']['fails']}|{r['observed']} / {r['wins']}|{q(r['chosenWaitMs'],1000)}|{q(r['otherActiveMs'],1000)}|{q(r['launchStones'],1,0)}|")
z=m['versions']['candidate']['profiles'];r=z['retry'];u=z['firstUse'];say();say(f"真实 F{r['retry']['floor']} 失败后原存档即时再签：{r['waitMs']} ms、{r['entryStone']} 石、用药 {r['usedPills']}。原敌指纹相同，又在 {r['retry']['ticks']} 刻（{r['retry']['ms']/1000:.2f} 秒）败北。可重试不等于能翻盘。另取 F{u['floor']} 真存档，{u['earnedMs']/60000:.2f} 分钟观察到新物 {u['id']}：分别确认保留或穿戴，正式结算 {u['actual'][0]['real'][1]} → {u['actual'][1]['real'][1]} 刻，仍都是胜局。只有穿戴一臂真实使用 +1。")
say();say('## 一段或分段归来');say();table('同一第1日真档|有效秒 / 溢出秒|净石|净草|扫荡|手动 / 托管最高|下一步')
for row in z['ret']:
 w=row['windows'];l=w[-1];say(f"|{row['label']}|{sum(i['effectiveSec'] for i in w)} / {sum(i['overflowSec'] for i in w)}|{sum(i['delta']['stones'] for i in w):,}|{sum(i['delta']['herbs'] for i in w):,}|{sum(i['delta']['sweeps'] for i in w)}|{l['manualFloor']} / {l['autofloor']}|{l['receipt']['action']}|")
for k,n in [('fresh','全新未操作'),('earned','第1日自然成长档')]:
 w=z['passive'][k];say(f"- {n}，30天无人在线：有效 {w['effectiveSec']} 秒，溢出 {w['overflowSec']} 秒，托管/手动最高 {w['autofloor']}/{w['manualFloor']}，下一步 {w['receipt']['action']}；无绑定、处置、炼雷、手动首领或代破境。")
say('旧版0/64不是64人永久卡死：原八日协议终日前最后一次动作是第7天，第8天只结账。我们从旧生产提交重演17号自然/专猎，两份 V21 都停 8.1，就绪；各另开一份，亲手一次即8.2，不能事后记作在期限内飞升。其余62条为原验收分母，不声称本次重演。新源的自然第7日7.1再放两天仍7.1，自己点才7.2。整段首飞与二世的量另表。')
say();say('正式前端与玩家文案均未改动；C 可读取 after/next 事实而不重算。回执打开只处理账，关闭后再给个人行动。三线组合、所有真人自由选择的最优解及超过30日的长尾均不在这份独立证据的证明范围。')
out.write_text('\n'.join(lines)+'\n')
