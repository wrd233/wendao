# Wave 3 派工任务书 · GPT 6.3 Astra #2
## 任务代号：V16-W3-ASTRA2 · G1 唯一设计系统原语层 + G2a 样板间 1（演武）与样板间 2（修行）

> **远程仓库**：`https://github.com/wrd233/wendao.git`（`origin`）  
> **Git 协作起点**：
> ```bash
> git fetch origin
> git checkout -B v16/build-system-protos-a origin/v16/foundation
> ```
> **交付与推送**：完成后在 `v16/build-system-protos-a` 分支跑通全量验证，提交并执行 `git push -u origin v16/build-system-protos-a`（**严禁直接推主分支或合并到 `v16/experience-research` / `v15/integration`**）。  
> **前置必读（已正式定宪，严格执行，不再重新调研）**：
> 1. `docs/v16-research/constitution/V16-EXECUTION-ROADMAP.md`（总导演裁决与施工闸门）
> 2. `docs/v16-research/constitution/03-VISUAL-AND-ART-DIRECTION-BIBLE.md`（宇宙 A 青绿晨曦色板、字号与动效规格）
> 3. `docs/v16-research/constitution/05-DESIGN-SYSTEM-AND-HERO-PROTOTYPES.md`（核心蓝图：`@layer` + `data-ui="v16"` 隔离、`P01–P12` 十二原语、样板间 1 & 2 像素线框）
> 4. `docs/v16-research/constitution/01-EXPERIENCE-AND-GAMEFEEL-CONSTITUTION.md`（硬红线 `R01–R15`、`K01–K26` 与 `52` 处 `data-testid` 清单）
> 5. `docs/v16-research/constitution/02-NARRATIVE-AND-VOICE-BIBLE.md`（禁词红黑榜，确保你写的所有新按钮/提示零禁词）

---

## 一、你的核心使命与执行顺序

你是 V16 的 **首席设计系统架构师与首批样板间主程**。你必须严格按 **「先 G1 底座、再 G2a 样板间 1 & 2」** 的顺序分两个清晰 commit 阶梯推进（强烈建议在完成 G1 时先做一个阶段 commit 并确认无误，这样若总导演需提前合并 G1 给 Astra #1 开工，可直接 cherry-pick 或先合 G1）：

### 阶段 A（G1）：建立唯一设计系统与十二个标准原语（`P01–P12`）

1. **样式层唯一入口与双代宿主隔离（严格按 `05` §1.2–1.3）**：
   - 创建 `src/styles/system/index.css`、`reset.css`、`tokens.css`、`base.css`、`primitives.css`、`a11y.css`。
   - 严格使用 `@layer legacy, reset, tokens, base, scenes, primitives, a11y;`；确保新样式全部锚定 `:where([data-ui="v16"])`，让旧 `v15` 样式与新 `v16` DOM 彻底隔离，**新代码 `!important` 数量必须为 0**。
   - **禁止**破坏未迁移的旧页面（`data-ui="v15"` 仍可正常渲染，绝不可一次删光旧 CSS 导致全站崩坏）。
   - `tokens.css` 落地 `03` 圣经的唯一 `--wd-*` 语义色板（晨曦天青 `#d8ece9` / 宣纸 `#f6edd7` / 墨青 `#183639` / 鎏金 / 青玉 / 朱砂 / 幽紫）、5 档字号阶梯（`t1..t5`）、4px 间距阶梯、安全区与 390×844 / 1280×800 栅格变量、60fps 与 `prefers-reduced-motion` 静帧代币。
   - 桌面 `1280×800` 在壳层直接支持 **真三栏宽屏画卷**（顶 `64` / 底 `64` / 左 `256` 路径与目录 / 中 `704` 大画幅活景舞台 / 右 `320–400` 玉简与配装）；手机 `390×844` 守住 **72 / 628 / 80 / 64** 与安全区单处扣减。

2. **全站 12 个唯一标准 UI 原语组件（`src/components/system/index.ts`）**：
   - 唯一公开导出 `P01–P12`：
     - `P01` `SkyHud`（极简顶栏：72px 一行、境气合一、石与破境留石合一、器魄仅实装可成长主兵时显现、≤1 动态缺口、信印、设置；禁二排钱包）
     - `P02` `DomainDock`（对称底栏：64px、严格按 `evaluateDomainTabs` 真显露集 2→3→5 居中、雾锁可查条件）
     - `P03` `SceneSeal`（浮景标题印：左上 44px、展开纹进同域目录，不再横铺一排旧 tab）
     - `P04` `OneLine`（单行微状态条：阻断原因 > 风险/价格 > 进度 > 下一解锁）
     - `P05` `Action`（四级动作：`rite` 鎏金破境 / `battle` 青玉主战 / `secondary` 墨玉次级 / `link` 轻量文字链，原生 `button/a`，带按下/禁用/失焦取消与 K23 回执配合能力）
     - `P06` `SilkScroll`（暖宣卷轴浮层：原生 `dialog` / 焦点陷阱 / Esc 与遮罩同起同落 / 焦点归还 / `data-local-scroll`）
     - `P07` `JadeLedger`（玉简账本抽屉：手机半抽或全读、桌面右案，承载 L2 公式/来源/前后值/推演）
     - `P08` `ObjectSlot`（物品器物格：唯一品阶框与装上/未得/锁定/待选/预览/失败简影语义）
     - `P09` `JadeControl`（步进器、开关、单多选、封装输入：彻底替代业务层裸 `<select>` / `<input>` / `<fieldset>`）
     - `P10` `LootTray`（开箱战利品托盘：已入账 vs 待择 vs 折算，无阻塞 720ms 掀盖且支持跳过）
     - `P11` `VoiceStrip`（立绘气泡对话条：半身探边、2 行短句、点背景穿透不截击）
     - `P12` `RiteStamp`（仪式落印卡：胜/败/收手/破境/开匣/试演各自印形与因果证据）
   - 为 `P01–P12` 编写隔离单测（`src/components/system/systemPrimitives.test.tsx`），验证语义角色、零裸表单泄漏、键盘/减动/缺省回退。

