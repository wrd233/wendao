# 物从何处来，到手能做什么

本章对应增订工作书第四项。这里交的是场景按需调用的只读模块，不是背包页、存档扩展或替玩家扣费的通用执行器。旧的 `itemCatalog`、`itemAvailability`、Store 以及 V21 协议未改。以下证据来自程序生成的测试档，不含玩家档。

## 枚举结果与确实存在的空白

|类别|个数|容易混淆的边界|
|---|---:|---|
|法宝 / 功法|49 / 18|部位不是流派；借给宗门、赠与弟子、临时投影、仿品、真品、旧世记录分别读。普通库存没有逐件 UID。|
|成草 / 种子|19 / 16|一份成草不是种子；有 11 种只查到在田里付费播种，不能据此说背包多了一包种子。|
|丹药|108|基本、异方、自署温/清、上品、天品、战丹、三种废丹各按实物 ID 对账。学会方子不是得到丹。|
|图鉴|188|展示单条被动与组合缺件；点亮一条不补发该条所记器物。达成而未领的条数奖励需另行领取。|
|图纸 / 奇珍 / 星核 / 异火|14 / 30 / 14 / 5|图纸母本、摆放格、布局抄本是三件事；永久收集、装入槽位、正在生效也分开。|
|商品 / 残卷|80 / 4|商品 ID 是货号而非实物。匣只入待选队；残页达阈值发功法并保留余数。|
|资源|24|余额、派生数字、半自动消耗、待选队使用不同接口；声望不另设钱包。|

共 569 个 `kind:id`，复合键重复 0；20 个原始 ID、162 个显示名称跨条目重复。3 个商品同时在预约与奇货表声明：`curio:merchant_weights`、`curio:jade_calculator`、`curio:old_vault_key`，不是六件古玩。按“原料 → 真实产物”方向建立的 115 条转化边中未发现闭环；图鉴到器物的导航、基础与变体的双向链接没有假装是配方。

569 条都查得到至少一种有前提的获得规则、记载规则或现场购买资格，不等于 569 个随时可领取的东西。新建存档下，有 567 条既没有可立即执行的使用，也没有可立即执行的取得；逐件门槛和当下的拒绝理由在审计 JSON。随机寻宝、变异、上界掉落均标为可能，不承诺下一次出现。异火青莲对应的是十五层首领，不是“十五层以后任何一层必出”。从未记录的过去不猜：新档全表最近来源为 null。

- **七种草没有具名丹方/合成用料条目**：实体 ID 为 `black_jade_scales`、`heaven_reed`、`cloud_lotus`、`pearl_fern`、`heaven_orchid`、`immortal_peach`、`chaos_tea`。部分有图鉴被动；可用于已解锁的真实两味试方，但未匹配药对只会得废丹。表里的参考售价并无对应通用卖草动作，读法不造按钮。
- `arenaPrestige`、`bodyTemperExp`、`pillRefinedEssence` 没有独立的“消耗该永久数字”动作；`bossBreakStacks` 在真实首领战生效，并非界面消耗一次。`pendingCuratedPicks` 是头部加排队数，只有队首的三项可核验。排队方向不能推断下一匣三个 ID。
- 每种丹的可产性另走真实扣药开炉、签方资格、成色结算、入瓶函数：108/108 取得。生产实验控制火候、异火、已掌握配方与随机值，证明这些产物存在，不把受控出炉率当成日常爆率。
- 对 80 个 SKU 逐个将真实定义放入测试货位、核价、提交原引擎购买、对比到账并二次购买拒绝：80/80。资财不足时不假设下次重刷一定出货。旧器胚/已学功法重复购买另给成长、溢出和洗练/星级预览，不当作新增一件真器。

## 对接

```ts
import {
  readItemUse, readItemBatch, readSettlementUses, quoteItemAction,
  recheckItemAction, itemStoreCalls,
} from './engine/itemProvenance';

// sceneId 来自当前档槽/开档会话；换档、导入或跨世更新 epoch。
// revision 是宿主经济/库存修订戳，不要把两个存档的相同余额当相同会话。
const ctx = {
  now: observedClock, scope: { session: sceneId, epoch, revision },
  saveStatus: store.getState().saveStatus, battleActive,
};
const r = readItemUse(store.getState(), {kind:'seed', id:'crimson_ginseng'}, ctx);
const rows = readItemBatch(store.getState(), orderedItemRefs, ctx); // 保序；未知项 report=null，不累计押上旧库存

// 如果上游是交付六的 inspectSettlement：
const confirmed = readSettlementUses(before, after, inspected,
  {before: previousScope, after: currentScope}, transactionId, {...ctx, scope:currentScope});
// checked + 证据明晰 + 真入账才进入；负担、成长行、只见净差、旧存量、待选项不混进来。
```

