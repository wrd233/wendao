# Wave 3 派工任务书 · GPT 6.3 Astra #1
## 任务代号：V16-W3-ASTRA1 · G2b 样板间 3（出关聚宝与 0–30 分轻叙事）+ 样板间 4（藏剑阁与请星台）+ 30 组核心声线落地

> **远程仓库**：`https://github.com/wrd233/wendao.git`（`origin`）  
> **启动前提**：等待总导演将 Astra #2 的 **G1（`src/styles/system/` + `P01–P12`）合入 `origin/v16/foundation`** 后立即拉取开工！  
> **Git 协作起点**：
> ```bash
> git fetch origin
> git checkout -B v16/build-protos-b-narrative origin/v16/foundation
> ```
> **交付与推送**：完成后跑通全量验证，提交并执行 `git push -u origin v16/build-protos-b-narrative`（**严禁直接推主分支或修改 Astra #2 负责的演武/修行样板间文件**）。  
> **前置必读（已正式定宪，严格执行）**：
> 1. `docs/v16-research/constitution/V16-EXECUTION-ROADMAP.md`
> 2. `docs/v16-research/constitution/01-EXPERIENCE-AND-GAMEFEEL-CONSTITUTION.md`（硬红线 `R01–R15`、`K01–K26`、`52` 处 `data-testid`）
> 3. `docs/v16-research/constitution/02-NARRATIVE-AND-VOICE-BIBLE.md`（禁词黑榜、30 组真实前后改写、5 套轻演出模板、0–30 分钟老陈/炭盆/护道人情绪弧）
> 4. `docs/v16-research/constitution/05-DESIGN-SYSTEM-AND-HERO-PROTOTYPES.md`（`P01–P12` 接口契约 + §6 样板间 3 + §7 样板间 4 精确线框）

---

## 一、你的核心使命

你是 V16 的 **首席交互体验、叙事演出与器阵高密界面主程**。基于 `origin/v16/foundation` 上已就位的 `P01–P12` 唯一设计系统原语，你将完成三块决定“灵魂与长留存质感”的样板间与声线落地：

### 交付块 1：样板间 3 —— 出关聚宝归山仪 + 轻叙事来邀 + 0–30 分钟开局情感闭环（按 `05` §6 & `02` §4–5）

1. **出关聚宝归山仪（`OfflineBriefingModal.tsx`）**：
   - 用 `P06/P12/P10/P07/P11/P05` 重建归山仪与同面翻页的归山账簿（移动返回在底、桌面返回在顶，同一宽度仅 1 处返回）。
   - **0 次输入入账铁律（`K18`）**：收益在后台已结清，720ms 聚宝盆掀盖为无阻塞纯演出且随时可跳过；绝不可做“点一下才领钱”的假领取按钮。
   - **完整保留 7 个 `data-testid`**：`return-card` / `return-replay`、`return-wait-reason`、`return-go`、`return-ledger-open`、`safe-exit`、`return-ledger`、`return-ledger-close`。
   - 保持重看旧录只读（无去处、无备料）、过期失效重判、导航本身零扣费零冲穴。

2. **轻叙事来邀与 0–30 分钟「雪门 · 炭盆 · 老陈」微演出（`ActiveInvitation.tsx` 及 `02` §4–5 非侵入挂载）**：
   - 用 `P11 VoiceStrip` + `P06 SilkScroll` 重做六次山中来邀，套用 `02` §4.1 的 6 条真实人声台词（严守原 `invitationClock` 15 活跃分钟间隔与双滚窗上限 3，保留 `active-invite` / `invite-dismiss` / `invite-accept` 与 `data-node-id`，按钮旁常显“往后不再邀这件事”）。
   - 按 `02` §5 落地非侵入式轻演出挂载：**严禁拔掉 `onTutorialReport` 回调、严禁复活旧强制雪夜序幕、严禁新增 V22 存档字段、严禁捏造未发生战绩或未获得护道人台词**。只在真实节点成立时，于原场景安全空位显露老陈炭盆/刀尖/护道人短句（普通气泡 2.8s 自收且点背景穿透，不抢战内/待选焦点）。

### 交付块 2：样板间 4 —— 器阵 · 藏剑阁（含锋芒推演）与星宫请星台（含双人初缘）（按 `05` §7）

3. **终结 6 层 273px 叠头（G0/R01 硬闸门）**：
   - 重构 `ArmoryDomainHub.tsx` 进入 `data-ui="v16"`：顶部 `P01 SkyHud`（≤72px）+ 舞台内单行 `P03 SceneSeal`（藏剑阁/请星台同域切换入口 + 右侧直达另一殿），**手机端 390×844 顶部总导航高度严格 ≤ 112px**（桌面 ≤ 96px）！
   - 铸剑、铭纹（含 `refining:affixes` / `refining:payment`）、历世器录、共鸣、资粮、心愿与布阵必须在各自真实披露资格下全部可达，绝不删功能。

