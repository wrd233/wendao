# B 线接线分册：目录、实物与当前可用性

总入口见 [CONTRACT.md](CONTRACT.md)。这是纯查询，不负责起名、绘制、发奖或保存。下列路径均相对仓根；技术标识不能作为玩家文案显示。

## 打开一件东西

只在已打开的场景/抽屉中导入，不能从首屏、Store 初始化或存档读取器导入全目录。

```ts
const { getItemIdentity, getMarketItemIdentity } = await import('./src/engine/itemCatalog');
const { getItemAvailability, recheckItemSequence } = await import('./src/engine/itemAvailability');
const { loadItemArt } = await import('./src/data/itemArt');
const id = 'relic_qingming_case';
const identity = getItemIdentity('relic', id);       // artifact，不是 weapon
const a = getItemAvailability(current, 'relic', id, { battleActive });
const image = await loadItemArt(identity?.artKey ?? null, 48);
// 商品牌号和入库身份证是两回事：三枚令，或者按方向开一个待择匣，而非直接领图录。
const tokens = getMarketItemIdentity('token:large');
const box = getMarketItemIdentity('codex:codex_herb_jade_orchid');
```

- **身份键**是 `kind + id`。例如同一个青灵草 ID 在 `herb` 和 `seed` 中含义不同。图录按 `codexId` 另查；图录解锁不是背包入账。`offer` 的 ID 是整个商品 SKU；不能把价格牌当一叠物资。功法不是法宝槽，品级与流派不决定部位。
- `listItemCatalog(kind?)` 是完整冻结配置目录。法宝 49（武器 14、防具 11、法器 13、饰品 11）；择宝全局 61 个选项，其中法宝 37；金丹样本抽到 32 种法宝，见 [奖励审计](reward-audit.json)。阶位限制作用于来源时，不得当成对已领装备的二次封禁。
- `sourceKey`、`sources`、`uses` 是给总控的真值位置/途径，不是实例掉落履历，也不是课金或下一局保证。实际物从哪里来须叠加本次同步收据。塔表配置层、扫荡门槛、飞升和学习条件在 `sourceGate` 各列；配置层并不代表必掉。章与支线来源按固定奖励表反向索引，仅说明目标匹配，**不再执行一套领奖资格判断**。
- `rarity/slot/archetype/codexId/glossaryKey/artKey` 没有相应事实时是 `null`。如丹药配置没有统一品级，不使用售价或低保反推。神识资源读 `state.spirit`，绝非六维里与其同名的神识属性；香火读 `sect.faith`，悟道点读 `talentPoints`。
- `presence` / `quantity` 表示当前余额、当前可辨的一份身份或非库存（null）；`history` 只承认本来存在的历史记录，否则 null。余额为零不代表从来没拿过；仓库没有个人首次拾取时刻。已见图录与本世拥有可以独立。威望是由历世胜者集合算出的读数；岁华匣合计不丢弃原档中分境界的桶，领取仍交原动作。
- `sceneOpen` 是现有场景门槛，`condition` 是来源与待选，`equip` 和 `use` 是动作门槛，三者不能互相覆盖。自然档和人为提前发放物资的合成档可以不同。不能从阵营、装备路径或 `towerAuto.enabled` 推断“玩家正在战斗”；如需动作状态，宿主传真实 `battleActive`。不传时描述的是非实战局内的规则可用性。
- `canEquipNow === null` 表示不是法宝穿戴（比如功法、货币）。`canUseNow === null` 表示无独立即时动作/须在相应系统指定用途，**不是“禁用”也不是“可点使用”**。对有多种用途的资源，`use` 仅列该查询确实可以评价的直接操作；例如灵石的单抽/十连是否可付，不代表所有花费均能/不能支付。草药提供真实配方的 `materialBills`，不会把草当种子。图纸可用看专属洞府、图纸、阵基空位/足迹和实付石；原丹房手动开炉不等于托管机的留草门槛。
- `equip.native/natal` 各有实际槽、原物和阻碍，`wouldReplace` 只指那个槽的**不同**旧物，`movedFrom` 防止把同一件法宝插成两份。`canEquip` 可对已佩同物为真（原动作允许同物幂等写槽），不是“推荐换装”。真正确认用 [试装接口](CONTRACT.md) 对持有、已装与快照复查。可穿不等于新、变强、切换兵形或玩家还没试过。
- `equip.form` 为 absent/true/replica/phantom；`recordedStars/recordedRefine` 是历史字段，仿品实时训练另用 `equipmentTraining`，不可拿记录星级骗出真器。`phantomStage/phantomBaseScale/activeInscription` 根据实际境界和精炼恢复程度；虚影阶段四的实战效力不等于已通过领取去掉虚影标记。`discipleId` 揭示留在 ownedRelics 中却已交弟子的物；`bound`、`boundAndWorn`、`inIndependentNatalSlot` 三列不同。
- `unlock` 列普通防具、孤剑提前、饰品和本命席的条件。普通防具 realmIndex 4；有孤剑完成记录的 realmIndex 2 可入；主动孤剑的“一件”上限另验。额外本命位通常 realm 4 + 器道 4 或 V20 永久既得，低于化神仍限绑定法宝。不可把普通影身和 V20 权益异化成另一个公共部位。
- 资料键不存在返回 null；严禁用相似名称在别的品类查到同一个对象。若该资产尚未通过 QA，应用应保留身份并尊重艺术索引的缺失状态，不以另件替代。

