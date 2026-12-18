# 隔夜记得目标，不把旧匣算成新奖

**已正式生效。** 同一存档会话已经收到的闭关收益，不因系统时钟退后、又保存了一次而重发。未改变生产率、价格、玩法权限、V21 字段或既有存档原件。

**可调用待接。** 在 C 的懒加载游戏界面使用下方只读观察器；旧的 `currentReturn(options?)` 原样保留。观察器不负责结算、保存、开匣或认为玩家已经学会某个动作。

```ts
import { useWorldStore } from '../../store/worldStore';
import { watchJourneyReturn } from '../../engine/returnLedger/continuity';

// 在玩家离开前订阅一次。Store 会在正式返回操作已成功后一次通知。
const returns = watchJourneyReturn(useWorldStore);
// 原来的 resumeFromBackground 只由游戏生命周期调用一次，不在这里再调。
const view = returns.read();
view.journal.action;                   // 当下唯一主建议，可以是 null
view.current.intent;                   // 此刻保存的追踪与已有战斗配置
view.atReturn?.whenLeft;                // 本次离开时确认的选择，不等于自动学会
view.atReturn?.choiceAdded;             // 本次新增选物匣；不是当前队列长度
view.atReturn?.longevityAdded;          // 本次由超时凝成的岁华匣；不是已存匣数
view.current.inventory;                // 当前、仍可另行处理的权益
returns.stop();                        // 宿主卸载时解除订阅
```

调用次序是先看见**真实 Store 的连续提交**，再读一条当前建议，不需要第二个引导表。比如已追踪器魂，闭关一夜后仍对应 `{kind:'dao',id:'gear_soul'}`；关闭追踪返回空，不会因为有库存而强迫开匣。正在使用的塔阵/已穿戴装备仅在有实际开局记录时列为配置，不凭它断言上局胜负或玩家亲手点过什么。

- `status=observed` 时，`before/after` 冻结在结算的那一刻。后来选择旧匣里的一件、开岁华匣、消费，都会改变当前库存，但不倒写昨夜。老选物匣身份、三项内容及候选顺序都不变，排在后面的方向仍按 V21 的 FIFO 保留；剩余数量不能当新增。旧首匣被替换，即使选项相同或只是前缀相同，也返回 `choiceAdded:null`。
- 观察器中途挂载、存档切换、换世、历史弹窗被复制、关闭弹窗、模拟而无真实时间窗时，可能只有 `current-only`，`atReturn:null`。仍能展示当前追踪、可支配权益；不拿今天的库存编昨夜收支。关闭观察器后为 `closed`。不新增持久化数据，跨浏览器或历史 V21 不承诺还原未记录的临时目标。
- 选物匣和岁华匣不能相加，且不要从本接口直接结算。前者仍走 `readArenaChoice / claimArenaChoice` 的原生票据；后者走 `openLongevityChest`。已失效、不同存档、重复确认不得二次领取。

## 可复验结果

**实测反例。** 从固定基点、种子 17 的同一金丹合成档分叉：8 小时自然出关得到 496 石、120 次扫荡；把墙钟拨回 1 小时，保存，再把原返回事件迟送 1 ms。不是改变资源期望值，而是通过正式 Store 运行以下两条路径：

|回拨后发生的真实操作|基点：迟到回调多给|本次：迟到回调多给|
|---|---:|---:|
|普通自动保存 `saveNow`|496 石，120 次扫荡|0 石，0 次|
|打开 1 个既有岁华匣，再保存|496 石，120 次扫荡|0 石，0 次|

基点把已结算的时间戳随设备钟写回过去，迟到回调被当作未付；现在普通保存和需要落盘的实际操作都只在成功写入后保留结算时间高水位。开旧匣本身合法得到的 160 石不撤销（571→731；重送后仍为 731）。写满先失败，不显示新回执、不占用本次返回；修复写入后重试一次，原文件在上一档中。未来时间戳的显式导入仍由原 V21 读档器裁到当下，导入当下不重复产出。本改动不是防篡改的网络时钟；重新导入旧备份或回拨后跨进程重开，仍按既有读档策略，不声称能鉴别所有设备改时。

**第五层的第二天。** 17 / 42 / 73 三份从 `createInitialState` 新建的 V21，都用真正的 `beginInk → launchInk → runInkDuel → settleInk` 前四层，第四层才取得流莹丝剑。实际察看并佩带后，第五层不出招都在 710/120 秒败退，未发通关物。17 和 73 换回青竹、42 自选保留流莹，均不花石；八小时后前沿仍指向第 5 层，当前及重读 V21 的配置与所选原物一致。启用游戏已有托管，三份在同敌重战分别 1,014 / 618 / 1,014 个 120 Hz 步获胜并收到第五层的重刀。手动无输入与主动托管是**不同打法**，不可据此宣称仅换剑保证获胜。旧的选层、实际配置、玩家自愿改法三者分开；这个驱动是正式 Store 调用，不借调试页面充当实拍。

**同型原物。** 另从零档以正式 `previewOriginalAction23 → commitOriginalAction23` 平锻两柄青竹，实际共扣 24 石、2 青灵草，初始那柄仍在。点名佩带第二件后离开，归来再改佩第一件：`atReturn.whenLeft.wornOriginals.weapon` 始终为离开时的 `r2`，实时和重开后的同字段在 `current.intent` 中为 `r1`。种类相同不意味着能把一柄的身份/归属/记录贴给另一柄；未记载原物的数据返回未知，不由 A 代 B 建物。

**八小时对账。** 种子 17/42/73 各走雅韵/清简/极静。第一组为研究用金丹档，起始 2 份已排队选物权（真实生成）和 2 个此前闭关已挣到的岁华匣。9/9 均保留原选项顺序，本夜两类都新增 0。重送返回后完整 V21 同字节；再通过正式动作各开一件，票据重用被拒，刷新仍分别剩一份。档位、模式与持久选择均有逐笔样本。第二组沿用 V8-23A 的十层田炉合成初态，现实验独立重建：同样三种子/三档，在线 480 个 60 秒步、整段离线、每段重读 V21（分别 56/47/48 段），期末均为 571 石、37 草、61 丹。比较资产、在制进度、器物/星级、两类匣、扫荡序号及各随机流；整数与对象精确，连续量绝对 1e-7 + 相对 1e-12。这是同一生产预算的受控对比，并非「所有玩法免费刷新」等不同访次政策相同。后台绘制与设备手感另见浏览器报告。

```sh
node docs/development/V8-24A/return-audit.mjs
# 基点与当前需安装各自原锁；输出必须是新文件
node docs/development/V8-24A/return-audit.mjs --baseline "$BASE_CHECKOUT" --out "$NEW_OUTPUT"
npm run test -- src/engine/returnLedger src/engine/offlineEngine.test.ts src/engine/offlineReturnEngine.test.ts src/store/saveSession.test.ts
node docs/development/V8-24A/return-audit.mjs --inject old-box       # 退出 1：return.choice.addedDuringAbsence
node docs/development/V8-24A/return-audit.mjs --inject offline-double # 退出 1：return.duplicate.window
```

负例一故意把全部旧首匣和排队数报为新获；负例二将已获收益的起算点拨回旧边界，再调用正式离线引擎，不是仅在表格里改个数字。审计包 `return/verified.json` 保留 9 份输入、回读、经济字段、切段、当前及原先的完整 V21、实际扣付与两版回拨记录；另有原缺陷的失败日志、负例失败字段及简表。不接触真实玩家档。
