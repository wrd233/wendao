"""Render a small handoff from checked primary measurements; do not regenerate expectations."""
import argparse,json,gzip,collections,statistics,hashlib
from pathlib import Path
P=argparse.ArgumentParser();P.add_argument('evidence',type=Path);P.add_argument('output',type=Path);a=P.parse_args();e=a.evidence
read=lambda p:json.load(gzip.open(p,'rt') if p.suffix=='.gz' else p.open())
at=lambda x:'未达' if x is None else (f'{x/60000:.1f} 分' if x<3600000 else f'{x/3600000:.2f} 时')
m=read(e/'summary'/'metrics.json');S=m['summary'];assert all(x['counts']=={'pair':256,'long':70,'cross':6} for x in S.values())
names={'layer':'逐层','mix':'混合','entrust':'跨层托管','away':'长离线'};profiles={'natural':'自然','dedicated':'专追','switch':'改追','old':'只养老器','idle':'挂机'}
lines=['# 八日成对路线、三十日追猎与两世上界：实测结果','', '以下为正式游戏的合成选择，不代表玩家偏好。原始数据在独立证据包，复跑方法见 LIVES.md。','',
'## 八日同程：取得的是真器，不是曾见过','', '每行、每项分母均为 32；括号内依次为不追、主动追猎。首用与实益均以原件编号核对。自然、养老器路线不强迫换装；零「证实实益」不等于证明该器无用。','',
'|节奏|基点首得|终版首得|终版首用|终版首次实益|终版实际飞升|','|---|---|---|---|---|---|']
for k,n in names.items():
    fields=[]
    for arm,field in [('base','acquired'),('candidate','acquired'),('candidate','used'),('candidate','benefit'),('candidate','upper')]:
        gs=[S[arm]['paired'][k+'/'+p] for p in ['natural','dedicated']]
        fields.append(' / '.join(str(x['reached']['11'] if field=='upper' else x['gourd'][field]['observed']) for x in gs))
    lines.append('|'+n+'|'+'|'.join(fields)+'|')
lines+=['','分钟观察（256 条）：阶段门可进/已得葫芦：'+'；'.join(f"{n} 分 {m['early'][str(n)]['floorAccessible']}/{m['early'][str(n)]['bodyAcquired']}" for n in [5,15,30,60])+'。原层可打不等于有可补资格，曾得不等于目前仍持有。','',
'|境界|同起点同节奏有实走证据|本路线实际达到|','|---|---:|---:|']
for stage,n in [(4,'金丹'),(6,'化神'),(10,'大乘'),(11,'飞升')]:
    r=m['milestones'][str(stage)];lines.append(f"|{n}|{r['reachable']}/256|{r['performed']}/256|")
lines+=['','达不到的逐条下一门短缺、当前境界与分支选择见 report/unreached.json。保留八个种子单独后跑，共 64 条真新档；见 metrics.json/heldOut（含每种节奏与主动/不追）。','',
'## 三十天：主动换目标与完全不追都真实可选','','每种策略各 14 个终版样本。首得/首用/首次实益针对葫芦；机会、穿上与实际受益分列。无条件 P90 无法观测时不以零填充。','',
'|选择|首得 / 首用 / 实益|首得无条件P90|模型主动分钟中位|实际败场中位|终态石净流中位|','|---|---|---|---:|---:|---:|']
for policy,name in profiles.items():
    r=S['candidate']['days30'][policy];t=r['target'];lines.append(f"|{name}|{t['acquired']['observed']} / {t['used']['observed']} / {t['benefit']['observed']}|{at(t['acquired']['unconditionalP90'])}|{r['activeMs']['p50']/60000:.2f}|{r['losses']['p50']}|{r['net']['stones']['p50']:,}|")
