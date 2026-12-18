# V8-21B · 物品规则接线合同

基点 `87c32321d17026593ebbfd51e6aaaccc77696480`，目标 `codex/v8-21b-item-engine-and-art`。这是**只读投影＋显式确认**，不是第二套背包或发奖器。已有玩家面板、动作入口、V21 和经济不因本分支自动改变。下列片段从项目根描述导入路径；实际调用请放在对应的懒加载子场景，不在 App 或仙山冷入口引入全目录。A 线没有先决接口。

## 从玩家当下的位置接入

| 固定版消费处 | 目前读取 | 提供给总控的替代读法 | 不能做的事 |
| --- | --- | --- | --- |
| `src/components/panels/tower/towerRun.ts` 的 `TowerRun.settle`、同目录 `approach.ts` 与 `TowerOverlay.tsx` | 成功结算时 `before/after` 已相邻；`haul/spoils` 将资源和法宝折成名称和文字 | 同一处保存边界通过后 `readTowerSettlement(before,after,{floor:setup.floor,won:result.won},previousLeg)`，成功返回 `.receipt` 与 `.leg`；把 `leg` 交给 `compareLootLoadouts`，若无推荐直接继续 | 不可拿入塔时的钱包减回山时的钱包；败退、扫荡、后台、旧层复战均不是一次新前沿发奖；不要从显示文本倒推 ID |
| `src/components/panels/tower/TowerPreparation.tsx`、`src/components/panels/WeaponHall.tsx`、`GearPanel.tsx` 法宝详情 | 现有试换或备战 `equipRelicSlot`→属性摘要；原确认动作继续由 Store 完成 | `previewLoadout` 传当前阵式、兵形、层数，按需传 `arena`；只有 `owned` 且 `.action` 非空时才创建 `equipDecision`；旧物与待选物路径分开 | 不把主兵换装偷换成切换兵形；不将塔借用/继承带入擂台；首次遇见、试过与否需有记录 |
| `src/components/panels/ArenaPanel.tsx` 战前、`src/components/combat/DuelStage.tsx` 胜页、`src/store/worldStore.ts` 的 `recordMasterVictory` | 条款、固定奖与总待选数分散；旧匣仍能出现在普通复战胜页 | 战前 `previewArenaVictory`，成功动作前后的相邻状态 `arenaVictoryReceipt`；分读 `wasPending`、`newBox`、`fixed/credited`。行为/拒绝/订阅示例见 [擂台与择宝](REWARD_CONTRACT.md) | 没有新增匣，不等于没有旧匣；没有开战前候选；不可为拍回执重调一次发奖 |
| `src/components/modals/CuratedPickModal.tsx` 的 `describeCuratedOption` / `handleSelect`、`src/components/hub/HubMountain.tsx` 顶栏待选 | 按类别分别推状态、以流派猜器形，再用 `state.resolveCuratedPick(id)` 确认 | `previewCuratedPick` 给当前头匣顺序及各自真实结论；`previewCuratedOption` 按真实选项 ID；要试装则给 `previewLoadout` 传 `pending`。实际选定仍调**一次**原动作，下一匣再读 | 预览不消耗随机数，不排新匣，不佩未领物；出关重加载、轮回后不延用上一世的能穿结论 |
| `src/components/modals/DaoBodySheet.tsx`、`src/components/panels/GearPanel.tsx`、`src/components/panels/market/SeekingMarket.tsx` 的行囊/取物/详查 | 多处用流派字形或名称查找 | 用 `getItemIdentity(kind,id)` 或 `getMarketItemIdentity(productId)`；再 `getItemAvailability(s,kind,id,context)`。显示名沿用已有目录，图以 `artKey` 选 | 品质/流派不判槽位；法宝、种子、草药、图鉴等即使同词也不可混作一个库存 |
| `src/components/modals/QuestScrollSheet.tsx` 的章赏；`OfflineBriefingModal.tsx`、`LongevityChestSheet.tsx` | 已有领取动作、离线报告或开匣结果 | 给 `readChapterLoot(before,patch,id)` 传**现行领取事务真实返回值**，被拒就传 `null`；`readOfflineLoot(before,offlineResult)` 对照净库存与毛产，重开已有简报用 `readOfflineSummary(summary)`；一般同步结算可用 `readLootReceipt` 并传已有 `DrawResultItem[]` | 不拥有第二套章赏判定；只有摘要时不可恢复完整交易前背包；毛采药不等于草净增；未暴露的单件溢出保持 `null` |
| `src/components/visuals/InkGlyph.tsx` 及各物品图块 | 可能同一流派挂坠画两件法衣、用蓝剑代面；原图 04 就是反例 | 按明确 `kind+id` 解析身份，使用通过检查的美术资源；在详情或小图出现时才解析实际图，不预取全柜 | 资产索引不是认定持有、部位、玩法效果的依据；没有通过小尺寸检查则不要承诺同类可辨 |

`aria` 名称和徽标如何写、各件怎样排版、接入点用什么组件均归总控。本分支没有提交上述面板改动。

## 一次塔战的完整消费示例

