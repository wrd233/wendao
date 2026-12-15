# 旧卷如何续写

沿用 `wendao_changsheng_save_v1`，读 V20 / V21，写 V21。以封存的输入查账，不用本轮新档临时改版本号。只使用合成数据与内存中的独立键值表；没有读取玩家浏览器。

| 输入 | 实际来源与核对内容 |
|---|---|
| V20 温炉 | 基点可见的保存器从 `358a27d^` 的 V19 直接到 `358a27d` 的 V21。用 `scripts/v8-01/fixtures/v19.json` 的公共字段，按 `saveEngine.test.ts`、`v21DaoPhase1.test.ts` 和原迁移函数重建 186 键 V20。单列旧宗门、极境、余数、温炉已走 42.25 / 105 秒等条件，不含 V21 剑谱、亲破与新演武字段。核对本命位、灌顶、旧印、阶位、胜场、用时及已付两草；不凭旧层数补发亲破。**不是历史玩家原件。** |
| [V21 武火炉](v21-paid-kiln.json) | 在固定基点用 `createInitialState(1797327000000)` 和 `createStarterCaveGrid(6, now - 240000)` 建场，预置化神圆满、宗门、镇守与库存；原引擎 `startAlchemyBatch` 扣两草，`advanceAlchemyBatch` 走 3.4 / 5.8 秒，原 `serializeSave` 落 218 个顶层键。保留手炉、药圃、镇守 105.125 秒及旧库存。文件 SHA-256（含末尾换行）：`594cb58b9ad914ecd217b8fa596c59c2a6be5a77c43e9cbc36e9902c7b47dca2`。 |

[测试入口](save-compat.test.ts) 在同一时刻检查原文、备份码、冷启动、写回、重启与上一份逐字备份；旧方名损坏则原档不动。首轮兼容检查为两版各三例，固定基点与候选各 **6/6**。另四例针对改动：分身缺省计数可结算，旧游记余额不被覆盖；旧炉完成才授熟路，用合成方笺、余量、陈设和留养岁数跨刷新，20 株保底时只入一枚暖玉新丹；拒绝负龄及未经传授的托管；新世清除旧配置。候选合计 **10/10**。这些样例验证已列格式及权益，不是所有民间改档或所有历史组合的证明。

## 仓库根复跑

Node 24，先按原锁 `npm ci`。复跑不会重写样例。

```sh
npm run test -- docs/development/V8-03B/save-compat.test.ts
```

核对旧行为可选以下步骤，不切换当前工作树。最后一个筛选只在旧版运行六个适用案例，其余四项须在候选全跑。

```sh
set -eu
base=ffb420690315ddf92703d814316b91c78752f046
dir=$(mktemp -d)
git archive "$base" | tar -x -C "$dir"
p=docs/development/V8-03B
mkdir -p "$dir/$p"
cp "$p/save-compat.test.ts" "$p/v21-paid-kiln.json" "$dir/$p/"
(cd "$dir" && npm ci && npm run test -- "$p/save-compat.test.ts" -t 旧卷)
```

基点另在未加入本轮测试的独立工作树实测：Linux、Node 24.24.0、npm 11.21.3、Vite 6.4.6，原锁安装、类型检查、全量 69 文件 576 项、生产构建通过；最大 JS 为 `world-rules` 340,589 字节，Vite 超 500 kB 块告警 0。此为开发前对照，不替代交付版本的完整验收。

## 两处实测返工

1. 联合旧测首次 44/45。把离线间隔改为小数秒后，V20 备份码刚导入就消耗了 32 ms，`v21DaoPhase1.test.ts` 中既付引雷仪轨的余时从 1.85 变成 1.818 秒。现仅在离线转交旧仪轨时沿用整秒，田、炉仍按小数秒计算；未改仪轨模块或旧断言。
2. 旧分身字段不齐时，固定基点在 600 秒后算出非有限数的游记增量，余额再次落盘变成 `null`。在上面基点的临时目录执行 `npm run test -- docs/development/V8-03B/save-compat.test.ts -t 旧分身缺省计数` 可重现失败。现在按缺失项补齐计数与紧急委托，再覆盖原有进度；零余额及已有 11 份游记两条路径均验证重新落盘、回读。

修复后加入存档会话及流程回归，以下七文件 **55/55** 通过。

```sh
npm run test -- docs/development/V8-03B/save-compat.test.ts \
  src/engine/saveEngine.test.ts src/engine/historicalSave.test.ts \
  src/engine/v21DaoPhase1.test.ts src/engine/v21SectPhase2.test.ts \
  src/store/saveSession.test.ts src/store/gameFlow.test.ts
```
