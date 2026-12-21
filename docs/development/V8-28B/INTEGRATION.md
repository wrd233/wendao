# 28B 接入备忘（候选）

前端只在玩家展开详情时加载 `src/store/natalCraft/forge28.ts`，由 `create28(useGameStore)` 获得与生产存储共用的 `read/act`。模块缺席沿用原有 27 版，不虚构成功。不要在首屏静态导入。

```ts
const q = {view:'vault',objectId:originalUid} as const
const page = forge.read(q)
const row = page.rows.find(r => r.objectId === originalUid && r.kind === 'release')
const action = row?.actions.find(a => a.kind === 'release')
if (row && action?.enabled && playerExplicitlyConfirmed) {
  const result = await forge.act({q, revision:page.revision, rowId:row.id, actionId:action.id, confirmed:true})
  // 只有 ok 表示存储确认；重新读取事实，不推断释放数量或余额。
}
```

- 原物一律 UID，物种只用于读资料。修订号绑定当前档、层、选项、预算边界与短时窗口。失效、正在战斗、待结算、拒写先重读，不能重发挂账。不要缓存按钮文案做执行参数。
- `item` 给传统养成、先天变体、锁定/固有保护与预算；`compare` 以指定新原件和当前旧器走同敌同投入对照，可替换、借招或旧器实付塑形。试演不发战利品，不折成已完成战斗。旧 27 的护存、报价、撤回命令兼容。
- `vault` 分付费可用空间、原物数和自然奖励余量。永久释放和可逆封存严格分开。全锁仍可指名暂存合规旧物，或保留合法领取权。真实同一两物战果才让第二件暂封承诺生效，未生效不提前放出额外格。绝不因分数低自动吞物。已跨世的 `returnPhase:'absent'` 只恢复历史索引，不变为实体。
- `thunder` 区分实际同行、新机会、暂缓、放弃、已付炼化和安装。保留权利不自动装雷；天然雷甲也不发同行权。`legacy` 不补造缺史，没有现场见证就标未知。
- 市场报价原入口保留；新增 `createVaultPayments28` 可以将实际付钱、领奖、存储确认做同一次交易。原市场 A 包装的“先发内存再尝试写盘”不能宣称已由 B 替换。结合时应将真实抽取和兑换按钮接到原子入口，再实查存储失败、重复和自然领物。
- 真正随游戏现有入口的双端实玩和专门适配器测试台是两类证据。正式美术、玩家文案、页面接线和发布归总控。

A 历史归档：`node docs/development/V8-28B/bridge.mjs --consume /absolute/A-export --require-coverage`。基线既有 A→B 路径可尝试操作，但任一读行不等于领取权。正式端确认仍以原生 Store 接受为准。