```ts
import { getItemIdentity } from './src/engine/itemCatalog';
import { getItemAvailability } from './src/engine/itemAvailability';
import { readTowerSettlement } from './src/engine/lootReceipt';
import { compareLootLoadouts, equipDecision } from './src/engine/loadoutPreview';

// 在现有 Store 的 settleInk 已经成功并读取 after 以后；previousLeg 首场可不传。
const credited = readTowerSettlement(before, after, { floor: setup.floor, won: result.won }, previousLeg);
if (credited) {
  const ctx = { floor: nextFloor, plan: currentTowerPlan, saveEpoch: after.saveEpoch };
  const choices = compareLootLoadouts(after, credited.leg, ctx, recordedPlayerHistory);
  const row = choices.recommended;
  if (row) {
    const identity = getItemIdentity('relic', row.id);
    const use = getItemAvailability(after, 'relic', row.id);
    // identity.slot 是物件原位；use.equip.native / .natal 分别判其两个入口。
    const p = row.preview;
    if (p.status === 'ready' && p.action) {
      const decide = equipDecision(p.action, () => useGameStore.getState());
      // 打开一次确认交互时保留同一个 decide。只在玩家真的作出选择时调用一次：
      // decide('confirm') 或 decide('keep') 或 decide('cancel')。
      // 托管不得替玩家确认；新存档/持有状态或对比已变化时应重读与重算。
    }
  }
  // choices.recommended === null 不拦玩家再战。receipt 给逐物 ID，leg 给本段累计。
}
```

`readLootReceipt`/`readTowerSettlement` 返回事实，不是新奖励。`compareLootLoadouts` 的 `rows` 也保留未推荐原因，`newRelicIds` 来自真实到账而非图鉴新发现。`recordedPlayerHistory` 可不传；此时未知就是未知。`canEquipNow` 针对**已经持有**；未定的三选一要看选项 `availabilityIfClaimed` / `newAndWearable`，不是把库存先加一写进 Store。`artKey` 缺失时不伪造图片。

```ts
import { previewLoadout } from './src/engine/loadoutPreview';
import { previewCuratedOption } from './src/engine/treasurePreview';

const offer = previewCuratedOption(now, selectedOptionId);
if (offer?.kind === 'relic') {
  const imagined = previewLoadout(now, { kind: 'pending', optionId: offer.optionId }, {
    floor, plan, arena: { masterId: 'lu_qingsong', pacts: [] },
  });
  // status==='blocked' 留原因；ready 时 acquisition 指「仅已领取、尚未佩戴」。
  // before→after 是含获得效果的总比较；equipOnlyChanges 只看佩戴的增量。
  // 待选物的 action 恒为 null，不生成可实际执行的装备操作。
}
```

## 器物美术从哪里取

```ts
import { getItemArtInfo, loadItemArt } from './src/data/itemArt';

const item = getItemIdentity('relic', 'relic_jiuxiao_armor');
const key = item?.artKey ?? null;
const meta = getItemArtInfo(key, 48);          // 只查元数据，不下载原画
const asset = meta ? await loadItemArt(key, 48) : null; // 到了实际消费场景才取 url
```

同一法宝按 ID 返回同一个可缩放 SVG；`displayPx` 决定 `reading`（宽幅原件或小幅轮廓），不是为每个像素规格下载另一幅原画。资源符号和共用类标分开；`null` 表示该键/尺寸接口无法提供对应物，不能把它当空库存。高频资源 ID 与草、丹等类别通用图之间的区别见 `art-index.json`；逐件复核及联系表口径见 [ART_REVIEW.md](ART_REVIEW.md)。不要把全套导入首屏或 PWA 预缓存。美术单件是否可用最终以逐项质检和总控选择为准。

## 如何复核

- [生产双端实玩与测试档](BROWSER.md)：自然首段和构造路径分开，给可下载证据的相对路径与全套复跑命令。研究金丹公开字段在 `fixtures/golden-input.json`，组装与原图三件随机来源在 `fixtures/browser-inputs.ts`。原图与自然掉落不混记。
- [物品身份、来源及旧消费点清单](ITEM_IDENTITY.md)。
- [擂台、择宝和 12,000 匣复算](REWARD_CONTRACT.md)，[逐项机器结果](reward-audit.json)。普通首胜、持旧匣再战、加约、已满、重复、轮回另行覆盖。
- [真实试装及确认](LOADOUT.md)、`loadout-audit.mjs` 与 `loadout-results.json` 核同一真实战斗构造和25/39/45层、共修、本命与擂台；[战利品边界](LOOT_RECEIPTS.md) 与 `loot-audit.mjs` 核相邻结算及失败输入。各模块同名 `*.test.ts` 为可执行接口例；`build-audit.mjs` 独立检查冷入口。
- 防误判：只靠脚本证明接口与真实结算一致，并不等于新美术、逐件详情或新回执已经进了旧页面。总控接线前这些交互仍待联调；浏览器的关闭挑战、换装、领取、刷新和再战不是开设测试页面模拟的。

### 交付复核

固定基点 `87c32321d17026593ebbfd51e6aaaccc77696480`。独立干净工作树 Node 24.24.0 / npm 11.21.3，原锁安装。基点 193 组 / 1,732 项；本线 199 组 / 1,799 项均通过。项目 typecheck、天机 CLI 三册、脉道审计、剑局投影 5,425 步及生产构建均通过。剑局历史审计需要本地已有旧快照 `c6dbd345cded8d2397bf81fa9c18830bd37101dc` 的源文件对象；部分克隆先取该提交并用 `git archive <完整旧SHA> src >/dev/null` 水合，再复跑原命令。

[生产闭包](build-audit.json)与固定基点 243 个产物逐文件字节一致，首屏 JS/CSS/HTML 原字节与 gzip 均不增加，最大 JS 约 376.34 kB，无超过 500 kB 的块告警。图片 [按需接口和质检](ART_REVIEW.md)未接入原页面，单独验证双端解码。浏览器下载包从 `browser/INDEX.json` 开始，原画包从 `art/README.md` 开始；都用内部相对路径。现有应用真实领取和试装可重跑；新界面与新发奖展示仅有接口和跨证，待总控接线。
