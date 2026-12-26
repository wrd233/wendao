# 08d · 全七大道「去古文化」大白话文案重构规范（Worker 4 & 全员共享标准）

> **所属总纲**：[08-dao-attachment-and-minigame-master-spec.md](08-dao-attachment-and-minigame-master-spec.md)  
> **适用对象**：Worker 1/2/3 所有新增文案均须遵守本规范；Worker 4 专门负责对其独占文件中的存量旧大道文本进行全面去古文化翻新。

---

## 一、文风五条硬红线（硬核利落、说人话、讲爽点）

参照《蛊真人》与本仓库已定型的星道/藏剑 V8-36 风格（[STAR_DAO_GUARDIANS_AND_COMBAT_SPEC.md](../specs/STAR_DAO_GUARDIANS_AND_COMBAT_SPEC.md)、[lore.ts](../../src/data/lore.ts)）：

1. **禁止猜谜式文言**：
   - ❌ 坏例子：`循签将多格奇观落在交汇位并成阵`、`蒙尘奇匣 · 牙人说匣上塔纹仍会呼吸`、`周天真纹 · 借金焰观纹`。
   - ✅ 好例子：`把多格奇观摆在地图高亮的交汇点上，并连成任意阵法`、`奇匣传闻：打死锁妖塔第 10 层及以上妖王，回仙坊半价买下它`、`真纹条件：在丹房金色窗口手动压出一炉上品丹`。
2. **所有效果必须写清「触发条件 + 具体动作 + 直观收益」**：
   - ❌ 坏例子：`洞天化界 · 自生灵海，相生叠乘，灵海滋养六维并反哺全系伤害`。
   - ✅ 好例子：`洞府相生叠乘，洞府产量直接换算成全系攻击和六维属性；附身入塔还能落阵柱拉杀线、放大招召全屏剑雨`。
3. **称呼保留修仙硬核味，但去掉生僻古字和酸腐虚词**：
   - 保留直观好懂的词：`炼气 / 筑基 / 金丹 / 元婴 / 化神 / 器魄 / 灵石 / 破定 / 真伤 / 护盾 / 尊者`；
   - 清除或翻译晦涩字眼：`漫漶 / 残烬 / 观纹 / 释能 / 循迹 / 酬功 / 验真成单 / 沉潭问剑 / 寻龙脉签`（在说明正文里一律用大白话写明含义，不让玩家查字典）。
4. **结构短句化（一眼扫完，最多 2 句）**：
   - 手机竖屏和卡片空间紧，所有技能/阶位/线索说明控制在 **18~42 字**，能写数字绝不写“大幅/显著/略微”。
5. **工程绝对安全底线（严禁破坏逻辑与测试）**：
   - **绝对不改**任何内部 ID、枚举值、存档 key、战斗日志匹配关键字（如 `towerInk` 中的 `'去' | '回' | '劈' | '扫'`、`'毒爆'` 等）、以及 `SwordDeck` 回放日志原文；
   - 仅改写展示层字段（`name`、`title`、`desc`、`effect`、`summary`、`howToGain`、`steps`、`tips`、`hint`、`PROOF_PRIVILEGES` 等），并核对所有断言文本的既有测试（如 `sceneRouting.test.ts`）同步通过！

---

## 二、Worker 4 严格独占的翻新文件清单（与 Worker 1/2/3 零重叠）

