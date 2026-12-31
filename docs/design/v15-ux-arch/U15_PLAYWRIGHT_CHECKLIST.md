# U1.5-2｜Wave 3 双端 Playwright 施工与验收

配套 [wave3-playwright-qa.mjs](./wave3-playwright-qa.mjs)。基准源码树为 U1–U6 的共同 51d7993656ea3dc5174e6cc88e0febb79cbb471f（Wave 1 文档提交后源码未动）。**默认 strict 门禁在合拢源码上才有意义；基线、HTML 原型及故意失败的自测分别出报告，绝不能混成 V15 产品验证通过。** 使用锁定 Playwright 1.58.2（package.json:28）；真实 Chromium 390×844 触控语义 / 1280×800 鼠标键盘，普通 / 减动各一轮。不代表 iPhone Safari 真机或真人满意度。

## 1｜可直接复跑

在独立合拢 worktree，以当前 SHA 的 Node24 环境完成 typecheck、相关全量 test 和 production build；禁止对用户日用游戏网页运行。脚本不启动/关闭别人服务，不读取个人浏览器 Profile、账号、历史或真实存档。只接受明确回环 URL，不允许外站、凭据、查询参数：

~~~sh
# 终端 A，独占空闲端口，不能自动换端
npm run build
npm run preview -- --host 127.0.0.1 --port 46731 --strictPort
# 终端 B，必须同一网络命名空间
node docs/design/v15-ux-arch/wave3-playwright-qa.mjs --mode strict \
  --preview http://127.0.0.1:46731/ --manifest /tmp/v15-generated/manifest.json
~~~

有指定 Chromium 时加 CHROMIUM_PATH=/absolute/path/to/chromium；无浏览器则按锁定 Playwright 安装 Chromium，不改项目依赖。输出记录实际浏览器版本，不冒充锁的绑定版本。命令进程间回环隔离时将服务和脚本在同一 shell 运行，等待 curl 返回 200，结束只清理自己启动的进程组。每次在 OS 临时目录独立创建 v15-wave3-qa-...，打印 report.json 及截图路径，既不覆盖旧证据也不写仓库。退出码0=本模式全部通过；其他=失败/缺浏览器/缺夹具/任何断言不满足。先看 mode 再看 pass。

~~~sh
node --check docs/design/v15-ux-arch/wave3-playwright-qa.mjs
# 必须非0，证明缺夹具不是自动通过
node docs/design/v15-ux-arch/wave3-playwright-qa.mjs --mode strict
# 缺失/重复选择器故意失败；只验工具
node docs/design/v15-ux-arch/wave3-playwright-qa.mjs --mode self-test
# 旧树生产真实烟测，仅验证真实已开放入口/布局/错误
node docs/design/v15-ux-arch/wave3-playwright-qa.mjs --mode baseline \
  --preview http://127.0.0.1:46731/
# 设计工作台单独验证，非正式产品验收
node docs/design/v15-ux-arch/wave3-playwright-qa.mjs --mode workbench
~~~

[U1.5-5 的六份配方](./v22-fixtures/)不是序列化存档。须在实际合入 SHA 按配方真实门槛、来源、固定种子和时间线生成，经真实 V22 序列化/解析往返、单独物理文件与 SHA。不能把配方、假胜局、假已证字段直接当档。QA 再通过 Vite middleware SSR 只读加载当前引擎 parseSave / serializeSave，独立 canonical 往返，而非打开开发页面；同时验物理 SHA256、source SHA/srcTree。V22 之外不进入 strict。源码定位：主键 src/saveKey.ts:2；版本字段 src/engine/natalCraft/sharedKeys.ts:230；序列化 src/engine/saveEngine.ts:365-374；实际 parseSave src/engine/saveEngine.ts:264-267。浏览器全新隔离 context；仅首装载写合成主档，刷新不会悄悄恢复原字节。清单不得指向生成目录外的文件。

**生成清单格式（纯结构示意；尖括号须换真实值）：**

