# U16｜八题视听词与真实败局的接线交接（Wave 3）

**热区告诉玩家此刻能动什么，印章告诉玩家刚才真正发生什么，败局只讲一条有局内实证的因果。** 三种时态不得混成“点击即成功”。

源码树 `93fc5a7866a4a99546632b511add0e28b537b74e`（当前 `69732234bb686d26cdbc4a64a92b1c3a194ed603` 与 `51d7993656ea3dc5174e6cc88e0febb79cbb471f` 同树）；Dot1 只读取证 `75d20056dd02ad269729336f8475342de2c3379c` 的 `docs/design/v15-combat/c3-interactive-windows.json`、`c4-48-exams-and-fixes.json`、`c5-audiovisual-lexicon.json`。原三表 status 均为提案未实装。本页是 U3 诊断/归山、U1.5 去黑话、U1 端上视听接线的补充交接，不新增战斗参数、音色、经济和存档兼容。只支持 V22、只用 A、扫荡九成和权限不动。

## 一、逐关联表：每题 6 关 × 8 题 = 48

[机读逐关表](./u16-q-copy-map.json) 中每个出现位置有实际 C4 floor/encounterId/questionId/windowId/cueId/diagnosisKey/diagnosisText/routeIds/secondaryQuestionIds/role，不自造新首杀键。C4 questionId 等价 C3/C5 examId；诊断键只定位有条件文案，绝不能因该层题型直接显示静态败因。C4 客座 F195/F395/F595 不新增第十六王或首杀；副信号仅观察，不添加另一强制题、强制响应或双份奖励。表中原 C5 开场、前摇、开窗、确认/确实错过的结果原文逐字保留。窗口以本次真实威胁初现 t0 为锚，左含右不含，**不是**开场起始、DOM 点击或渲染时刻。开场另走 [0,120) 的 1 秒小印，不延长时窗。

|题与败局类|六处真实关|windowId/cueId|开–关刻（窗口秒，120Hz）|开场印 / 前摇 / 按钮行动 / 真确认 / 真错过|
|---|---|---|---|---|

| Q1 / U3-01 | F015、F115、F195、F295、F380、F515 | WIN_Q1 / AV_Q1 | 72–192（1.000s） | 百川合 / 等众敌入同一窄口 / 合击 / 合中三敌 / 未合中 |
| Q2 / U3-02 | F030、F165、F300、F330、F415、F580 | WIN_Q2 / AV_Q2 | 80–176（0.800s） | 断远弦 / 找露出的侧线 / 切后列 / 远诀已断 / 切线已收 |
| Q3 / U3-03 | F045、F250、F280、F365、F495、F550 | WIN_Q3 / AV_Q3 | 84–192（0.900s） | 破甲门 / 看盾的中缝 / 击缝 / 空门已开 / 盾隙已收 |
| Q4 / U3-04 | F065、F100、F180、F345、F450、F565 | WIN_Q4 / AV_Q4 | 72–168（0.800s） | 却影锋 / 等锁痕定住 / 截影 / 突袭已断 / 截影窗收 |
| Q5 / U3-05 | F095、F230、F315、F445、F480、F600 | WIN_Q5 / AV_Q5 | 96–240（1.200s） | 候两相 / 辨认这一相的亮边 / 贴隙 / 本相已中 / 本相窗收 |
| Q6 / U3-06 | F145、F200、F265、F395、F500、F530 | WIN_Q6 / AV_Q6 | 72–168（0.800s） | 拆法柱 / 认有凿痕的那一柱 / 拆柱截法 / 此处已拆 / 拆法窗收 |
| Q7 / U3-07 | F080、F150、F215、F350、F430、F595 | WIN_Q7 / AV_Q7 | 64–148（0.700s） | 断灯芯 / 看灯芯通向哪里 / 断灯 / 灯诀已止 / 断灯窗收 |
| Q8 / U3-08 | F050、F130、F245、F400、F465、F545 | WIN_Q8 / AV_Q8 | 60–132（0.600s） | 还珠入核 / 认来珠，再看核位 / 截珠返核 / 还珠触核 / 返珠窗收 |