| 文件路径 | 翻新范围 | 改造要点 |
|---|---|---|
| `src/data/lore.ts` | 全场景 `role` / `steps` / `tips`（尤其是 `cave`、`market`、`alchemy`、`meridian`、`talents`、`sect`、`laws`、`prestige`、`combat`） | 同步更新为“爬塔前选一道附身”“阵道 25 关护山大阵 7 重”“商道 8 坊掌眼乘局 7 重”的最新白话引导，去文言味 |
| `src/data/glossary.ts` | 大道、极境印、附身、阵道、商道、剑格、真法、洞天核、轮回相关词条的 `summary` & `howToGain` | 全部改写成「一句话看懂是什么 + 去哪拿/怎么用」的白话速查 |
| `src/data/laws.ts` | 12 条天道法则的 `effect` 与 `LAW_WITNESSES` | 去掉“攒进度”“观纹”等绕口说法，直接写“每几次暴击触发”“打穿 65% 抗性”“致命伤耗 50 怒保 1 血” |
| `src/data/swordDao.ts` | `SWORD_SPIRITS`、`SWORD_GRIMOIRE`、`SWORD_TOMB_STAGES` 的描述文案 | 写清每个剑格的真实战斗机制与触发限制（如孤剑必须单佩才生效） |
| `src/data/alchemyDepth.ts` | `SPIRIT_FIRES`、`FIRE_MODES`、`RECIPE_NOTES` 的描述 | 写清保底上品、双倍产出、省一半草药、炸炉产废丹攒毒等实效 |
| `src/data/meridians.ts` | 经脉支脉、大周天 4 条行气路线的描述 | 直接写清各路线是加产气、加剑伤、加血盾还是加快大招充能 |
| `src/engine/daoInheritanceEngine.ts` | `PROOF_PRIVILEGES` 7 条跨世大道凭证白话说明 | 去掉“开府得寻龙交汇位”“开盘见残光”等黑话，直写开局白送什么特权 |
| `src/engine/practice.ts` | `practiceStatus` 7 条挂机现状一行汇报 | 改成大白话直报（如“自动续炼中，草药够用”“已锁 2 件黑市货，刷新不丢”） |
| `src/components/modals/DaoClueRow.tsx` | 线索卡片上的标签与引导提示 | 去掉古风冗长前缀，直接突出「去哪做 + 做什么 + 给什么」 |
| `src/components/panels/star/StarReflectionHall.tsx` | 诸道映星、星穹棋局说明文案 | 保持统一硬核白话风格，补充与爬塔大道附身的清晰区分说明 |
| `src/components/panels/LawsPanel.tsx` | 真法装配、亲证条件提示语 | 把“亲证”“编织”等词配白话解释（如“装上并在实战/闭关里实际触发 1 次才算生效”） |
| `src/components/panels/PrestigePanel.tsx` | 本世道途、跨世道证、极境席位说明文案 | 与“爬塔前大道附身 + 阵/商七重”同步口径，全面大白话化 |

> **分工边界提醒**：`src/data/daoLadder.ts`、`src/data/singularities.ts`、`src/components/layout/DaoLadderSheet.tsx` 由 **Worker 1** 独占并在升级 7 阶和附身时直接按本规范重写白话文案，Worker 4 严禁触碰这三个文件。

---

## 三、七大道核心名词与描述白话对照样板（Worker 1 & Worker 4 统一口径）

| 旧文言表达 | 统一新白话表达 |
|---|---|
| 极境印 · 席位释能 | 主修大道附身（爬塔前切换）+ 副印加成 |
| 实证 / 亲证 | 达标条件 / 实战触发 1 次 |
| 寻龙脉签 · 交汇位成阵 | 护山大阵星数与通关 / 洞府高亮交汇位建奇观成阵 |
| 蒙尘奇匣 · 传闻验真 | 黑市奇匣线索：按提示打怪/炼丹后回仙坊半价买 |
| 残方暗语 · 试药 | 隐藏丹方提示：拿提示里的两味草药进炉试炼 |
| 周天真纹 · 借焰观纹 | 脉道真纹：分别在洞府/丹房/锁妖塔完成 1 次指定操作 |
| 越境释能 `×mReq` | 提前挑战：条件要求变高，突破到对应境界后发挥 100% 威力 |
| 战绩拓印 · 闭关扫荡 | 锁定当前最高层数，离线挂机按这一层领奖励 |

---

## 四、Worker 4 专属验收清单

1. 核对所有改写文件：零改动逻辑数值、零改动 ID/存档字段、零新增原生 `<select>` / Emoji。
2. 运行 `npx vitest run src/components/layout/sceneRouting.test.ts` 确保全 15 场景速查结构与线索检查 100% 通过。
3. 全套通过：`npm run typecheck && npm run test && npm run build`。