~~~json
{
  "schema": "v15.generated-qa.v1",
  "synthetic": true,
  "commit": "<当前合拢完整SHA>",
  "srcTree": "<git rev-parse HEAD:src>",
  "cases": [{
    "id": "b5-mature",
    "fixtureId": "f64-wake",
    "savePath": "b5-mature.save.json",
    "generatedSHA": "<实际物理文件SHA256>",
    "sourceSHA": "<同commit>",
    "srcTree": "<同srcTree>",
    "clockMs": 1767571200000,
    "seed": 13,
    "saveVersion": 22,
    "roundtrip": "pass",
    "kind": "budget",
    "minutes": 5,
    "profile": "mature",
    "plan": "full"
  }]
}
~~~

实际至少包含：

- **budget ×9**：5/15/45 × new/mature/poor，分别 first/full/wait，独立生成并保证真实可兑现/诚实等待/初访路径。成熟完整路径须合法接同敌试演与后续备战，不能用短路换掉要求。
- **wallet ×至少2**：有/无可养真器，有/无缺口，显式 boolean hasRelic,hasGap；缺口不能当第四色钱包。
- **duty ×至少6**：duty 为 alchemy/cave/boss，eligible 为 true/false。每项未证负例、已亲证正例均走真门内路径；正例 before/after 是独立固定向量，键为实际 JSON 字段点路径并核实际落盘，不从页面产生期望。丹炉含 herbs.green_spirit_grass 与 alchemy；洞府含 spiritStones 与 caveGrid（整阵、珍株年轮）；世界王含 worldBoss.tickets、worldBoss.crystals、worldBoss.records.red_furnace_lord 下的 bestBarsBroken/lifeSlain/everSlain。赤炉冥渊主 8旧管、2令、无倍率加成，两令合4晶、真杀与最高纪录不动；其他实际材料、次数再按单次结算固定向量列明。
- **practice,investment 各1+**：真正可复现的败局（F165 或另外登记的合法关）。脚本实际点塔挑战、获得败局才进入试演/试算。若同配赢了不能报该用例通过。投资档要有实际 78 级备选，不手填页面/伪造败局。
- **return 1+**：实际 8h 离线结算后的回归页；低料等待另由 budget-poor 验。
- **invite ≥7**：六个合法节点各一次 kind:invite,nodeId,eligible:true，另有真实节流档 eligible:false。不能用“已展”假日志消失邀约。跳过不锁原权限、不重追。15/60 活跃分钟精确边界另加真实引擎时钟用例。

每个 case ×2端×2动效独立运行，出现失败保留当下截图、继续其余用例，总退出非0。不支持“缺控件就跳过”。报告 recipeCoverage / uncoveredRecipes 明示哪些六份原配方没被这一 UI 脚本覆盖；包括 F99/100 和第一次轮回的剩余完整成长/经济检查仍归 U6 校验，未跑不可报合拢全绿。

## 2｜现有真实锚点与拟议选择器（严格区别）

| 当前源码实查 | 用途及接线 |
|---|---|
| src/components/shell/FiveDomainDock.tsx:94-114：nav aria-label=五域主导航、data-domain-tab=mountain/tower/world | 真实五域入口；src/App.tsx:884 实际挂载；F0 默认塔，仙山现行实际达 F50 或 R2 即开，另有轮回、飞升或历史判定（src/data/fiveDomainsContract.ts:44-57,74-85；src/engine/disclosureEngine.ts:83-91）；新档两者皆无。 |
| src/components/mountain/ImmortalMountainMap.tsx:317-321,344-361：画卷 aria-label、data-mountain-building=cave/alchemy | 保留原场景内入口，不能为测试添首页三件日课。 |
| src/components/world/WorldDomainHub.tsx:45-55,144-157：data-world-card=world_boss | 真首领门；src/components/worldBoss/WorldBossHall.tsx:418-437 的 data-wb-action=sweep 原为单次，改原价批次只读报价再确认。 |
| src/components/panels/AlchemyPanel.tsx:364-369,701-719：data-kiln=settings/entrust | 旧续炉未亲证旁路也要封，不能只改按钮。 |
| src/components/panels/CavePanel.tsx:1094-1096,1444-1456：阵图铭心、复原 | 原地确认旧图；不得牵连自动轮收。 |
| src/components/modals/InkDialog.tsx:20-36,39-47,69-71：dialog[data-sheet]、ink-close、data-local-scroll | Esc 只退一层，核 document.activeElement 恰返回原触发控件；原地展开不额外算入口。 |
| src/components/panels/tower/TowerThreshold.tsx:342-348：data-guide=tower-enter | 实际取得真败局；试演不是从虚构的 store result 进。 |
| src/components/relic/InvestmentReading.tsx:46-71,122：data-investment、aria-pressed、淬锋试算；src/components/panels/tower/TowerOverlay.tsx:287 | 将真实选级与 hover/focus 色校验接到 Lv78。 |
| src/components/modals/OfflineBriefingModal.tsx:159-169：data-homecoming、旧跳转和亮点 | 当前不是 V15 今日一件事；不能拿旧 DOM 存在冒充通过。 |