## 二、真正发生才盖结果印

C3 权威威胁键：attemptID / waveID / phaseID / castUID / rootEventID / windowId / targetUID / partUID；合同 §3.2 Observation 字段见 `docs/contracts/V15_NUMERICAL_COMBAT_CONTRACT.md:99-131`。当前 src 没有正式 examRespond / WIN_Qn / AV_Qn / Observation 运行接口；本页新增 DOM/testid 与桥接结构一律拟议。waveID、windowId 取同一 C3 威胁上下文而非擅自扩 Observation schema。后件必须同场、同原根、同合法来路且 accepted 并满足实际作用；Q8 返核后件可以用不同目标 UID，必须证明属于该来珠。前端无权伪造观察、生成根票、核销原语、发 XP 或获奖。

1. 前摇虚线、空菱与一句提示；真实开窗双实线有缺口与行动动词。一次仅主响应钉，按 C3 选择顺序保持同根，另一个根不夺按钮；不得预存早按。
2. 本人或 Auto 真实动作满足同一后件，才盖正印一次。点击、视觉、播放成功声、时窗结束均不是证据；重绘/重播/恢复不再造根或补发成功。
3. 只有真实威胁到期，权威终点明确未响应且没有在途后件，才可用 C5 的错过结果。取消、目标早死、主动退场、转场静默撤；合法窗收但缺结果写“时机已过。”不加断叉。Q8 截弹在途用空心提示“还珠在途”，最终触核才盖章。看见头目早死等于真实胜，不等于见全考题；样本不足显示“该招尚未出现，不能判断”，不补题。
4. 战败 only：题号不是败因。用与终止有因果关系的观察、同关同阵匹配的反事实或合法实价缺口选择 U3 一条；花括号动态实取，无法取值退回“这场只记下了结局。先看最后一击。”。资源 #09 石不足、#10 器魄、#11 实际道压、#12 借势同条件仍败仍用 U3 独立条件。缺匹配观察不写必胜、缺钱或“战力不足”，报价缺失不写 0，负增益保留符号。

|题|真实观察类型及正印要求（C5）|不够格的假完成（C5）|败局门与 U3 可用一句|
|---|---|---|---|

| Q1 | exam.cluster.contact：同一原生攻击在同波、同相位实中至少三个不同活体且各有正伤，重判同一目标不计。 | 只聚拢没命中、同一目标多段，不显示合中。 | 同批带标近妖仍活、真实接触／击杀不足且与受创或超时同源。 玩家句：这波有 {n} 只近妖贴身，先绕到同一侧，再一剑穿过去。 |
| Q2 | exam.backline.cut：该后排同一仍在读条的 castUID 被合法取消。 | 打到盾、断错目标或仅改变仇恨，不记断诀。 | 同次两侧来线真实命中或远程读条未断；盾遮需实证。 玩家句：两侧弩线先后打中你，先贴近 {方位} 的弩手。若实际盾遮，则改为正面打不到后列，试从侧翼切入。 |
| Q3 | exam.shell.open：本次实际击中令盾或定力由正到零，随后进入同一目标的真实空门。 | 擦中外壳、盾量为正或旧空门仍在，不记破盾。 | 实际命中盾／定且未归零，或空门与主招错拍。 玩家句：主招的 {n} 击落在盾上，先击缝破盾，留出重招打空门。 |
| Q4 | exam.ambush.reversed：锁向后实际打中携带该 castUID 的可断活施法者真身，并确实取消同一冲袭。残影或空刃不能受理。 | 侧移避开仍可及格，不显示反制成功；受伤也不能靠落地动画推断。 | 真根落地、施术者和受击者匹配、盾或红血实减。 玩家句：影刺在 {t} 秒落到 {受击者} 身后，打掉 {h} 血；先向锁线侧闪。若仅减盾必须说盾。 |
| Q5 | exam.phase.contact：同一 phaseID 暴露侧翼有一次正向实击；一相一记，第二相单列。 | 重复第一相、未命中或零伤不显示第二相标记；不以等待时长解题。 | 两相都出现而同相重复/另一相无正伤；只有实际尾击致伤才用原U3长招。 玩家句：正招 {n} 次落在同一相，下一相露纹亮起时再打一拍。若真实长招致伤：{时段} 连吃 {n} 下长招，把下一闪留给尾击。 |
| Q6 | exam.part.denied：该 partUID 真死亡，或指定护柱者可断 castUID 真取消；显示已拆数/总柱数。 | 摸到柱只记接触；一柱破了不称全局断法，满条件方可另示全断。 | 本次 cast 的部件仍活/实际读条生效导致失败；单触不算拆。 玩家句：{部件名} 的法还没断；这次先拆它，别先打本体。 |
| Q7 | exam.lantern.cut：灯真死亡或本轮施法真取消，且这次召唤/回复没有生效。 | 杀别的幼体、先发生续命再灭灯，不画止诀。 | 续命实际增加气血或新增子体实际出生，且来源可定位。 玩家句：{灯/巢名} 又替首领回了 {h} 血，先断此源。仅出生改为又添 {n} 只小妖。 |
| Q8 | exam.return.contact：可响应窗内与真实可拦飞弹扫掠相交并核销原生根，派生返弹随后实触活动核且有正作用；按原根因果关联。 | 光束、地火、空屏、只截未到核均不记返核；飞行中只显空心待验标记。 | 真可拦弹已发且确伤本方/返核已明确落空；在途未终不算落空。 玩家句：{方位} 的来弹中了你，横着穿过缺口再出手。仅合法可化时才说化解；截弹后返核落空另说接住来珠，但没碰到核。 |