**读返回什么。** `identity` 给种类/部位/流派；`access.equip.form` 是真品/仿品/投影；`physicalOwners` 单列原库存、宗门借用座、弟子真实赠物 UID、历史归档。`archivedGiftRecords` 逐条标出哪一世赠给谁以及当时 UID；旧世记载不声称那件实物还在、在谁手上，也不把 UID 贴给今世再得的一把真器。`gates` 中塔层、飞升、购买种子图鉴许可是来源条件，不冒充已有实物的装备条件。`classification` 区分现在能装、领取后能装、已经装上、可转化、可用、待领、图录、商品、只读等。存储失效或冲突一律不给可执行操作；保留 `access` 作只读说明。

`legalUses` 与 `legalAcquisition` 分别列使用与取得；`shortestUse` 在当前已验证的使用动作中按真实调用步数选最短，等长优先非破坏性，不表示概率最优或要自动执行。`Move.bill` 有现有量、所需量与绝对缺口；`detail`、`consequence` 说明到账、失去其他选项、占槽、换主、仅签入战前槽、废丹风险等。`blocked` 保留暂不可选动作和具体限制，`prerequisites` 可指出实际货架上此时付得起的一步补料，不假造无穷状态空间的“全局最短”。`rules` 与 `related` 则单独陈列条件来源、配方、图鉴与基础变体，**不是**按钮。

`recentSource` 只接相邻、同会话/世代、已有成功回执、指定实体且余额真正升高的单笔 `observeCredit`。验证返回的单笔凭据限本次运行使用；序列化的凭据本身不是证明，重开后须用前后档和原始事件重新验证。自由来源字符串、支付、修炼、原库存和只见净差不被当作物品见证；VI 必须传入完整的 checked 审计与确定依据；生成该审计的两个边界对象必须与现在读取的前后档相同。即便两档同样增加一件物品，上一档的审计也不能移用。仙坊成交另须同时核验同一货物/货位确已售出、成交额和钱包扣付吻合，以及该实体数额确实到账。相同 revision 出现矛盾来源、来源在未来、换档、跨世或净额不足以判断，返回空。重新打开界面若只剩一个叠堆，不能倒推出“刚才来自哪一层”。旧档中确有的 `lives.finds` 作为 `physicalOwners.recordedFind` 单独展示；它证明某次首次收获，不是账本最后一笔。

**点击必须重新比对。** `quoteItemAction(s, item, action, args, ctx)` 只给已经合法的用户选项发临时票；`recheckItemAction` 对新读的 Store 快照重新核验同一档、同世代/修订、实体、货位/报价/数量、购买权限、作物、药方、材料、队首等。顺序动作在两个边界检查：

```ts
const ticket = r && chosen && quoteItemAction(store.getState(), r.item, chosen.action, chosen.args, ctx);
if (!ticket) return; // 不因点开详情执行
for (const step of itemStoreCalls(chosen)) {
  const live = store.getState();
  if (recheckItemAction(live, ticket, getLiveContext(), step.check)) return; // 收回旧票
  // 这里只在用户确认后分派已有方法。例如：
  // selectBuilding('herb_plot') → selectSeed(种子ID) → clickCaveCell(行,列)。
  // 选择不要污染经济 revision；在最终扣付前仍要重新检查选择与原作物。
  // .store='worldStore' 用此 Store；'marketActions' 用已有 actGathering({session,merchantId,offerId})。
  // 不自动执行另一条后备路径，不在失败时盲重试。
}
```

默认不许覆盖已有作物；主动确认后方传 `allowReplaceCrop:true`。当前药方受托管时，另一方子的“选方”会中断寄炼，先明确解除再报价。先预测配方≠先开炉。雅集用真实、未兑现的在场茶帖跑一次纯 `resolveGathering` 对手付款与产物净差；没有特定场次不发行动票。不能从未鉴定鬼市货物的名字反推确定到账或提前承诺稀有物。

## 可重放真 Store 证据

以固定时钟/随机流、人工构造**前置条件**的 V21 新会话，调用产品实际 Store 并用本地内存替代浏览器存储；不是向个人存档或原游戏站点回灌奖励。下列数字均是这组夹具跑出来的实值。