**以下全部是拟议的 Wave 3 合同，不是现有 TSX/testid。** 放在实际操作控件/真正权威视图，不能创建仅供 QA 的虚假业务组件；缺失一律失败，绝不跳过。

| 检验区 | 拟议 data-testid 和必要语义 |
|---|---|
| 首页 | v15-home＝当前默认首屏与共用顶栏宿主（F0 为已开放的演武塔前；仙山现行实际达 F50 或 R2（含轮回/飞升或历史判定）；新档两者皆无，见 src/engine/disclosureEngine.ts:83-91）。不要把该标记仅绑在 ImmortalMountainMap 或给新档提前开山；wallet-core-item[data-resource=spiritStones/qi/relicEssence]；wallet-gap；wallet-detail。每实际常驻资源另标 data-v15-persistent-resource=同ID；测试核两组集合，防掉标多币。 |
| 入口/减动 | 真实当前顶层容器标 data-v15-entry=该门名/独立全屏名、data-v15-active=true；同一门内原地抽屉不换 entry ID；任何真实重入/不同全屏必须换，不能用旧 ID 偷漏次数。v15-motion-mode[data-motion=static]；data-v15-motion 是实际关键动效节点。 |
| 回归/安全停点 | return-card、return-ledger-open、return-ledger-close、return-ledger、return-go 或 return-wait-reason 二选一、basis-open、basis-close、today-confirm、today-result、safe-exit、v15-safe-stop。等待理由不应成为自动扣费暗门。 |
| 初访/塔前 | first-step、first-step-detail、first-step-close、first-step-confirm、tower-link、enemy-detail、enemy-detail-close。 |
| 试演 | defeat-diagnosis[data-encounter-id]、practice-entry、practice-ready[data-encounter-id]、practice-change-one、practice-diff、practice-start、practice-stage[data-encounter-id][data-encounter-mode=practice]、practice-pause、practice-resume、practice-result[data-reward=none]、practice-result-review、practice-exit。身份必须取真正原对手；未实现不可造文本。 |
| 45分钟加深 | ready-{open,enemy,weapon,form,diff,close-detail,confirm}、second-{target,detail,route,start,pause,resume,result,result-review,basis}，花括号展开为独立各 ID。 |
| 托付 | duty-{alchemy,cave,boss} 及同前缀 -preview[data-eligible=yes/no]、-cost、-confirm、-cancel、-result；真正权限判断、拒绝控件禁用，确认才落一笔。 |
| 试算 | investment-open 放真实败局试算按钮，investment-level-78 放真实78级按钮；选中态不可被 hover/focus 覆写为低对比。 |
| 邀约 | active-invite[data-node-id] 只在真正出现时挂标记，invite-dismiss 真跳过。六个 nodeID 依 U3，全局最多一主动层。 |

## 3｜门禁证据与不能省的反证

