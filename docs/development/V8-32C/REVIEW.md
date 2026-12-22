# V8-32C · 锁妖塔与藏剑阁复核

基线 `874a4e0e5e7afe2f4375a1a663e0158b8817e783`。独立工作树，分支 `codex/v8-32c-tower-step2-and-gear-shell`。

## 交付边界

- 首层胜利页在已开阁或可破境时暂停自动连战。玩家可以通过正式破境动作进入锋芒，也可继续登塔或收招。没有改动境界表。
- 第三层只在核验实战胜利、前沿从 2 推到 3、尚未集齐双兵时发匣。重打、扫荡、跳层、导入已通关旧档不补发。第四、五层的自然掉落未改。两件选项使用 tower: 前缀查原物品，仍由 claimArenaChoice 按原票据领取。图鉴枚举的普通择宝目录仍为 37 件，擂台按 relic: 查询的候选池不变。
- V21 原有队首允许指定的二元组，队尾允许 tower-weapons。已有待领匣时在末尾追加，轮到时直接生成固定二选一，不消耗随机数。未增加字段，未改存档版本或 saveEngine。保存重读后用真实票据逐匣领取，验证拒绝失效票、重复领取、伪造选项和旧队列重排。
- 兼容取舍来自 turn24.test.ts 对原有奖励的检查。若第四、五层自然掉落刚好集齐两件，仅撤下还在排队的首兵引导。已到队首的二选一可以继续领取。收据逐项验证原队首和移除位置前后的普通匣。原链式账本只能从队首扣减，故这一步将 discarded 记为 null，链式复核会失去剩余匣的来源归属，避免误报旧队首被丢弃。玩家存档中的旧匣与顺序均保留。
- 藏剑阁在原件视图保留确认单、试演和取消。锋芒默认展示强化及回塔，形态下可进功法、套装与支持塑形的自由炼器，铭纹依金丹或旧词条、雷痕显现，器传收纳立契。炼气初见从名称旁或器物画像查看履历。底部最多四项。未改 BridgeView、forge28、原件写入、存档、文案设计源或脚本目录。
- 仅现代多波战按筑基派生二阶。去程未动，回程以纠偏后方向为轴偏转 ±22°，同一回程按目标去重。劈中起算 120 刻内，受击按原防御后乘 0.65，首次有效接触向来源发射四步反震，基础攻击 65%、削韧 3，走次级伤害。特效占用原有绘制预算并由原刻循环回收。

## 数值与确定性

运行 `node docs/development/V8-32C/compare.mjs`。脚本从 Git 读取冻结实现，对照五兵形、六层位的炼气、经典和不应进化的多波或王关，共 110 组日志和结局逐字相同。二阶另测单刻、每帧 37 刻、无头重放。交叠单体净增 0%，两侧独立目标各 55%。护弧测试中同为 10 点的预警和投射均结算 6.5，过期后第三击按原甲式截击结算 7.8，整轮只发一束反震。

固定种子 17，筑基御剑甲式托管，玩家血量设为 100 万以排除死亡。同组敌方总血量固定，表中有效输出指单位时间清掉的血量。不同站位和击杀顺序下提速并不恒定。

| 层 | 总血量 | 一阶刻数 | 二阶刻数 | 耗时缩短 | 有效输出变化 |
|---|---:|---:|---:|---:|---:|
| 1 | 3200 | 978 | 1098 | −12.3% | −10.9% |
| 2 | 1600 | 601 | 498 | 17.1% | +20.7% |
| 3 | 3200 | 1338 | 1134 | 15.2% | +18.0% |
| 4 | 1600 | 858 | 654 | 23.8% | +31.2% |
| 8 | 1600 | 738 | 601 | 18.6% | +22.8% |
| 9 | 3200 | 1338 | 1098 | 17.9% | +21.9% |
| 11 | 800 | 294 | 378 | −28.6% | −22.2% |
| 13 | 1600 | 738 | 601 | 18.6% | +22.8% |
| 24 | 1600 | 978 | 774 | 20.9% | +26.4% |

## 生产预览

从仓库根运行 `npm run preview -- --port 43289` 和 `node docs/development/V8-32C/browser.mjs`。可用 PW_PATH 指定 Playwright。独立 Chromium 上下文、手机触摸模拟、减少动态效果，未接触玩家存档。首层起点已开启战斗、160 灵气、360 灵石，实点入塔、破境、强化、确认、回塔、续战至择宝，桌面 17.428 秒、手机 17.362 秒。时间包含页面加载，未覆盖从零吐纳或真人操作。双端 console error 和 pageerror 均为 0。独立第三层用例先暂缓并刷新，再从山顶择宝，核对两件选项顺序。桌面选流莹丝剑，手机选玄铁重刀。领取后第二次刷新，核对仅所选武器入库且待领匣清空。另在已有三选一和一份雷系待领匣时实打第三层，双端确认旧队首不变，刷新后依次打开三选一、三选一、固定二选一，最终流莹丝剑入库且队首清空。未在物理手机或穷举全部旧档组合验收。