4. **藏剑阁实物舞台 & 锋芒推演（`src/components/relic/Stage.tsx` & `InvestmentReading.tsx`）**：
   - 常态全幅青绿竹帘兵架舞台，中央展示实装主兵（256–288px），底部同槽 3 格 + 更多；点选候选进入「左现用 / 右候选」同槽对比态，真实列出 `↑ 实得` 与 `↓ 失去`，移渡开关走 `P09 JadeControl`，换上与强化分两次明确决定（`3 输入 / 0 换面`）。
   - 锋芒推演（`InvestmentReading.tsx`）用 `P07 JadeLedger` + `P09` 档位切换呈现，**只在打开时按需调用 `readInvestment`**，严格保留 `'investment-level-' + q.to` 与 `investment-open` 及 `aria-pressed`，败报只读来路绝不挂购买按钮（`K02` / `K03` / `K23`）。

5. **星宫请星台 & 双人初缘 & 揭示落印（`StarCallAltar.tsx`、`FirstBond.tsx`、`StarCallRevealModal.tsx`、`StarGuardianRoster.tsx`）**：
   - 单人全幅观星台主角展示，池签/资粮/双初缘/布阵/保底余抽轻量贴边，常驻钱包绝不增加第四币（`K17`）。
   - 首礼 10 枚令与请星严格分离；双人初缘（`FirstBond.tsx`）走 `P06` 全高名册，保留 `first-bond` 与 `first-bond-confirm`，2 人选齐显式确认一次，确认不代抽（`K15`）。
   - 揭示卡用 `P12` + `P10`，满队上阵前明确写「将换下 {实际队首}」，跳过按钮下方绝不放再抽键，真实区分本体/重复/道痕/折算。

### 交付块 3：落地 `02` §3 全部 30 组核心声线改写（清扫黑榜禁词）

6. **按 `02-NARRATIVE-AND-VOICE-BIBLE.md` §3 逐条落地 30 组真实文案改写**（涵盖 `DomainTopHud`、`ResourceBook`、`TowerThreshold`、`PracticeEntry`、`PracticeRoom`、`strongTutorials`、`CultivationHub`、`OfflineBriefingModal`、`homecoming`、`diagnosis.raw`、`DefeatLesson`、`InvestmentReading`、`Delegation`、`ActiveInvitation`、`StarCallAltar`、`FirstBond`、`StudyLedger`、`CodexPanel`、`ClonePanel`）：
   - **重要避碰**：若 `DomainTopHud` / `TowerThreshold` / `PracticeEntry` / `PracticeRoom` / `CultivationHub` 已由 Astra #2 迁移并改写，以 `origin/v16/foundation` 当前源码为准只补漏未改完的条目，避免覆盖 Astra #2 的布局代码。
   - **交付检查**：每改一条，必须同时保留 `02` §3 末列要求“必须一起保留”的数值、单位、余量、读屏无障碍名与边界条件；**绝不破坏依赖特定关键词的既有引擎/文案测试**（若旧 UI 测试断言了旧财务黑话如“已入账/淬锋试算”，同步更新对应 UI 测试并在提交说明中逐条登记，绝不放宽逻辑断言）。

---

## 二、铁律红线（触碰任一条即退回）

1. **100% 复用 `src/components/system/` 的 `P01–P12` 原语与 `src/styles/system/` 的 `--wd-*` tokens**：新代码 **0 条 `!important`**、**0 个业务层裸 `<select>`/`<input>`/`<details>`/`<summary>`/`<fieldset>`**、严禁私造第二套按钮或弹窗皮。
2. **绝不修改数值、掉率、保底、初缘、定价、离线切片与存档引擎核心逻辑**（`K01–K26` 全保真）。
3. **52 处 `data-testid` 站位零丢失、零伪造**（重点自检 `OfflineBriefingModal` 7 站、`ActiveInvitation` 3 站、`FirstBond` 2 站、`InvestmentReading` 2 站、`Delegation` 6 站）。
4. **双端完整适配**：手机 `390×844` 竖屏单手流畅 + 桌面 `1280×800` 真三栏宽屏画卷（左目录/候选、中大画幅器物/人物、右玉简推演/逐笔账）。
5. **绝对禁词清零**：在你改动的所有可见界面文本、占位、`aria-label` 与动态模板中，黑榜词（“已入账/已到账/留款/余款/折合承伤能力/投资回报/报价/核价/未获准前不投料/零写档/快照无法复核/原局种子/试借裸卡/原生来袭/战力不足”等）命中数为 **0**。

---

## 三、交付验收命令与提交汇报要求

```bash
export PATH="/opt/homebrew/opt/node@24/bin:$PATH"
npm run typecheck
npm run test
npm run build
```
推送前必须确保 `typecheck`、全仓 `vitest` 与 `build` 全部通过，并在回复中提供：
1. Commit hash 与改动文件清单；
2. 30 组核心声线改写逐条落点对照表（注明哪些更新了旧 UI 文本断言）；
3. 器阵移动头部实测高度构成说明（确保 ≤ 112px）；
4. 样板间 3 & 4 新增自动化测试用例列表与结果。