- 5min 成熟完整实际动作计划 9+离席1；15min 前9 + 同敌试演8 + 离席1；45min 再加深入15。硬上限仍然 ≤3/4/6 入口、≤10/18/34 输入。记录可信 primary pointerdown、非重复按键、显式连续滚动手势（不用合成 click 重复计数），每点击必须中心点真实命中、不能被遮挡/出视口，不 force、不自动滚动、不调用 Store。若真实路线确需滚动，施工时明确加入真实手势与预算；超标返修，不能删动作。Observer 从首屏记录顶层 entry 的实际切换，包括自动全屏与返回重入；人工复核 marker 与截图对应，禁止只换 marker 隐藏真实入口。
- 首屏各币 exact ID 数（有可养真器3，否则2），动态缺口0/1；另一组常驻标记与钱包组一致。展开详情不扣款，Esc 后焦点比对真实原触发按钮。用户视觉可见的其他常驻币仍由 U1/U6 复核，不能靠少加 testid 过账。
- 截图普通动效允许真实动画，减动截图静化；关键 data-v15-motion 节点不能有正在跑的 >100ms 缓动。记录外层水平溢出≤1px、对话框在视口、目标44×44中心点命中、console/pageerror、资源请求。滚动长内容与 Tab/ShiftTab 完整顺序由实际操作补验；Canvas 真实静态与音效控制尚需后续 Dot1 C5 事件断言，不能以 CSS 当 Canvas 通过。
- 真档比对：脚本只保存合成档 SHA、操作与写键名，不将原始存档写进报告。比较原始字节与写次数，即便写回同字节仍判写；预览/取消/拒绝不能动一令、一草、珍株、已领事实。现实后台时间如干扰，需同一真实时间窗固定对照，不得为了通过而删除事件。试演真实败局→同敌开始→原生终局→退出，零奖零写；归来确认关待阅单可能是真写，脚本只核其展开权限/收起子层。
- 旧王正例检查历史8管，两令扣2共4晶、同王最高和真杀不变；明确 U2 的原单次折叠等价，不改90%原价；额外材料和真实次数都列向量，不只看到金额。炉/阵正例要看刷新重读，缺料、差1、占位、年轮、撤回、时钟回拨、跨世、两个标签争最后一令/炉等 U2 反证仍需补生产引擎测试。未授权显示报价，不意味着执行。
- 邀约还须在真实活动时钟 14:59→15:00、0/15/30/45/59:59→60:00、后台/失焦、刷新/两标签竞争逐个验证，输出真实曝光/activeMillis；本脚本实际节点曝光与跳过/刷新和被抑制档，不虚构活跃分钟统计。七道、抽卡A、首奖/跨世、Observation、48关由专属引擎回归，UI 不替代引擎验收。
- Lv78 用实际选中/hover/focus 的不透明实色计算 WCAG AA ≥4.5。若后续改纹理透明/渐变，必须用真实截图全区像素另算，不用简单色值蒙混。DOM 比对不等于真人盲测；继续 U6 的30分钟真人及真机Safari验收。

## 4｜本轮验证记录（以追加结论为准）

本轮仅新增文档目录下参考脚本与本页，不改 src。基线模式只体现当前已实现的权限及页面（不是旧档迁移提案），strict 必须 V22。workbench 是静态设计原型；self-test 故意测试不存在/重复 selector。全部输出在对应临时报告，后续由 Antigravity 真实合拢重跑。

### 本轮真实复跑结论

Node v24.24.0 / Playwright 1.58.2；云盘复原后默认 Chromium 下载受 403 阻塞，使用团队恢复的隔离 Chromium 147.0.7727.0（与 Playwright 默认绑定版不同）。本仓库依赖未改。生产构建来自根代理同一工作树。最初不同命令中的回环服务互不可见；修为同一 shell 内等待生产 preview 就绪、结束只清理自有进程组。初次基线真实 F0 不能进入仙山，4 项按缺选择器失败，说明模板把仙山假定为首屏是错的；对照 F50 或 R2（含轮回/飞升或历史判定，src/engine/disclosureEngine.ts:83-91）实际权限，将基线分为 F0 真演武入口/已开放的合成成熟档真仙山入口再跑。

| 模式 | 实际结果 | 证据（独立临时目录，不是仓库资源） |
|---|---|---|
| strict 缺生成 manifest | exit 1，明确 AssertionError：strict requires generated V22 manifest | /tmp/v15-wave3-qa-h3akXm/report.json |
| self-test | 4/4 端×动效组合；每组合两个不存在/重复选择器的预计拒绝，共8个反例通过 | /tmp/v15-wave3-qa-gMsiF2/report.json |
| baseline 首轮 | 4/4 如实失败；不能把 F0 仙山权限误当已开 | /tmp/v15-wave3-qa-T4BB5z/report.json |
| baseline 修正 | 8/8：2档×2端×2动效，8张真实生产截图、每次导航控件中心真命中、外层溢出全0、Console/page/network错误0；已人工核对手机真塔和真仙山画面，F0 的教学遮罩忠实显示 | /tmp/v15-wave3-qa-oh8T7o/report.json （同目录八图） |
| workbench | 4/4、12张原型图、错误0，实际点双端尺寸/归山/游场/败局视图，核五门三熟务入口；不计真实生产结果 | /tmp/v15-wave3-qa-LBiMQJ/report.json |

