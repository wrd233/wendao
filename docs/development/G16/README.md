# G16 · 九州、长生录与旧档只读迁移
固定基点：`f13a65dc3f95d4845d521ee41505eb85447c16fe`。本任务独占 `codex/g16-world-rts-and-migration`；不依赖 G14、G15。

## 在干净副本复跑

使用 Node 24 与仓库原锁。macOS 可将 Homebrew 的 node@24 加到 PATH。独立试玩仅绑定回环地址，不接默认游戏入口。

```sh
npm ci
npm run typecheck
npm run test -- src/game/world src/game/migration src/rebuild/features/world
npm run test
npm run build
node tools/rebuild-world/audit.mjs
node tools/rebuild-world/run.mjs build
node tools/rebuild-world/verify.mjs
git status --short --untracked-files=all
git diff --check f13a65dc3f95d4845d521ee41505eb85447c16fe HEAD
```

## 代码入口

- `src/game/world/index.ts`：`planJourney` 读取实地路网、船班与门库存；`startJourney / advanceJourney` 为同一肉身推进。九州 9 州、55 地点、69 条路、3,025 对含原地寻路。御器陆路 2·4·8·12 倍，山径春秋各一条；芦津近岸 90 秒，跨州渡行 600 秒并等实际船班。驿讯按事件和收信人去重，后证并列。居民按年龄组、月/年结；不逐秒逐人跑。
- `jadeBattle(false/true)` 是同一换算的演练：单兵血 75。无将首击掉 6 余 30，次击清剩余 6；有将挡 300，先掉 2 余 30，次掉 6 剩 4。冻结的 42 张经典宗战图、200×126、20 毫秒步长为路与兵的参照；真入局要求有据在场、冻结阵容和权柄。演练不写真实地权、不发行赏。它不是自动推导任意 G09 招式面板的新战斗引擎。
- `jingheChronicle` 按发生排序、按本人所知投影：景和五年赠剑、四十二年题款、四十九年秋读到。样例月号只用于日期排序，不补写历史。题碑不会证明三舟真过；旧信与反证并存。四处身世线索可乱序，所题只为猜测。
- `src/game/migration/index.ts`：`previewMigration(bytes, t)` 先保留原字节及 SHA-256；可调用 `cancelMigration`，确认才 `openMigrationStore().restore(ticket)`。回读 `read()`，向 `original(pointer)` 取原件并验原哈希；`previewRollback()` 查看差异，`rollback()` 另开分支，不反写经典版。
- G05 保存的是验证后的 G05/1 包与嵌入的原件；原件 SHA-256 与包校验分别重算。旧版解析和分界只使用经典纯函数的独立副本。候选和在制不重掷，不因缺资料编造权属、亲证或重复收费；无可验证旧组件，应继续留作冻结记录而非自动结清。
- 正式旧档未接触。217 项验字段及归口，不把合成 80 条样本当作 217 项各自生产态迁移的证明。审计从独立 16×5 组合生成输入，全部 9 列对照，含 16 条无纪元旧 120 隔离。原 7 果 5 源全购实退至 91 果 35 源；原 145 渊转 45，回凡塔 22 并存。缺实购只有效果的不退；已有纪元不再发 60 源、老核不再二折。
- 迁移与试玩页仅使用独有 G05 隔离身份与明确选入的文件，不读取或写入经典版存档键，也不联网续写。

## 只读对照与复跑差异

规则来自 `15-world.md`、`16-chronicle.md`、`22-migration.md`。签发基线单独回放 1042 项。两条基线同时跑时共享 CPU，旧的 G05 回放用例曾超 5000 毫秒；逐条复跑通过，未改超时或减弱断言。

## 浏览器入口与证据

`node tools/rebuild-world/run.mjs dev`：`http://127.0.0.1:48611/tools/rebuild-world/`；
`node tools/rebuild-world/run.mjs preview`：`http://127.0.0.1:48612/tools/rebuild-world/`。两者可加 `--port` 指明独占端口，Ctrl+C 停止。经典入口及未知路径返回 404。可挂载组件为 `src/rebuild/features/world/index.ts` 的 `WorldFeature`。

不向仓库安装浏览器。本次用 Playwright 1.62.1 和 Chromium 158.0.8127.0；`PLAYWRIGHT_PATH` 指向项目外的 Playwright 模块，`CHROME` 指向浏览器可执行文件，可用 Playwright 自带浏览器而不设后者。仓库外验证目录由脚本打印，其中 `report.json` 为动作、刷新、错误及存卷核验，`graph.json` 为依赖图。手机为 Chromium 触屏/减动模拟，桌面为 Chromium 常规模式，不代替真机或 Safari 测试。

仓库内截图节选：

- [手机九州舆图](screens/390x844-01-atlas.png)
- [手机试迁差异](screens/390x844-10-preview.png)
- [桌面玉壶沙盘](screens/1280x800-05-jade.png)
- [桌面长生录双年月](screens/1280x800-08-chronicle.png)

完整截图序列每尺寸 18 张，包含启程、乘船、玉壶、早晚年表、线索、试迁取消与异档、确认、重启、原件和回退。

两个视口各 67 步、18 张截图、21 次独立存卷对照。浏览器从实际 IndexedDB 读取 records/facts/debits/indexes 与原件，重算指针及双重哈希；另核对经典入口不回落、不访问其他存储域。第一轮类型检查发现负例测试给只读字段赋值，已改为不可变构造后通过。

- [audit.json](audit.json)：80 样本逐行实值、217 键归口核对、九州路径、两套玉壶兵损和双年月。
- [classic-paired.json](classic-paired.json)：冻结经典 42 图在同一空输入条件下，与本域适配进行 118,081 刻终局额外对照，终止刻、胜负、香火与节点兵力均相同。不是所有人工指令序列的等价证明。
- [files.txt](files.txt)：全部新增文件。W3 十万模拟人口、万年 Worker 分片性能与冻结队列的后续引擎集成不在这次实测；不能拿样本审计替代上线迁移监控。

第一次干净构建发现 Tailwind 全仓扫描把新增的内部变量名误认作两个经典页工具类，默认产物字节因此变化。仅重命名任务自身的局部变量与试演编号，未改扫描配置、经典样式或既有文件；以最后的干净复跑为准。