## 来源与去向的真实动作

`use[].mode === 'direct'` 的 `action` 是现有 Store 方法名；`args` 随动作名收窄，包括星核、异火和奇珍的实际 ID。不要自动选择第一个“可执行”的动作：炼魄、合丹、花费、抽取都须由玩家选择。预报不保存、不调用 Store、不消耗随机。特例：禁丹试炼能布置已持有的战备丹但不会在战斗中服下；丹道特异点的旧已配槽即使库存为空仍能实战触发，此时不能新装备该瓶。确认发奖或消费由原动作重新检查。

带 `mode: 'sequence'` 的两项是**有序的原动作清单**，不是 Store 上叫作 plant/brew 的方法。播种前先读受保护标记/原株/原种下时间/种子支付来源；格子原有植株须另获替换决定。选中建筑为空时，原 `clickCaveCell` 的含义是拆除，不能径直点击。选择新丹方可能解除原方托管；已有自动炉必须另走接管流程，不能拿开新炉预览代替。最小接线示例：

```ts
const plant = getItemAvailability(get(), 'seed', herbId)?.use.find(u => u.action === 'plant');
if (plant?.action === 'plant' && plant.ready && recheckItemSequence(get(), plant, {
    beforeSelection: true, allowReplaceCrop: playerApprovedReplacingThisCrop,
  }) === null) {
  const [seed, row, col] = plant.args;
  get().selectBuilding('herb_plot');
  get().selectSeed(seed);
  if (recheckItemSequence(get(), plant, { allowReplaceCrop: playerApprovedReplacingThisCrop }) === null)
    get().clickCaveCell(row, col);
}
const brew = getItemAvailability(get(), 'herb', herbId)?.use.find(
  u => u.action === 'brew' && u.args[0] === chosenRecipe
);
if (brew?.action === 'brew' && brew.ready && recheckItemSequence(get(), brew, { beforeSelection: true }) === null) {
  get().selectRecipe(chosenRecipe);
  if (recheckItemSequence(get(), brew) === null) get().craftPillNow();
}
```

## 现有画法与按字判断：总控的替换点

直接 `relicGlyph(relic)` 共有 15 个消费文件（下表含定义以外的全部直接调用文件）。当前 `src/components/visuals/InkGlyph.tsx:154` 先匹配中文词（葫芦/阵盘/鉴/环/印/鼎），再把剑流派或含“剑匣”画成剑，余者画挂饰，完全没有使用真实槽。下面是本线检查到的消费边界，**未在这些文件接入任何改动**。`R(id)` 表示 `getItemIdentity('relic', id)` → `getItemArtInfo/loadItemArt(artKey, 实际显示像素)`；有状态的画面再读 `getItemAvailability(s,'relic',id,{battleActive})`。一套 identity 同时给位置、图、品级与单件详情，不要另查中文。