### 四组必跑负对照（玩法性质不是同一回执）

|反例|屏上说什么、不说什么|真实依据/验收|
|---|---|---|
|Q4 只有预测/残影、真实侧闪、代承、后排受创、真击活体取消|仅预警不称受刺；侧闪及格不等同截影；后排受伤不写成主角扣红血，盾扣只说盾；同 cast 的真实活体被击且取消冲袭才“突袭已断”。|C4 q4Fix 历史55次预警0主角红血扣减不是55次无威胁的因果证明。旧实现核查 `src/engine/towerInk/ecology.ts:794-810`、`src/engine/towerInk/exchange.ts:390-435`。C3 [72,168)，C4 真冲袭在 t0+168；固定根，测试原样、移出锁线、击中后排、真取消。|
|Q5 只见第一相早杀、同相重复打2次；薄青+千蛊禁区、楚度+御剑禁区、楚度且不准重复破定|早杀记录胜/未见相为样本不足；重复第一相不算第二相。实有尾击致伤可用 U3 长线模板；两相都出现且另一相未实击才推荐换相露纹。不给“缺某护道人”。|C4 q5BanCases 原表 4/3/4 路；均有无指定护道的原生低门槛路线；设计配置可达≠实战已经过。|
|Q6 摸柱、王免断、毁 1/2 柱、仅取消护柱读条|只毁一柱才“此处已拆”+实已拆1/2。仅取消施法但柱仍在，建议分支字“此处法已断”而不是宣称柱毁，待 C5 owner 对齐；取消不虚增拆柱数，不能一柱写“全断”。|按同一 cast 实部件/死亡/取消及 deadline 观察；局部及格和进阶早断标准不同。|
|Q8 空屏、地火、不可返线、截弹在途、返弹撞墙、真触核|空屏不盖章；在途不报未中；截住落空写“来珠未触核”，不退票补伤；返弹真实作用于活动核才“还珠触核”。|真实接触须 [60,132)，后件可晚于闭窗；以原根派生源归因而非粒子、声音或碰到任意目标。|

## 三、现有源码挂点及拟施工接口

