# G19 · 底座长跑加固与架构清债

基点 `1e1e4fcdb9554bd7d76a9189deaaca1357ae5036`；独立候选 `codex/g19-storage-gc-and-arch-hardening`。只使用合成档。未修改 G20 独占目录、经典版、依赖或锁文件。

## 验收状态与上游阻塞

`cycles.json` 分开报告生产跨域、文件级静态与文件级运行时依赖。塔与奇珍的生产跨域双向依赖已经拆开；**固定基点的全文件图并非零环**。运行时存在 `src/rebuild/app/personal.ts:18 → personalHeaven.ts:12 → personal.ts`，后者在回凡逻辑调用 `mortalRoad`。双方都位于 G20 禁改目录。另有位于本任务白名单之外的纯类型循环，报告内逐边列出。严格审计因这些原有环路退出非零，不把缩小口径当作全图过关。

G14 历史独立试玩的旧构建守卫未允许 `src/game/heaven/thunder-rules.ts`；本任务要求 DAO 走该规则，故历史 `node tools/rebuild-sect/run.mjs build` 受守卫阻挡。指定的 `node tools/rebuild-sect/audit.mjs` 使用无头入口，不受此限制。未扩大旧入口的白名单。若保留旧试玩，需要另行批准这一个规则模块进入守卫。

## 设计与边界

- 写入代次和指针的原子性保持不变。新头生效、移出滑窗的旧块回收、封缄页及清单使用同一个 IndexedDB 事务。失败会同时回滚。
- 默认除当前头外保留最近 8 个提交；头的上一帧和不可逆、分叉、原件引用另行保护。离开热表的已钉住检查点以压实的锚点保留，仍可按指针校验读取。普通旧帧并不是无限撤销历史；原件字节不随热表 GC 一起删除。
- 旧库不升级 schema；短链的四表行布局、回执顺序、checksum 和原 G05 外部存档包保持旧语义。长链物理帧绑定内容寻址回执前缀和固定窗口，逻辑 G02 视图仍保有全账本，以保留精确重放、因果关系、物权来源与导出的完整性。归档页只追加，存储下限随唯一历史回执数量线性增长；有额外的合成原件、分支锚点或业务状态时，整库并非恒定大小。公开完整视图、G02 验证、冷启动和导入导出仍须访问历史，不将其描述为常数时间。
- 塔与奇珍共同使用 tower 底层的物量和战备原语，入口仍导出原有名称。DAO 只保留九劫九次全组合搜索，单次伤害和来源采用 heaven 规则；无新增玩法。
- 既有 feature adapter 只在加载与落档处拒绝非法 domain；不追加其他功能或界面。经典依赖清单使用 TypeScript AST 与项目的 bundler 解析，记录静态/字面量动态、类型、再导出及测试对照边。由经典入口追踪时同样包含间接依赖。

## 复跑

Node 24，新工作树使用原锁。G19 压测所用 fake-indexeddb 在仓库之外安装。

```sh
npm ci
npm run typecheck
npm run test
npm run build
node tools/rebuild-sect/audit.mjs
node tools/rebuild-heaven/audit.mjs
node tools/rebuild-world/audit.mjs
node tools/rebuild-arena/audit.mjs
node tools/rebuild-ui/run.mjs build
node docs/development/G19/verify-scope.mjs
node docs/development/G19/audit-api.mjs /path/to/baseline-worktree
node docs/development/G19/audit-architecture.mjs --check domains
node docs/development/G19/audit-architecture.mjs
```

```sh
tmp=$(mktemp -d)
npm install --prefix "$tmp" --ignore-scripts --no-package-lock --no-audit --no-fund fake-indexeddb@6.2.4
FAKE_INDEXEDDB_PATH="$tmp/node_modules/fake-indexeddb" node src/rebuild/runtime/stress-2000.mjs > "$tmp/stress.json"
```

经典产物比较：分别在固定基点及候选 `npm run build` 后，运行 `node docs/development/G19/verify-scope.mjs --baseline-dist /path/to/base/dist --candidate-dist dist`。诊断报告只写入指定输出路径，检查命令默认不更新已交付的证据。

证据：[`stress-2000.json`](stress-2000.json) 是分段实测；[`cycles.json`](cycles.json) 是候选图；[`classic-boundary.json`](classic-boundary.json) 是经典边界；[`validation.json`](validation.json) 记录独立复跑结果。

快速故障验证：给同一命令追加 `--retention`。不跑长链，只运行迁移、压实边界及 GC 的故障用例。基点复测：将两份 `stress-2000.mjs`、`stress-workload.ts` 复制到精确基点的独立工作树的 `src/rebuild/runtime/`，追加 `--baseline`；它拒绝把改过的跟踪文件当作基线对照。旧版只实测到 500，不把外推数当实测。提交延迟和 SHA 计时按两次采样之间的区间统计；整库字节是 diagnostic export 的 UTF-8 字节，不是浏览器物理配额。

## 返工记录

1. 开发轮曾仅核对热读缓存的末页，故意替换较早页时刷新仍返回旧视图。现在热读和写事务逐一核对封缄祖先的持久化字节，冷读逐页验 SHA-256；缺页、改页、只读诊断及修复后的回读均有断言。
2. 独立复核发现，低层 Repository 的 `previous` 单独把冷锚点重新放回热表时，释放冷副本后可能掉出钉住清单。修前下一次老化出现 `missing-block:records`；修后重新物化的锚点保留钉住状态。回归断言经过再老化仍可按原指针读取。
3. 指定无头验收以外，实测 G14 旧单页守卫冲突；没有删除守卫或改导入来掩盖它。整图严格命令同样保留失败退出。

## 2,000 次长跑结果

| 检查点 | 旧基点整库字节 | 候选整库字节 | 旧基点 / 候选四张热表各自条数 |
|---|---:|---:|---:|
| 50 | 1,824,415 | 580,133 | 52 / 11 |
| 200 | 25,953,416 | 2,571,862 | 202 / 12 |
| 500 | 159,540,470 | 1,517,165 | 503 / 12 |
| 1,000 | 未实测 | 2,338,213 | 未实测 / 12 |
| 2,000 | 未实测 | 4,202,422 | 未实测 / 12 |

2,000 次样本包含 62 个封缄页、31 个低频检查点以及 1 份原件。当前帧四块合计 22,533 字节，1,984 条封缄回执、16 条热回执。500→2,000 次整库增长 2.77 倍。实际走完 2,000 次提交，其中第 350 次回退；最后有 1,999 份成果。16 个不可逆锚点均可读取，最后一次回退列出 80 项。两次实测的延迟保留在 JSON，环境存在共享负载，不能当作生产 SLA。