|证据 JSON（交付包 items/stores）|从操作到结果|拒绝和重试|
|---|---|---|
|01-seed-harvest-furnace|405 灵石买参种，在田中消耗 1 颗；到时采出 1 株，另加 2 青灵草投入凝神丹炉。|临时加价 5、重复买、覆盖已有作物、建筑选择为空、提前采、重复采和重复开炉均未被报价当成成功。|
|02-dose|出 1 聚气丹，实服后灵气 +135517.2832、神识 +0、丹毒 +12，与原预览吻合。|一度移走瓶子不生效；恢复同一瓶后仅付一次。|
|03-blueprint|购听风剑阁图纸、建格、抄布局、拆后花 606 灵石重建；母本仍为 1。|重建格被其他作物占用时不覆盖；重试不二次付费。|
|04-shard-core|塔祭坛首清获得 2 星核碎，另 5 寻仙令，实际合成再装入第一星槽。|假重复首清无第二份；4 令拒绝，5 令成交，重合成拒绝。|
|05-duplicate-exchange|满星对象的两次真实十连分别累积 9、18 碎；支付 12 换指定法宝 `relic_star_cannon`，保留 6。核对逐抽明细与 VI 的逐项归因。|首个 9 不足，不跳过阈值；预览不走保底；令牌不足不发假的十项结果。|
|06-gift|将三星、精炼二的折云霜锋交给清玄，弟子持有 UID `1:qingxuan:relic_cloud_sword`；背包归零而旧藏仍在。|模拟写入空间不足时原物仍在；恢复后成功一次，第二次不可再赠。|
|07-clone-return|分身出行、后台返回后实得 1 参，快报实录 1 趟；可立即同两份配料开凝神方。|缺掉关键一株时旧票拒绝；补回、选方后二次核对、真实开炉。|
|08-current-tea-market|同场以 12 枚聚气丹从云岫换得 3 颗参种，走产品 `actGathering` 原子写入。|一场后旧帖无效，11 丹时拒绝，恢复 12 实付一回，再付无效。|

另有定时奇货刚过期、同价换 SKU、结构与金额完全相同的两份档案互不认可；每张票都经历异档、陈旧 revision 和不可写档拒绝。8 个 JSON 各含完整的合成起始档、主要步骤及最终档；`cases/` 提取出独立可复用的 16 个 V21 文件。这并非穷举一切存档组合：每一类都过真实注册表，八链走真实 Store，受控生产与报价覆盖上述 108/80 个 ID，其余条件来源按源码/表格注明，不假装已经逐件真人掉落。

## 复算

在仓库根目录、已有依赖下执行。CLI 只打开显式提供的文件，默认从新档构造，拒绝原始版本不为 21 的文件而不是悄悄迁移，没有网络、浏览器 Cookie 或个人档扫描。

```sh
node docs/development/V8-22B/items/audit.mjs --rows > catalog-569.json
node docs/development/V8-22B/items/audit.mjs --save /tmp/items/cases/03-blueprint-final.json --rows
node docs/development/V8-22B/items/audit.mjs --save /tmp/items/cases/06-gift-final.json --item relic relic_cloud_sword
V822B_ITEM_EVIDENCE=/tmp/items/stores ./node_modules/.bin/vitest run \
  src/engine/itemProvenance/provenance.test.ts docs/development/V8-22B/items/store-chains.test.ts --reporter=verbose
```

`audit` 是注册类别、重名、别名、生产图审计；`summary` 是**单一快照**的统计；`--rows` 展开每一条。固定档在逐条完整读完后还检查输入未变，并生成 SHA-256。前端只需在打开对应场景后按需 import；不主动注册到 App，也不将实验存档或全表 JSON 打进产品。

一键重放与打包前产物：`node docs/development/V8-22B/items/export.mjs /tmp/v822b-items-new`。输出目录必须不存在，避免误覆盖旧证据。它重新跑两项测试文件，导出 8 个过程、16 份起/终测试档、2 份逐条清册、1 份赠物特写及各文件 SHA-256。测试日志的耗时不属于游戏结果，明确不放入确定性哈希。

### 交接时的独立复核

在两组全新 Node/Vitest 进程中，一键重放的 27 份游戏结果与证据文件逐字节一致，抽样不是替代物。第四项自身 19/19 通过。独立接力还确认：拿另一交易的真实待选回执去解释“恰好同样增 1”的不同档，结果为空；裸 `unknown` 返回空；33 条可确定归属的正向记录仍然通过。三世清玄受赠的记录在后世仍能查到，但同名仿品、再次入手的真品都没有冒领旧 UID。完整复核输出见交付证据 `relay/crosscheck-final.json`。