最终脚本比最后一次 baseline 执行版仅追加了 served HTML SHA256 与 dist/index.html 对照/拒 dev 页面、耗时与失败前事件报告，不更改这一轮真实操作路径。真实主线功能与拟议 testid 尚待 Wave 2/3，因此 **没有**宣称 V22 3+1、正式日课预算、熟务落盘或同敌试演的新玩法已通过；所有 strict 条件都需要合拢实际执行。截图与报告作为可复跑临时证据，只提交本说明和参考脚本。


## 5｜Round 1.6 · 实际战场八题视听门禁（与 Dot1 同一合同）

只读依据冻结在 Dot1 **75d20056dd02ad269729336f8475342de2c3379c**：C3 c3-interactive-windows.json、C4 c4-48-exams-and-fixes.json、C5 c5-audiovisual-lexicon.json；strict 通过 git show 读取精确 SHA，8窗/8音画/48关外键逐项核验，不在脚本里再手抄一套可漂移的时间表。若合拢机没有该提交对象，先据总控的只读 ref 取回该 SHA；缺失明确失败。**这些配置是未来合同，不是已经装进这棵 src 的功能。**

现有真实接入事实（基线查得）：
- src/engine/towerInk/index.ts:120-138 清洗实际输入及记录逻辑刻；src/components/towerInk/hands.ts:5-7,24-38 现有键位，不含 KeyT；src/components/towerInk/InkDuel.tsx:119-138 已有真实 arena、独立 clock 与 BattleScore。
- src/components/towerInk/clock.ts:39-55 真实绘制预算 112 剑体 / 40 特效 / 32 标签 / 96 墨粒，窄屏墨粒32、清静0；C5 额外最多 0/2/1/0，不给第二层额外额度。
- src/components/towerInk/score.ts:56-80 既有按完成逻辑刻听战果；src/audio/inkSynth.ts:211-213 真入口 playInk(name,interval,notes)，返回 void，调用痕迹不是实际有声证明；不能把八题声效改成八个新方法。
- 词典中的 120 tick 是开场静印，t0 是本轮威胁的原生预告刻。绝不把进战时间、屏幕 rAF、摇杆像素、音频延迟当引擎 tick。

| 题 | 开场 seal / 响应词 | t0 后可应窗口 [open,close)，单位120Hz | 权威真实后件（只在此后盖印） |
|---|---|---|---|
| Q1 | 百川合 / 合击 | [72,192) | 同批、同一次原生动作至少3个先活着的不同目标均真受正伤；同敌三段不算3人。 |
| Q2 | 断远弦 / 切后列 | [80,176) | 标中后排同一 cast 真取消；杀前排不是截远诀。 |
| Q3 | 破甲门 / 击缝 | [84,192) | 同目标真盾/定力正→零且真的开空门。 |
| Q4 | 却影锋 / 截影 | [72,168) | 打中可断活施法者真身并取消同一锁向冲袭；普通脱身写 safe，残影不受理。 |
| Q5 | 候两相 / 贴隙 | [96,240) | 暴露面正向实击同相，只记一次。 |
| Q6 | 拆法柱 / 拆柱截法 | [72,168) | 真死柱或指定读条真断，已拆/总数；剩一柱只是 partial，不能宣称全拆。 |
| Q7 | 断灯芯 / 断灯 | [64,148) | 真灯/真施法停止且此轮回血/召唤尚未生效，不倒写已发生效果。 |
| Q8 | 还珠入核 / 截珠返核 | [60,132) | 窗内截真实来弹并唯一核销，返弹实际触同因果活核方可盖印；飞行可跨 close，inflight 非 missed，失败无退券。 |

### 5.1｜strict 新增清单行

使用 §1 相同实际生成 V22 manifest 元数据。增加 kind=av-exam，floor 是实际达到的 C4 关位，questionId 为该关真实题号，avAnswer 为 hit/late/auto，muted 为 boolean。每题至少1可实中有声夹具（建议代表关 F15/30/45/65/95/145/80/50 分别 Q1…Q8）；另 Q4 与 Q8 各1真实手动等过窗且静音负例，至少1实际托管达成同样条件的正例。每例 × 两端 × 两动效。为小号配对生成真正合法熟敌/loadout、实际真败局及可复现站位；不得通过把游戏人物、伤害或开窗时钟写到伪胜值使预计成立。