|基线位置（src/components/ 下）|当前问题或差别|接线与回归|
|---|---|---|
|modals/CuratedPickModal.tsx · describeCuratedOption；modals/GachaRevealModal.tsx · resolveTreasureMeta|择宝用原名+流派画图、直接读星数评“提升”，抽取偶把未知法宝画剑|择宝先用 previewCuratedPick/Option，按 targetId 读 R；已发抽取按 DrawResultItem.kind/itemId 查。核对同为雷系的甲与枪、未穿的面。|
|panels/GearPanel.tsx · GearPanel 的槽、列表和详情；panels/tower/TowerPreparation.tsx 的套装格|武器先用独立 Armament，其他常落入 relicGlyph；准备把新物当升级易错|全部用 R；现身/替换与塔战预演交 previewLoadout，部位来自 native/natal 而非流派。|
|panels/RefiningPanel.tsx 三处；panels/ClonePanel.tsx 的巡天道印|淬炼列表、详情、碎片合成结果复用猜图|用原始选中法宝 ID；碎片和生成的道印分别读 resource:fragments 与 R。|
|panels/CodexPanel.tsx · codex ID 到 herbGlyph/relicGlyph 的表；chronicle/StoryGifts.tsx · RelicPicture|藏品、图鉴和送出后实物可用性被概念混用|图录条目按 codexId；示意法宝按其真实 ID 用 R；受赠图用赠与记录 ID，且弟子侧查 discipleId。|
|panels/AscensionScene.tsx；panels/prestige/FerryRitualBag.tsx|纪元传承候选与渡船行囊均用默认猜图|按传承或遗物的 kind/id 查；历史、虚影阶段、真器三列分开。|
|panels/market/marketProduct.ts · productGlyph/productSummary；panels/market/Gathering.tsx · paymentGlyph/Exchange|把洗练材料、星核和奇珍画作同符；器胚、以物易物摊位还用猜图|SKU 用 getMarketItemIdentity；核、碎片、卷、令包分别按 receipt；换物按真实交割 ID，标清 codex/curated 商品牌号实际排匣。|
|panels/market/ShardExchange.tsx；TargetPicker.tsx；SeekingMarket.tsx|兑换、定轨和当期目标各自取 relicGlyph|保留 kind，法宝读 R，功法读 category:technique；定轨标记不是实物；兑换前询问 resource:heavenShards 的具体选择。|
|panels/WeaponHall.tsx；hub/CloudSeat.tsx · Companion；visuals/Armament.tsx|已有 ID 驱动的器型（不是上述中文猜图），与其他图的表现不一|需要统一时，仅在对应懒加载场景以 R 取图，不得把 49 图或新目录静态导入 CloudSeat 首屏。|
|panels/tower/approach.ts · haul/describeHaul；towerRun.ts 的段结算；modals/OfflineBriefingModal.tsx · highlightTone|字符串推色及净数与单件掉落不是一套身份|同步快照按 readTowerSettlement/readOfflineLoot 等实际入口；仅显示汇总时保留未观察项。按返回 kind/id 查资源或物品，不读已格式化文字。|
|modals/DaoBodySheet.tsx · specialtyInventory 消费处；hub/HubMountain.tsx；modals/QuestScrollSheet.tsx；panels/ArenaPanel.tsx · prizeLabel/specialRewards|行囊用中文名称决定炼丹跳转与“悟道点/香火”；资源的图/文在仙山、章赏、擂台、门票不一|以真实资源键查询；保留“余额/本次获量/预计奖”三列。章赏只读同步 patch；擂台使用 previewArenaVictory 与 arenaVictoryReceipt。仙山冷入口不能同步引入本目录。|
|visuals/InkGlyph.tsx · herbGlyph；panels/AlchemyPanel.tsx、CavePanel.tsx、tower/TowerJourneys.tsx、tower/exploration/InkScrolls.tsx|草药按物种 ID 映原有植物 glyph；未列项共用图，库存与本次采获也常不同|herb/seed/pill 各按真 ID 读库存与 artKey。共用类别小图只表类别，不标作该物种独立原画。|

复核：`rg -n 'relicGlyph\(|herbGlyph\(' src/components` 与 `rg -n 'name ===|label.includes' src/components/modals/{DaoBodySheet,OfflineBriefingModal}.tsx`。该表针对物品身份，不要求替换学校徽章、战斗表现、逐字特效等非物品图形。

## 自检

```sh
npm run test -- src/engine/itemCatalog.test.ts src/engine/itemAvailability.test.ts
node docs/development/V8-21B/item-catalog-audit.mjs
```

[机器记录](item-catalog-audit.json) 含完整目录数量、逐类件数、代表实例；逐件冻结部位表在 itemCatalog.test.ts。使用 12 个境界、普通/孤剑两种条件、49 件各自原位与独立位对照真实 equipRelicSlot，共 **2,352** 次，无差异。测试还包括孤剑奖励前置、V20 合成旧结构真实迁入、不可伪造的图录/真器分界、继承虚影的解封、遗留满星与仿品、两种种子支付与误拆防护、禁丹与空瓶气场、已满星不许兑、只读预演不动状态。金丹样本中“这件能穿”与“本次真是新物且能穿”另见奖励审计。不把覆写并行线、稀有度推部位、看到图就发奖、或浏览器原界面尚未调用新 API 记作完成接线。