lines+=['','|选择|最久等葫芦（含仍未得）|同层败后重打中位|相对自然飞升中位差|藤 / 赤参净变中位|','|---|---:|---:|---:|---:|']
for policy,name in profiles.items():
    r=S['candidate']['days30'][policy];delay=r.get('ascensionDelayVsNaturalMs',{}).get('p50',0 if policy=='natural' else None)
    hours='未能成对' if delay is None else f'{delay/3600000:+.2f} 时'
    lines.append(f"|{name}|{at(r['longestObservedDryMs'])}|{r['retries']['p50']}|{hours}|{r['net']['vines']['p50']} / {r['net']['ginseng']['p50']}|")
lines+=['','“最久等”从原层第一次可挑战算至真首得；没拿到计至第 30 天，仅是观察下界。相对飞升只比较同种子两路均实飞的配对；挂机每 24 小时回访、自然每 8 小时回访，本栏含该时间选择，不能归因为追猎按钮。行动时间为模型决策与实战耗时。','',
'### 封存种子另跑，不混入校准','',
'|保留组节奏|不追：首得 / 实益|主动：首得 / 实益|不追 / 主动实际飞升|','|---|---:|---:|---:|']
for pace,name in names.items():
    q=m['heldOut']['candidate']['byPace'][pace];n=q['natural'];v=q['dedicated'];assert n['n']==v['n']==8
    lines.append(f"|{name}（各 8）|{n['acquired']} / {n['benefit']}|{v['acquired']} / {v['benefit']}|{n['ascended']} / {v['ascended']}|")
if (e/'horizon-check.json').exists():
    snap=read(e/'horizon-check.json'); rr=[r for r in read(e/'summary'/'unreached.json') if '/away/' in r['route']]
    cells={(r['terminal']['realm'],r['terminal']['sub'],r['lastObservedVisitDay']) for r in rr}
    stop=len(set(r['route'] for r in rr))
    if cells=={(8,1,7)}:
        lines+=['',f"八日长离线的 {stop} 条路线，最后一次主动回访是第 7 天，统一停在炼虚境内的第 2 小段（8.1）；第 8 天仅结算离线，不替玩家点破境。"]
    for probe in snap:
        lines.append(f"- 17 号{'主动追猎' if probe['policy']=='dedicated' else '不追'}真档另开副本，只按一次原生破境：{probe['from'][0]}.{probe['from'][1]} → {probe['to'][0]}.{probe['to'][1]}，原生就绪 {probe['ready']}。不把这笔预算外动作记作大乘或飞升。")
if (e/'late-gates.json').exists():
    rows=read(e/'late-gates.json');t=next(x for x in rows if x['policy']=='switch');held=sum(x['held'] is not None for x in t['tracking'])
    marks=[x['eligibility'] for x in t['tracking']];v=t['tracking'][3];assert not (v.get('measured') or {}).get('acquired')
    lines+=['',f"17 号换目标者活到第 30 天，已飞升 {t['ascensions']} 次。逐一从真实终档重新点追踪，四目标当下实持 {held}；塔上四个资格依次为 {', '.join(marks)}。水镜在该条轨迹见了来源但没有实物；不因玩家曾越过原层或账上有足够钱，就把这个缺口补成免费首获。这五种月程首飞后没有主动再爬上界；不外推成全体上界玩家永久失去机会。原层以外仍可视相应物品选用合法供给。见 late-gates.json。"]
assert all(S[arm]['cross'] and len(S[arm]['cross'])==6 for arm in S)
z=S['candidate']['cross'];full=sum(i['life']==2 and i['realm']==11 and i['upper']==['upper1','upper2'] for i in z)
lines+=['','四件目标各自的首次可见、首得、实际首用、首次实益、右删失数见 metrics.json/allFour30Day；分日材料及库存见 inventory.csv。参战者飞升后仍可试图返回原层，继续或拒绝由正式资格决定。', '',
'## 跨世与重复追珍','',f"终版六种子中 **{full}/6** 从新档完成首飞、上界实胜、主动回凡、再飞和第二次上界实胜。时长 {at(min(i['time'] for i in z))} 至 {at(max(i['time'] for i in z))}；每个种子的两个上界 V21 与新世到达档均在对应 cross 子目录。",'',
'18 个旧大乘档分四路返打：基点 0/72、首笔毒葫芦 18/72、终版 72/72（72 次真实胜利全合格）。各自同战重交与重载后再胜均无第二件。', '']
if 'monthlyPaid' in m:
    for d in m['monthlyPaid']:
        lines.append(f"- {d['seed']} 号旧世界额外 30 日，{profiles.get(d['policy'],d['policy'])}：{d['paid']} 次真锻、{d['stones']} 石、{d['units']} 份原材料；重复确认未再记账。")