脚本真实点塔挑战 → 真败局 → 同敌免费试演 → 真实选择手/托管与当场静音 → 原生开始。先拍真的开场印，再定位可执行响应钉；目标中心真实命中且两轴≥48 CSS px（DPR不影响），手机真实单指 tap、桌面普通点击、桌面减动按真实 KeyT。点击只缴一次意图，证明同一窗口实际接触；按下末刻但后刻才入队仍拒。定义失败为“窗口未见/不够时间”或真实证据不合格，不重复按出伪命中。负例在 open 内实际暂停、KeyT、250ms 后现场逻辑 tick 必须不变、恢复再等到 closed 后键入迟一拍；终局不能出现这笔非法成功。结果时核同敌身份、真实 trace、退出焦点回原试演入口、整个真实主档字节及写事件零变化。普通战前败局取得的真实账是对照起点，不计为试演写入。

这轮不替代 C3 的无头逐刻 o-1/o/c-1/c、30/60/120 Hz等速重放、Q4 留线扣血/出线避伤、Q5 双禁、Q8 返核延迟等完整引擎验收；浏览器逐刻读真实日志而非用 sleep(600ms) 假判逻辑刻。后台隐藏/失焦须另实测真实桌面切页/物理设备暂停，观察同一 clock trace；不能用伪造 visibility 属性声称真机已覆盖。

### 5.2｜拟议操作锚与只读观测投影（缺任何必需输出即 FAIL）

与 U16 施工页统一：以下全是拟议 marker/诊断投影，**尚无生产代码支持**，不要把模拟 UI 当作正证据。不额外增业务状态、写存档或发根/券。真实角色和动作都按已有引擎判定，DOM 仅读证据。

- exam-opening[data-exam=Qn] 是真实无声/不截输入的开场印，真实颜色、形状与 seal 来自 C5；exam-response[data-window=WIN_Qn][data-cue=AV_Qn][data-phase=telegraph|open|inflight|accepted|resolved|closed] 是唯一实际主钉。data-context 为 JSON 真窗口八元组（UID/相位统一非空字符串，targetUID/partUID允许按真实情形为null） attemptID,waveID,phaseID,castUID,rootEventID,windowId,targetUID,partUID；各层同一锁定对象，换波撤招不复活。
- exam-result[data-result=accepted|missed|safe|partial] 由真实后件触发；无证、在途、撤招/换波不造失败。practice-stage 的 data-encounter-id/data-floor/data-speed=1/data-tick 为实际引擎。exam-manual/exam-auto、exam-local-mute（仅本次态，不改真实游戏混音）、exam-paused 是真实控制/暂停层；practice-start/pause/resume/result/exit 继承 U3。禁止在测试开关中绕过动作，暂停失焦/重复键不能制造额外尝试。
- 当应用开启显式只读观察采样时，从实际引擎、渲染预算、实际音效派发汇集到终局仍可读取的 script[type=application/json][data-testid=exam-trace]；正常产品不强开大日志，不可拼接假“成功”行。其 schema 为 v15.exam-trace.v1，authority=engine-observation，sourceSHA/srcTree 必须与真实生产合拢版本一致；hz=120、encounterMode=practice、floor、examId、attemptID、setupFingerprint、inputTapeHash、rulesVersion、complete=true、truncated=false。下列为严格脚本期望的**拟议只读字段**，不是修改 §3.2 Observation 的字段。