---

### 阶段 B（G2a）：落地样板间 1（演武）与样板间 2（修行）

3. **样板间 1：演武 · 锁妖塔首页、实战衔接、胜败结算与心镜演武（按 `05` §4）**：
   - 将塔前首页（`CombatPanel` / `TowerThreshold`）、终局战报（`TowerOverlay` / `GrandTowerWidgets` / `DefeatLesson`）与心镜演武（`PracticeEntry` / `PracticeRoom`）迁入 `data-ui="v16"` + `P01–P12`。
   - **视觉与呼吸感**：全出血景深塔岛舞台，彻底消灭 F0 塔前连续三条深褐横条与 72–102 旧 `SceneFrame` 叠头；非世界元素初态遮挡 `≤ 18%`；F0 首帧直见塔门与「连闯 1-1」青玉主键，1 击开战。
   - **心镜演武（`PracticeRoom`）**：
     - 彻底移除 `<select>` 原生下拉（改用 `P09` + `P08` 双护道阵位选择器）；
     - 完整保留 `PracticeEntry` 与 `PracticeRoom` 的全部 `data-testid`（`defeat-diagnosis`、`practice-entry`、`practice-exit`、`practice-ready`、`exam-manual`、`exam-auto`、`exam-local-mute`、`practice-change-one`、`practice-diff`、`practice-start`、`exam-trace`、`practice-result`、`practice-result-review`）与 `data-practice-active="true"`、`data-encounter-id`；
     - 保持 `K10` 绝对零写档、零扣丹、零掉落、零首通。
   - **实战与考校**：严保 `InkDuel` / `WorldBossStage` / `ExamRail` / `DuelControls` 输入链与 `practice-stage` / `practice-pause` / `exam-paused` / `exam-resume` / `exam-opening` / `exam-response` / `exam-result` 全部 `data-testid` 及 8 题开闭窗精确帧行为（`K05–K09`、`K24–K25`）。

4. **样板间 2：修行 · 坐禅破境（晨曦青绿活景）与经脉脉道（按 `05` §5）**：
   - 将 `CultivationHub`、`CloudSeat`、`MeridianPanel` 迁入 `data-ui="v16"` + `P01–P12`。
   - 消灭旧 `72–117` 修行子签栏与 `148px` 经脉叠头，改为左上 `P03`「修行」+ 轻灵直达「经脉脉道」，中央晨曦青绿大景配打坐旅人（支持自然切换当前实景与新校样），丹田气环与环外条件扣分开可读。
   - **交互与手势红线**：吐纳与长按沿用 `useHoldRepeat` 且放开/失焦/后台零补击；气满缺石/缺关与可发起四态一眼分明；溢灵淬体 0 收益不扣（`K14`）；冲穴完成当帧重读破境就绪性，不误触连扣；经脉节点触区 `≥ 44px` 且支持方向键/Tab/Enter。
   - 接入 `P01 SkyHud` 与 `P02 DomainDock` 在演武、修行两个已迁主域生效，完整保留 `v15-motion-mode`、`v15-home`、`wallet-core-item`、`wallet-gap`、`wallet-detail` 与 `data-resource` / `data-v15-persistent-resource` 语义。

---

## 二、铁律红线（触碰任一条即退回）

1. **绝不修改任何数值/战斗/存档引擎规则**（`src/engine/` 下除纯只读展示辅助外严禁改算法；V22 存档键 `wendao_changsheng_save_v1`、`K01–K26` 100% 保持原真）。
2. **绝不遗失或伪造 `52` 处 `data-testid` 站位**（特别核对 `App`、`DomainTopHud`、`PracticeEntry`、`PracticeRoom`、`ExamRail`、`InkDuel`）。
3. **新代码 `0` 条 `!important`、`0` 个业务裸 `<select>`/`<input>`/`<details>`/`<summary>`/`<fieldset>`、`0` 条黑榜禁词**（严禁“已入账/留款/零写档/快照无法复核/报价/战力不足”等旧词）。
4. **不动样板间 3（`OfflineBriefingModal` / `ActiveInvitation` / 叙事脚本）和样板间 4（`ArmoryDomainHub` / `Stage` / `InvestmentReading` / `StarCallAltar` / `FirstBond`）的业务逻辑**——这些属于 Astra #1 的独立分支 `v16/build-protos-b-narrative`，严防合并冲突！
5. **只用已存在资产路径或按现有 fallback 安全降级**，不要在未生成的新文件路径上硬写导致 404 裂图。

---

## 三、交付验收命令与提交汇报要求

在 macOS 上务必启用 Homebrew Node 24（若在其他 OS 请使用 Node 24）：
```bash
export PATH="/opt/homebrew/opt/node@24/bin:$PATH"
npm run typecheck
npm run test
npm run build
```
推送前必须确保：
- `npm run typecheck` **0 errors**；
- `npm run test` **全仓 Vitest 通过**（包含你新增的 `P01–P12` 与样板间 1/2 测试）；
- `npm run build` **0 errors**；
- 在提交说明与回复中清晰列出：① G1 与 G2a 各自 commit hash；② `P01–P12` 导出签名清单（供 Astra #1 无缝对接）；③ 新增测试结果；④ 未改动引擎与 `52` 锚点自查结论。
