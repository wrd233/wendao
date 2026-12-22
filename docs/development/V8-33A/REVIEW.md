# V8-33A · 水墨面板首批验收

分支 `codex/v8-33a-game-ui-kit-batch1` 从 `2b49e173e436211fcef476899c7c31dc5daf6f2c` 创建。已核对该提交是抓取到的 `origin/feat/v8-living-world` 祖先。未修改引擎、Store、数据、路由、存档版本、依赖或既有测试。

## 建议先看手机对照

| 场景 | 390 × 844 | 1280 × 800 |
| --- | --- | --- |
| 藏剑阁 | [原版](before-phone-gear.jpg) → [新版](phone-gear.jpg) | [原版](before-desktop-gear.jpg) → [新版](desktop-gear.jpg) |
| 器物与兵形 | [玉简](phone-gear-jade.jpg) · [进化卡](phone-gear-evolution.jpg) | [玉简](desktop-gear-jade.jpg) · [进化卡](desktop-gear-evolution.jpg) |
| 强化 | [报价](phone-gear-quote.jpg) → [落锤](phone-gear-enhanced.jpg) | [报价](desktop-gear-quote.jpg) → [落锤](desktop-gear-enhanced.jpg) |
| 入塔备战 | [原版](before-phone-combat.jpg) → [新版](phone-combat.jpg) | [原版](before-desktop-combat.jpg) → [新版](desktop-combat.jpg) |
| 第五层首胜 | [原版](before-phone-combat-result.jpg) → [新版](phone-combat-result.jpg) | [原版](before-desktop-combat-result.jpg) → [新版](desktop-combat-result.jpg) |
| 仙途录 | [原版](before-phone-quest.jpg) → [卷章](phone-quest.jpg) · [领赏](phone-quest-side.jpg) | [原版](before-desktop-quest.jpg) → [卷章](desktop-quest.jpg) · [领赏](desktop-quest-side.jpg) |

生产预览使用独立 Chromium 上下文、固定时钟和测试档。手机为触控视口模拟，未使用实体手机。旧版在改动前构建并截图。主线第 2 层的固定奖励会自动发放，支线图另用已达到「青冥四宝考」首阶的记录演示手动领赏。高境界档回打第 5 层只用一帧，显示 0.01 息来自真实战斗 ticks。没有跨次最快时间字段，只比较本次进入场景以来的同层成绩。

## 交互与边界

- 藏剑阁以原件 ID 定位。顶栏保留问剑、换装与功法、战力明细。底栏从换装和强化切到取消与确认，报价和提交仍经过 previewOriginalAction23、commitOriginalAction23 及原有票据清理。增益显示实际的攻势或守势，未佩戴时注明生效条件。成功才播放原有音效。普通确认使用居中玉简，引导期间留在场景中以便聚光脚本查找。
- 备战沿用兵形、甲乙式的解锁判定和用丹规则。按入塔键先关闭备战页，经原有启动检查再开战。败退整备仍走 prepared。第一层保留破境去强化，普通层连战照旧，停留结算读取本段回执。试装与请教保留 BattleLoot 和 BridgeView，重复明细从托盘移除。
- 仙途录区分行迹和已领，保留选章、固定奖、章末二选一、宿敌、旧档补领、试炼、道阶及追踪。静态和动态说明见[原语规范](../../design/06-game-ui-kit-spec.md)。
- 浏览器检查覆盖双端选中态静态描边、格子最小尺寸、Tab、回车、Esc、遮罩、焦点归还、滚动后底栏坐标、取消后重新强化、试穿取消、器传保管、立契与自由炼器入口。另复跑 V8-32C 的炼气、筑基、高阶和首层至三层择宝流程，临时副本仅调整脚本导入路径和首胜按钮定位。未穷举老档全部不可逆处置。

## 结构与自动化

统计 `src/**/*.tsx` 中的字面量 `<details`，从 71 降至 51，净减 20。Stage 6、GearPanel 2、TowerPreparation 4、BuildRibbon 2、QuestScrollSheet 6、TowerOverlay 1 均清零。CombatPanel 本身为 0，实际结算在 TowerOverlay。七个文件均受源码守卫覆盖。

原 BuildRibbon.test.tsx 有两条静态 HTML 断言要求保留借灵和战印变化的折叠标记。JadePopover 的 staticReading 仅在无 document 的静态渲染中保留一处完整正文输出，已计入 51。浏览器用玉简。白名单外依赖 toggle 加载的旧组件在 JadeReading 打开时按原契约展开，未删它们的源码。首胜托盘实测无折叠节点。

| 校验 | 结果 |
| --- | --- |
| npm ci、npm run typecheck | 通过，Homebrew Node 24 |
| node scripts/audit-disclosure-budget.mjs | R1–R5 通过，混合回流 100/100 |
| npm run test | 286 个文件，2609 项通过，含 Chromium 原语交互 |
| node tiandao/validate.mjs src/data/tiandaoArcs/*.json | 3 卷通过，拒收 0 |
| node src/engine/meridianDao/audit.ts | 退出码 0 |
| node docs/development/V8-13A/projection-audit.mjs | 280 局，5425 步，退出码 0 |
| npm run build | 通过。基线和本版均有 world-data 与 world-rules 循环分块提示 |

浏览器依赖单独安装 Playwright 1.58.2，未改变仓库依赖。将 VITE_UI_PW 指向外部 Playwright 的 index.mjs 运行 Vitest 可启用原生对话框交互用例。未提供该变量时只跳过这一条。将 PW_PATH 指向 Playwright 包目录，URL 指向本地生产预览，执行 `node docs/development/V8-33A/browser.mjs` 可重拍。BASE=1 仅用于对照旧版构建。

最终双端脚本还检查了敌情玉简、甲乙式互换、战备丹与功法切签、调装比较、奖励格玉简、战后请教、桌面归山和手机续入第 6 层。减少动态效果时仍有静态描边，手机形态页的星级牌位于玉简键下方。Console error 和 PageError 均为 0。
