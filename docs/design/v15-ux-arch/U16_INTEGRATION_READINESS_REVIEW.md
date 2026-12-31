# Round 1.6｜独立合拢 readiness 交叉审：C3/C4/C5 ↔ U1–U6

**裁决：可以接线，不能签生产验收。** 核校固定 Dot1 `75d20056dd02ad269729336f8475342de2c3379c`（src树 `93fc5a7866a4a99546632b511add0e28b537b74e` 与 V15/base 相同），Dot2 前一波交付 `69732234bb686d26cdbc4a64a92b1c3a194ed603` 与当前文档候选。E/C 最新 SHA 与 U5 第七节一致；查源码不用 M1 的行号覆盖基座。只读生产，未改游戏/别线，也没有用未实现的功能伪造绿灯。

## 1. 机器联表结果

逐项读取 Dot1 三个固定 JSON（`git show 75d20056dd02ad269729336f8475342de2c3379c:docs/design/v15-combat/<file>`），核对合同 §4.2、C3时窗、C4每层、C5音画，再核对当前两份U16机读表。结论：
- C3 8个独立 window；C5 8 cue；C4 48个唯一楼层、48 unique diagnosisKey；Q1–8各6次；全部 48 行的 domain/slot算式、题 ID、窗口与cue、telegraphTicks/windowTicks/closeOffsetTicks/firstTellTick≥120 同表一致；不以角色或 boss 名推断题型。
- 下表每个列出的 floor 索引到同一 WIN/AV 行，**48/48全等**；C5 和 C3 每个 open/close/window/telegraph 也全等，U16两张表的48行和8行关键字段与固定源一致。24个有效声音名各属其题的三状态，不是24个新方法。

| Q / C3 / C5 / U3诊断 | 相对刻闭开窗 | 关位 |
|---|---|---|
| Q1 WIN_Q1 AV_Q1 01 | [72,192) | 15,115,195,295,380,515 |
| Q2 WIN_Q2 AV_Q2 02 | [80,176) | 30,165,300,330,415,580 |
| Q3 WIN_Q3 AV_Q3 03 | [84,192) | 45,250,280,365,495,550 |
| Q4 WIN_Q4 AV_Q4 04 | [72,168) | 65,100,180,345,450,565 |
| Q5 WIN_Q5 AV_Q5 05 | [96,240) | 95,230,315,445,480,600 |
| Q6 WIN_Q6 AV_Q6 06 | [72,168) | 145,200,265,395,500,530 |
| Q7 WIN_Q7 AV_Q7 07 | [64,148) | 80,150,215,350,430,595 |
| Q8 WIN_Q8 AV_Q8 08 | [60,132) | 50,130,245,400,465,545 |

F195/F395/F595仅客座演武，不生成额外层或新首领奖。U3剩余09/10/11/12是实付灵石/器魄缺口、实道压、已对照双方皆败的分流，不作为新题或新增邀约。逐关 diagnosisKey 与文本是候选建议，不能只凭题ID决定实际败因。

**复查命令纲要**（不执行外线代码）：
```py
# Python3 / 仓库根，从固定 git object 读取资料
import subprocess as sp,json,re,collections
D='75d20056dd02ad269729336f8475342de2c3379c'
load=lambda f:json.loads(sp.check_output(['git','show',D+':docs/design/v15-combat/'+f]))
a,b,c=map(load,['c3-interactive-windows.json','c4-48-exams-and-fixes.json','c5-audiovisual-lexicon.json'])
ws={x['examId']:x for x in a['windows']}
vs={x['examId']:x for x in c['cues']}
assert set(ws)==set(vs)=={f'Q{i}' for i in range(1,9)}
for k,w in ws.items():
 v=vs[k]
 assert w['windowId']==v['windowId'] and w['visualCueRef']==v['cueId']
 assert all(w[p]==v[p] for p in ['openTick','closeTick','telegraphTicks','windowTicks'])
x=b['exams']; assert len(x)==len({r['floor'] for r in x})==len({r['diagnosisKey'] for r in x})==48
assert all(n==6 for n in collections.Counter(r['questionId'] for r in x).values())
for r in x:
 w,v=ws[r['questionId']],vs[r['questionId']];t=r['timing']
 assert r['floor']==(r['domain']-1)*50+r['slot']
 assert (r['windowId'],r['cueId'])==(w['windowId'],v['cueId'])
 assert (t['telegraphTicks'],t['windowTicks'],t['closeOffsetTicks'])==(w['telegraphTicks'],w['windowTicks'],w['closeTick'])
 assert t['firstTellTick']>=120
# u16-q-copy-map.json 的 exams 与 u16-av-wiring.json 的 floorJoins：
# 逐行比较公共键，另对 questions/rows 的窗口、cue及真实accepted事件键比 C5；
# 对照合同 §4.2 的 Fxxx · Qn；不是只看列表长度。
```