|核实源码位置|拟接线，不在基线声称已经存在|守则|
|---|---|---|
| `src/components/towerInk/InkDuel.tsx:123-138,166-194,240-278,418-426`（createArena、钟、逐刻运行、现 HUD、暂停与控件）|与 U1 的拟验收口一致：`[data-testid=exam-opening][data-exam]`、`[data-testid=exam-response][data-window][data-phase]`、`[data-testid=exam-result][data-result]`，从同一权威窗口及后件投影。|无 C3 真窗口不编时序；开场仅小印不挡战。HUD 更新频率或画质不改变逻辑判定。|
| `src/components/towerInk/DuelControls.tsx:15-20,50-65`（Space/E/Q/R）；`src/components/towerInk/hands.ts:5-7,18-39`；`src/components/towerControls/stick.ts:79-90,127`；`src/engine/towerInk/types.ts:9-16`、`src/engine/towerInk/index.ts:141`|C3 新 T 键/单一 48×48 CSS px 钉，共用真实响应动作命令。|基线没有 T 类型；待 Codex 2 实装。禁 IME、文本输入、模态吞键及 repeat；pointercancel / 双触不连发；不自动改变长期托管。保留实际快捷键名和中文行动动词。|
| `src/components/towerInk/paint.ts:140-150,219-236`、`src/components/towerInk/view.ts:11-26`、`src/components/towerInk/clock.ts:39-55`|C5 形状、文字、局部环由真实坐标映射；灰度/静音也能辨前摇/可应/真实结果；减动只切静态阶段。|固定危险预警优先级；不叠第二主按钮；不由屏幕像素改变碰撞；保留画量上限及极静。|
| `src/components/towerInk/score.ts:64-96`、`src/audio/inkSynth.ts:195-198,211-213`（已有 playInk）|C5 声绑定真实阶段，按同根去重；不复制第二混音。|静音、effects=0、失焦、后台均不追发声音；没听见不等于没成功，听见不等于真实成功。|
| `src/components/worldBoss/WorldBossStage.tsx:324,534-547`|首领独立入口若有真实 C3 首领规格才套对应只读提示，不把 48 层硬套五尊。|真正结算走原入口；试演绕开真实首领写口。|
| `src/components/panels/CombatPanel.tsx:319-336`、`src/components/panels/tower/GrandTowerWidgets.tsx:335-349,385-397`、`src/components/panels/tower/TowerOverlay.tsx:210-213,268-304`、`src/engine/bottleneckDiagnosis.ts:25-58`|两处败报都改；冻同次战斗证据，唯一 U3 一句话（拟 data-testid=defeat-diagnosis）；另“免费试演一场”拟 data-testid=practice-free，文案“试演 · 不耗药，不得战利”。|bottleneck 是现状资金建议，不是上一次动作因果；不从敌血比例猜危险机制。试演与实战不能共用提交结算；返回原败报焦点，重复/刷新不写档、扣药、首通、奖励或经验。|

可读动词须明确动作不是结果，例如“拆柱截法”不能混写“此处已拆”；ARIA 同文字，不用每刻 live region 播报。主响应钉保留实际按钮可见边界，键盘焦点归还且不是默认点击；短屏不遮摇杆/技能。C5 声/画参数以本源为准，本页不另设节拍。Q5 另相不应被 UI 自行生成，Q6 已拆数是实际物理部件数，Q8 在途必须保留原根关联。

### 繁体提示对照（ZHTW 仅为拟词，不宣称已有本地化入口）

|题|开场／前摇／行动／确认／错过，逐义不变|
|---|---|

| Q1 | 百川合 / 等眾敵入同一窄口 / 合擊 / 合中三敵 / 未合中 |
| Q2 | 斷遠弦 / 找露出的側線 / 切後列 / 遠訣已斷 / 切線已收 |
| Q3 | 破甲門 / 看盾的中縫 / 擊縫 / 空門已開 / 盾隙已收 |
| Q4 | 卻影鋒 / 等鎖痕定住 / 截影 / 突襲已斷 / 截影窗收 |
| Q5 | 候兩相 / 辨認這一相的亮邊 / 貼隙 / 本相已中 / 本相窗收 |
| Q6 | 拆法柱 / 認有鑿痕的那一柱 / 拆柱截法 / 此處已拆 / 拆法窗收 |
| Q7 | 斷燈芯 / 看燈芯通向哪裡 / 斷燈 / 燈訣已止 / 斷燈窗收 |
| Q8 | 還珠入核 / 認來珠，再看核位 / 截珠返核 / 還珠觸核 / 返珠窗收 |