if 'shortestPaidPath' in m:
    c=m['shortestPaidPath'][0]['arms'];i=c['native-field'];j=c['encounter-field']
    lines+=['',f"六档同源双路压力中，17 号两路均付 {i['stoneCost']} 石、{i['unitCost']} 藤，实得 {i['bodies']} 件；原工坊零战斗，战后野锻需 {j['fightTicks']} 刻（含最后一次材料已经用尽的空战）。没有靠重试重抽/不付费的捷径，但绝不能把战后锻造称作最快的独家途径。"]
c=m['nonhunters'];lines+=['','## 忽略者与反例','',f"128 名不追猎者：{c['sameMilestones']}/128 境界时点相同，{c['sameEndValues']}/128 报告终值相同，{c['sameTerminalSave']}/128 终档字节相同。不同不等于退化：自然 17 号 30 日的独立三臂消融在仅改塔时 817 条正式观察和终档逐字节相同；完整候选首差在约第 80 小时的墨玄机真胜，保留原石并立即结算器魄，而非自动发给葫芦。对其他路径不凭这一例推广原因。","", "探针负对照：把 421 刻的正式重赛伪写成 422 刻，验证器以 benefit.real_rematch 拒绝。资深档的 30 日曲线也不代表雏档能这样做；最快合法取得途径、材料耗尽与未获稀有一并归档。"]
dd=m['nonhunters']['deltas']
lines+=['',f"逐档不追对照：终境相同 {dd['realmChange']['zero']}/128、终层相同 {dd['floorChange']['zero']}/128、败场相同 {dd['lossChange']['zero']}/128；金丹时刻 {dd['stage4DelayMs']['zero']}/128、化神时刻 {dd['stage6DelayMs']['zero']}/128 相同。两侧均飞升的 {dd['stage11DelayMs']['n']} 对，飞升时刻偏差 {dd['stage11DelayMs']['min']} 到 {dd['stage11DelayMs']['max']} 毫秒（中位 {dd['stage11DelayMs']['median']}）。终态灵石较基点 {dd['stonesChange']['min']} 到 +{dd['stonesChange']['max']}；完整数值见 nonhunters.csv。不能把不同步的原有论道奖励称作不追玩家的一概变快或变慢。"]
r0=read(e/'candidate'/'pair-17-layer-dedicated'/'row.json.gz');r1=read(e/'candidate'/'pair-17-mix-dedicated'/'row.json.gz')
for title,r in [('逐层',r0),('混合',r1)]:
    x=next(x for x in r['sourceBattles'] if x['name']=='wear-and-rematch' and x['species']=='relic_venom_gourd');assert x['same'] and x['verifiedUse']
    lines.append(f"- 17 号{title}：同敌佩上葫芦 {x['before']['ticks']} → {x['actual']['ticks']} 刻，余血 {x['before']['hp']} → {x['actual']['hp']}。有真物不代表这一场换装就能赚。")
a.output.mkdir(parents=True,exist_ok=True);(a.output/'LIFE_RESULTS.md').write_text('\n'.join(lines)+'\n')
slim={'baseToFinalOld':{k:m[k] for k in ['baseOld','firstOld','candidateOld']},'milestones':m['milestones'],'early':m['early'],'heldOut':m['heldOut'],'twoWorldsUpper':full,'rawMetricsSHA256':hashlib.sha256((e/'summary'/'metrics.json').read_bytes()).hexdigest()}
(a.output/'LIFE_SUMMARY.json').write_text(json.dumps(slim,sort_keys=True,separators=(',',':'))+'\n')
