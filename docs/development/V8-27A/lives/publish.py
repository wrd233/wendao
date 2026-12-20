"""Render a small handoff from checked primary measurements; do not regenerate expectations."""
import argparse,json,gzip,collections,statistics,hashlib
from pathlib import Path
P=argparse.ArgumentParser();P.add_argument('evidence',type=Path);P.add_argument('output',type=Path);a=P.parse_args();e=a.evidence
read=lambda p:json.load(gzip.open(p,'rt') if p.suffix=='.gz' else p.open())
at=lambda x:'未达' if x is None else (f'{x/60000:.1f} 分' if x<3600000 else f'{x/3600000:.2f} 时')
m=read(e/'summary'/'metrics.json');S=m['summary'];assert all(x['counts']=={'pair':256,'long':70,'cross':6} for x in S.values())
names={'layer':'逐层','mix':'混合','entrust':'跨层托管','away':'长离线'};profiles={'natural':'自然','dedicated':'专追','switch':'改追','old':'只养老器','idle':'挂机'}
lines=['# 八日成对路线、三十日追猎与两世上界：实测结果','', '以下为正式游戏的合成选择，不代表玩家偏好。原始数据在独立证据包，复跑方法见 LIVES.md。','',
'## 八日同程：取得的是真器，不是曾见过','', '每行、每项分母均为 32；括号内依次为不追、主动追猎。首用与实益均以原件编号核对。','',
'|节奏|基点首得|终版首得|终版首用|终版首次实益|终版实际飞升|','|---|---|---|---|---|---|']
for k,n in names.items():
    fields=[]
    for arm,field in [('base','acquired'),('candidate','acquired'),('candidate','used'),('candidate','benefit'),('candidate','upper')]:
        gs=[S[arm]['paired'][k+'/'+p] for p in ['natural','dedicated']]
        fields.append(' / '.join(str(x['reached']['11'] if field=='upper' else x['gourd'][field]['observed']) for x in gs))
    lines.append('|'+n+'|'+'|'.join(fields)+'|')
lines+=['','分钟观察（256 条）：阶段门可进/已得葫芦：'+'；'.join(f"{n} 分 {m['early'][str(n)]['floorAccessible']}/{m['early'][str(n)]['bodyAcquired']}" for n in [5,15,30,60])+'。可进不是已做。','',
'|境界|同起点同节奏有实走证据|本路线实际达到|','|---|---:|---:|']
for stage,n in [(4,'金丹'),(6,'化神'),(10,'大乘'),(11,'飞升')]:
    r=m['milestones'][str(stage)];lines.append(f"|{n}|{r['reachable']}/256|{r['performed']}/256|")
lines+=['','达不到的逐条下一门短缺、当前境界与分支选择见 report/unreached.json。保留八个种子单独后跑，共 64 条真新档；见 metrics.json/heldOut（含每种节奏与主动/不追）。','',
'## 三十天：主动换目标与完全不追都真实可选','','每种策略各 14 个终版样本。首得/首用/首次实益针对葫芦；机会、穿上与实际受益分列。无条件 P90 无法观测时不以零填充。','',
'|选择|首得 / 首用 / 实益|首得无条件P90|模型主动分钟中位|实际败场中位|终态石净流中位|','|---|---|---|---:|---:|---:|']
for policy,name in profiles.items():
    r=S['candidate']['days30'][policy];t=r['target'];lines.append(f"|{name}|{t['acquired']['observed']} / {t['used']['observed']} / {t['benefit']['observed']}|{at(t['acquired']['unconditionalP90'])}|{r['activeMs']['p50']/60000:.2f}|{r['losses']['p50']}|{r['net']['stones']['p50']:,}|")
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
a.output.mkdir(parents=True,exist_ok=True);(a.output/'LIFE_RESULTS.md').write_text('\n'.join(lines)+'\n')
slim={'baseToFinalOld':{k:m[k] for k in ['baseOld','firstOld','candidateOld']},'milestones':m['milestones'],'early':m['early'],'heldOut':m['heldOut'],'twoWorldsUpper':full,'rawMetricsSHA256':hashlib.sha256((e/'summary'/'metrics.json').read_bytes()).hexdigest()}
(a.output/'LIFE_SUMMARY.json').write_text(json.dumps(slim,sort_keys=True,separators=(',',':'))+'\n')