**U1/U2 接口**：U1 首页缺口钉只能显示真实资材/修行缺口；不根据窗收制造“缺护道人”，也不因局部章多一笔首页收益。U2 游乐场自选，败报免费试演不进每日四拍和邀请补课；关掉/刷新后不会追发，真实奖励与已掌握/已看分离。U3 节流与 U6 点击预算维持，局内互动不是额外日课。未证独立配装价不推荐花钱。

## 四、复跑与验收

实际取证时从三个锁定源 JSON 解析并断言 8 个唯一题，每题六处，48 个不同楼层，C4 questionId/C3/C5 examId 对齐、全 windowId/cueId/观察类型、open/close 对齐，三客座严格为195/395/595。以下只读复核脚本（需 exact SHA 对象，不修改源文件）：

```sh
python - <<'VERIFY'
import json,subprocess,collections
S='75d20056dd02ad269729336f8475342de2c3379c'
def get(n):return json.loads(subprocess.check_output(['git','show',S+':docs/design/v15-combat/'+n]))
a={r['examId']:r for r in get('c3-interactive-windows.json')['windows']}
b={r['examId']:r for r in get('c5-audiovisual-lexicon.json')['cues']}
e=get('c4-48-exams-and-fixes.json')['exams']
j=json.load(open('docs/design/v15-ux-arch/u16-q-copy-map.json'))
assert len(a)==len(b)==8 and set(a)==set(b)==set(j['questions'])
assert len(e)==len(j['exams'])==len({r['floor'] for r in e})==48
assert set(collections.Counter(r['questionId'] for r in e).values())=={6}
for r in e:
    x=a[r['questionId']];v=b[r['questionId']];f=v['states']['feedback'];q=j['questions'][r['questionId']]
    assert (r['windowId'],r['cueId'],r['mastery']['manualWitnessType'])==(x['windowId'],v['cueId'],f['accepted']['observationType'])
    assert (r['timing']['telegraphTicks'],r['timing']['closeOffsetTicks'])==(x['openTick'],x['closeTick'])==(v['openTick'],v['closeTick'])
    assert list(q['labels'].values())==[v['opening']['seal'],v['states']['telegraph']['label'],v['states']['open']['label'],f['accepted']['label'],f['missed']['label']]
    z=next(z for z in j['exams'] if z['floor']==r['floor'])
    for k in ['encounterId','questionId','windowId','cueId','diagnosisKey','diagnosisText','role','secondaryQuestionIds','routeIds']:assert z[k]==r[k],(r['floor'],k)
assert [r['floor'] for r in e if r['role']=='guest']==[195,395,595]
print('8/8 Q; 48/48 mappings; 3 guests; exact C5 copy')
VERIFY
```

生产接线后必须做，**本轮未声称完成**：每族六关实际合拢数据，至少一正/负/未观察或早杀；Q4 代承与真实红血、Q5 双禁、Q6 部件局部/全部、Q8 在途/落空/触核留实际战报。390×844、1280×800 分别截同根前三阶段及真结果，分别静音、灰度、prefers-reduced-motion、暂停/后台、输入法和触控；响应钉 48×48 CSS px（其它普通交互≥44）且仅一个，不误击、不挤掉危险提醒、不靠颜色声音判。按下、拒绝、超距、免疫、错误目标和过去相位不得显示 accepted；相同逻辑输入与真胜败一致。试演与不进入试演在冻结合法背景时钟的隔离快照对账，写档、掉落、药耗、首通、经验均零；正式战前重新读实装与价格。所有无证时保留“无法判断”而非编诊断；本轮机读静态联表不是已经跑了浏览器或实际战斗。