| 精确 trace 键 | 结构和来源（每项从真正权威输出生成） |
|---|---|
| windows[] | context 八元组、t0、openTick、closeTick、terminalTick、terminal、legitimate、inflight。相同八元组不得复活；严格对 C3 相对 t0 开闭刻及 C4 首告刻，长度72–144。 |
| observations[] | §3.2 原信封，真实 sourceSHA/srcTree、attemptID/encounterMode/phaseID/castUID/rootEventID、sourceUID/targetUID/partUID、tick、before/after、origin、accepted、terminal、causeID,parentID,rejection,family,type,unit,saveEpoch,inputTapeHash,setupFingerprint 等；waveID/windowId 保留在窗口上下文，不增入原 schema。 |
| witnesses[] | context、observationIndex、evidenceIndices、contactTick、truth（同批/动作、真身/非残影、暴露面、活核、无退款、实际剩柱/总柱等，取真实 engine facts）。索引指本次真实 Observation；附加类型 exam.evidence.live-hit / cast-cancel / shell / exposed / real-body-hit / exposed-hit / part-life / projectile-intercept / return-core-hit 是拟议事实子类，不能由 UI 补写。Q8 截来弹与实际核为不同 targetUID、同根相位因果，返核必须派生真触后才可 stamp。 |
| consumptions[] | 真实核销 attemptID/rootEventID/origin=native，energyRefund/mintedRoots/permanentMultiplierAdded/rewardAdded=0，本场同根至多一次；必须可联原生 Observation。脚本同时在浏览器外层逐字读真保存。 |
| frames[] | frameID、logicStartTick（该呈现帧首个实际逻辑刻）、tick（末刻）、motionReduced、opening（seal/cueId/alpha/scale/capturesPointer=false/blocksInput=false 或空）、visiblePinCount，pin（context/outlineContext/labelContext 同组；phase/cueId/style/icon/label、arcMotion、segments），result（context,result），drawUsed/avExtra 含四个真实画图分类。实印 [0,120)，普通曲线 C5 0/18/96/120 smoothstep；减动固定全形、分格3/2/1，不靠红绿；accepted 在证后36刻内，缺证静默撤，安全与部分不冒充完整。 |
| intents[] | kind=examRespond、origin=player/auto、context、tick、accepted、paused/hidden/repeated；输入本身不产生效果，实际接触另取 witness。一次真实点击或KeyT至多一条 player 命令；托管可走同规则，不能向其插等候帧。 |
| audio[] | **实际派发**的 C5 cue context/frameID/tick（该帧 logicStartTick…tick 内真实派发刻，不把 rAF 当逻辑刻）/method=playInk/name/stage/intervalSeconds/notes/audioSec/muted/paused/hidden/effects/trustedGesture/dedupedAgainstSameRootLegacy；同对象同阶段至多一次，每帧且每逻辑刻≤1，全局12 tick、同 name≥0.12s，不补播，开场静音，effects=0/未手势/暂停/隐藏/静音零派发，开窗>实证>预告优先（竞争候选排序在引擎另验）。C5 与同根旧声择一；其他普通战场独立声轨不是 C5 提示。派发计数不证明 DAC 出声、实际响度或人耳可辨。 |
| lifecycle[] | 实际暂停/隐藏/失焦 kind、startTick=endTick、fromFrameID/toFrameID；窗口及实际命中不被 UI 迟帧修改，暂停时不补 cue。需要物理设备隐藏/前台回归补测；此 QA 真实跑暂停路径，不能拿单次 frozen 状态冒充真实移动系统事件。 |

### 5.3｜当前范围与拒假

strict 现追加 8 题、Q4/Q8 late+mute、auto 真后件的必需覆盖；missing AV cases 或 trace 失败，不降级原来的钱包/预算/托付门禁。self-test 只用人工小型证据检验**校验器本身**：固定 C3/C4/C5 外键读取；Q4 真身后件、Q8 合法窗截珠后第149刻真实触核（过窗）、12刻音效间距为3个正对照；残影、close 当刻、错根、Q8 截珠未触核、Q1 同敌三段、假 trace authority、同帧同刻双响、11刻过密、静音误派为9个反证。任何此处“绿”不等于已经实现战斗；真正 8 题生产全链路必须在 Wave 2/3 合拢后跑实际夹具。用户体验不凭听声或渲染标记宣称真人可辨，仍执行 U6 盲测/静音灰度实机观察。

**Round 1.6 实际工具复跑（非正式新战斗）**：Playwright 1.58.2、隔离 Chromium 147.0.7727.0；self-test 4/4，固定 8 问/48 关外键均核，每组 3 正9负共 12 正36负，另保留每组缺失和重复 selector 两个反例（共8）。证据 /tmp/v15-wave3-qa-iJYg4R/report.json。workbench 4/4、12张独立原型图、0错误（/tmp/v15-wave3-qa-qC7sRd/report.json）；缺实际 V22 manifest 的 strict 按预期 exit 1（/tmp/v15-wave3-qa-3GZVn7/report.json）。node --check 与 git diff --check 通过。此处未宣称候选 V15 新引擎已有8题真实实战、AudioContext实际听感或所有静音/失焦路径的生产通过。