## 2. 实查来源、跨域口径与不变量

| 交接组 | 本轮独立核对 | 结论和不可替代的生产门禁 |
|---|---|---|
| Dot1 C3–C5 | C3 sourceRefs（9路径）、C4 actorCatalog、C5 references（13路径）的67个符号逐个经固定 D SHA `git show` 搜索存在；不是看文档自称。 | 符号存在不等于新行为实现。实际入口 `src/engine/towerInk/index.ts:27-28`、`src/components/towerInk/view.ts:11-27`、`src/components/towerInk/score.ts:64-85`、`src/audio/inkSynth.ts:211-212`。120Hz、绘图、音响可复用，新的题导演和权威事件仍未实证。 |
| U1 | 当前资源表40唯一ID，与历史逐ID名称/分类一致；141组 src/sources 行范围验证，逐字证据未变。 | C5短印/响应钉是局内 HUD，不进入3钱包+1缺口；不引入第41钱、不扣药或发奖。仍需真实物权全路径。 |
| U2 | 5游乐场、2熟务；旧首领原90%批扫授权，与战中8题不同。 | 试演不能新增每日课、强制首证或自动扫荡。已有跨世借物/旧迹不证明托管资格；手动选择合法路径不可因未亲证锁死。 |
| U3、U16 | 43原权限与真实ID相合；45组机器表来源有效；6/23/10/4；Q1–Q8对U3-01..08，四非战诊断独立。 | C5不是第7邀请，不抢动作、不用倒数制造常驻焦虑。无观察不足时不编“你手慢”；Q5两相重复和Q8在途单独保护。 |
| U4 | 清理清单283组源行范围有效，V22仍是未来硬切。 | 不删音响/恢复/真实战斗路径；禁止复辟旧迁移。E 仍21、C票据/试演未证明上线；整合者严格校验，不手改档版本。 |
| U6 | 5/15/45分钟3/4/6入口、10/18/34输入硬上限；8题响应不是被逼日课。 | 原型测试与真玩法分开；若托管不能稳过且被迫手操，输入回到必做预算；剧本不可消除真实用户的选择或反复回程。 |

行范围检查从 U1/U3/U4 JSON 递归抽取 `src/...:start-end`，验证文件存在和闭区间正整数不越尾；U1 的 at+line 字面证据对原行去首尾空白后逐项比较，未见不匹配。没有将静态符号命中误称为代码路径全覆盖。

## 3. 经实查的接线阻断与意见

| 优先级 | 证据 | 接线条件 |
|---|---|---|
| 阻断 | C M1尚未见生产 rootEventID/Observation/独立practice；E版本21，云 envelope/真器/商册硬编码见U5/U15。 | 合拢后首先生成合法22并 roundtrip，全部真奖/试演对照、真正0蛊及后件；不接受生成演示日志代替运行。 |
| 阻断 | 原 C5 说明开场无声且未获手势/后台无声，不补播。B `src/audio/inkSynth.ts:194-197` 现有 fade/pending，179–181 后续可能补音。 | Wave3 必须给题窗短声音专用丢弃策略，不改已定业务或新开第二混音器；声出入事件非自动“已命中”；与静音同终局。 |
| 待配对 | U16 接线文案的概念字段 rendererFrames/audioDispatch/inputIntents 曾与脚本实际 frames/audio/intents 名字不同，已同步 QA 和视听作者按精确脚本字段统一；概念不作第二套协议。 | 验证 trace JSON 结构唯一，生产只读投影。不要使播放器宣称真实体感通过。 |
| 验收闸 | QA严格生产读取真实V22主卷、同源 SHA/哈希、真实 trace 权威标；覆盖8真题及Q4/Q8静音迟到、auto合法见脚本实际检查。 | 缺任一必须 nonzero；验证器自测不是运行时验收。UI不生成测试成功事件。 |

**独立运行负例**：`node --check docs/design/v15-ux-arch/wave3-playwright-qa.mjs` 退出0；`node docs/design/v15-ux-arch/wave3-playwright-qa.mjs --mode strict` 无物理夹具，确实退出1、错误 `strict requires generated V22 manifest (see checklist)`，当时临时报告 `/tmp/v15-wave3-qa-4nn5j5/report.json`（云重连可能清除；可独立复跑）。未开真实玩家页面或存档。这是拒绝路径的真证据，不是首次整合通过。

交 Antigravity：按 U5 五分钟替换卡更新活文档说明；然后以真实 E/C 合拢 SHA 替换本页检查对象，逐个跑 U16 + U6 的生产 strict、查真实日志与重放、两端与普通/减动，确认免费练习始终零账。此前 **ready for wiring ≠ ready for release**。
