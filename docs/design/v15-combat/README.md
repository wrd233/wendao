# V15 · 战斗深度设计交接

**这是一份可以编码、复算、否决的设计，不是“V15 已实装”。** 生产基线 `51d7993656ea3dc5174e6cc88e0febb79cbb471f`；优先级：制作人决策宪章 → 数值战斗契约 → 本目录。旧 14G5 仅是研究证据，不承接旧档迁移方案。

|先找什么|机读输入|规格与接入重点|
|---|---|---|
|15 名本体与培养节点|[C1 节点](c1-guardians-105-nodes.json)|[裸卡合同](C1_GUARDIANS_0GU_SPEC.md)：15 个可见裸卡动作，另有 105 个成长格；升阶不是解题门票。|
|兵形如何改变作业|[C2 联动](c2-weapon-kit-synergies.json)|[兵形联动](C2_WEAPON_KIT_SYNERGY_SPEC.md)：五形甲乙 × 六种搭配，核心/中性/反协同时都记录代价。|
|什么时候能答、托管怎么过|[C3 窗口](c3-interactive-windows.json)|[交互规格](C3_INTERACTIVE_RED_CIRCLES_SPEC.md)：以原生威胁 t0 为原点；显示、输入、真命中分开。|
|每一关问什么|[C4 48 关与解法](c4-48-exams-and-fixes.json)|[关口编排](C4_48_EXAMS_Q4_Q5_SPEC.md)：12 正席＋3 客座，不新增首奖；Q4 真位移、Q5 双禁平民解单列。|
|告诉玩家该看/听什么|[C5 提示词典](c5-audiovisual-lexicon.json)|[视听规格](C5_AUDIOVISUAL_LEXICON.md)：一个威胁、一处可操作钉、形状＋文字；金石声不裁定命中。|
|哪些说法已经过机检|[C6 完整证据](c6-redteam-report.json)|[红队审计](C6_REDTEAM_AUDIT.md)：逐禁选、逐关举证；坏输入反例与生产待验项。|

## Wave 2 · Codex 2
1. 以真实 `guardianId`、`weaponFormId`、`bossId` 为键；Q 连接考题，WIN 连接区间，AV 仅连提示；不按表的位置或中文名 join。
2. 接 M4 已有的每场原生签发账，再接节点/每波额度与候选仲裁：真目标/真命中→原子扣根＋同族票→支付既定代价→派生结果。单个根跨族只付一次，同刻两个独立根不能误判重复。
3. `Observation` 默认为只读旁路；不能靠监听“接受”再发奖/攻击。换人/换波/回溯不重开总券；试演使用独立尝试、零经济、零存档。
4. C3 用 [openTick,closeTick) 检查实际接触；窗内按键不是凭票必中。以同敌同装同输入预算比原生过线/精准收益；保留手操晚按不如托管的样本。
5. Q4 必做不动、侧移、有效代承、判定刚好错过四个对照。Q5 实测两组双禁及禁楚度＋无反复破定；在真轨迹证实前不可标为已过关。

## Wave 3 · Antigravity
- 先将同一受理/拒绝根贯穿输入、战报与提示，不能由声画反推结算；待编码后的试演与正式塔分别做遮挡、静音、减动、触屏复核。
- 800×480 是横向设计像素，不是碰撞世界单位；390×844 真 CSS 触控热区不随 DPR 或半径缩放。
- 实装前的低配解是配置覆盖：核对胜负、真实血/盾差、首过/精通、资源副作用和重进轨迹，再谈发布。

## 一键复验（从仓库根运行，Node 24）
~~~sh
node scripts/research/v15-combat/validate-v15-combat-specs.ts
node scripts/research/v15-combat/validate-v15-combat-specs.ts --json | cmp - docs/design/v15-combat/c6-redteam-report.json
~~~
校验默认离线只读，规格或报告漂移即报错。另以 `--codex2` 从固定远端 Git 对象实跑真实账本、战报、试演与定价；原始 stdout 与未验证事项见 C6 审计。

## Round 1.5 · 接力入口
- [5 尊双态世界首领与 15 关主](R15_WORLDBOSS_15KINGS_SPEC.md) · [机读表](r15-worldboss-15kings.json)
- [双击即用的离线设计沙盘（含手动试听）](v15-combat-sandbox.html)，看机制、换作业、对排班；不代替真实试演场。
- [Wave 2 强类型建表蓝图](wave2-code-ready/DATA_TABLES_BLUEPRINT.ts.md) · [逐条可译单测](wave2-code-ready/WAVE2_TEST_CASES.md)
- [F601–800 四带塔签与流派](R15_ABYSS_BOONS_SPEC.md) · [机读表](r15-abyss-boons.json)
- [败局唯一诊断与练习建议](R15_DEFEAT_DIAGNOSIS_RULES.md) · [规则/夹具](r15-defeat-diagnosis-rules.json)
- [Codex 2 精确 SHA、真实导出、未实现面与复跑](R15_CODEX2_SYNC_AUDIT.md)；新前沿差异须重新验价与核票。

## Round 1.6 · 两份定点交接
- [48 个败因键与 12 套 U3 文案如何接线](R16_DIAGNOSIS_U3_U6_ALIGNMENT.md) · [绑定表](r16-diagnosis-alignment.json)。楼层决定候选，不替目标、受击、报价或终局作证；U6 为待执行的真人协议。
- [五关裸卡与 G20 的实际定价/试演及设计容错对照](R16_BALANCE_SENSITIVITY.md) · [成对数据](r16-balance-sensitivity.json)。区分真实 M4 与尚未接入的局部机制，不把截面翻转写成胜率。
- Node 24：默认门禁覆盖新旧数据。另以 `--r16-sources` 对照固定 Dot2 原件，并运行 `node scripts/research/v15-combat/r16-balance-sensitivity.ts --check` 重放数值；需要本地已拿到两支固定 Git 对象（命令见对应规格）。