### 旧档、课程与键盘补测

- 运行 `node docs/development/V8-32C/legacy.mjs`，同一生产预览和双端配置。读 V8-28B 的 world17.v21.json，确认携带 8 痕的原本命可以预览解契再取消，炼化第 1 痕并反悔，随后自由炼器试演、确认落锤、刷新并按原件 ID 复核已装招式。
- 第二份使用已有 freshTwinState 和 actLives、apply 构造三件青竹剑，其中 r1 借予弟子。先取消收回，再确认收回。给 r2 加锁，确认 r1 未锁，再解锁。全部写入仅发生在独立浏览器上下文。
- 课程补测曾复现先上“初立本命”再开“改招试演”时误判不能塑形。原因是课程在布局阶段查找按钮，原先的普通 effect 尚未换页。改为按当前课程即时显示次页入口，双端确认两次聚光都能定位，问剑牌局一键练手可开。形态页用 Enter 进入功法和套装，确认 gear-techniques 与 gear-sets 均聚光且收到键盘焦点。补测均无控制台和页面错误。

| 场景 | 1280×800 | 390×844 |
|---|---|---|
| 首层破境 | [桌面](desktop-first.jpg) | [手机](phone-first.jpg) |
| 兵刃二选一 | [桌面](desktop-pick.jpg) | [手机](phone-pick.jpg) |
| 炼气锋芒 | [桌面](desktop-qi.jpg) | [手机](phone-qi.jpg) |
| 筑基形态 | [桌面](desktop-foundation.jpg) | [手机](phone-foundation.jpg) |
| 金丹铭纹 | [桌面](desktop-core.jpg) | [手机](phone-core.jpg) |
| 双锋折影 | [桌面](desktop-sword.jpg) | [手机](phone-sword.jpg) |
| 镇山护弧 | [桌面](desktop-blade.jpg) | [手机](phone-blade.jpg) |

## 验证与改动清单

本机 Homebrew 指定路径不存在，使用隔离 Node 24.24.0 和 npm ci。新增测试覆盖二阶战斗、藏剑展示和队列兼容。三个专项文件合计 26 项通过。未改既有测试内容、超时或配置。并行构建期间曾有 5 秒超时，最终将构建和全量测试串行，测试命令使用 `VITEST_MAX_WORKERS=3 npm run test`。

- 全量运行 284 个文件、2594 项全部通过，耗时 124.16 秒。
- npm run typecheck 与 npm run build 通过。Vite 提示 world-data 与 world-rules 循环分块，未改构建配置。
- `node tiandao/validate.mjs src/data/tiandaoArcs/*.json` 通过 3 卷，拒收 0 卷。
- `node src/engine/meridianDao/audit.ts` 正常退出。运行 `node docs/development/V8-13A/projection-audit.mjs` 通过 280 局、5425 步。
- 冻结基线的 towerActions.test.ts 与本次文件前段逐字节相同，只在末尾追加用例。

| 路径 | 改动 |
|---|---|
| src/types/market.ts、src/types/game.ts | 授权兼容，扩展原队首与队尾取值 |
| src/engine/curatedPickEngine.ts | 授权兼容，固定选项、排队、出队及集齐判定 |
| src/engine/natalCraft/receipts/shared.ts、inspect.ts | 授权兼容，匹配指定二元组并验证队列变化 |
| src/store/towerActions.ts、towerActions.test.ts | 首胜触发、两件择取、旧票、重复与旧档 |
| src/engine/treasurePreview.ts、src/components/modals/CuratedPickModal.tsx、src/styles/tower-pick.css | 固定选项、说明与双栏 |
| src/components/panels/tower/TowerOverlay.tsx | 首层破境及强化入口 |
| src/components/relic/Stage.tsx、stage.css、src/components/panels/GearPanel.tsx、panels/tower/gearShell.test.tsx | 四线、次页、引导与渲染检查 |
| src/engine/towerFusion.ts、towerInk/{types,forms,exchange,step2Evolution.test}.ts、src/components/towerInk/paint.ts | 派生阶位、接触判定、护弧与绘制、回放对照 |
| docs/development/V8-32C | 复核、对照脚本、浏览器脚本及 14 张截图 |
