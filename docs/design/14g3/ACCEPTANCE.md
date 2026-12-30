# 14G3 验收账｜复算、代码边界与发布状态分开记录

共同游戏基线 `14891402409462bacffde61cc5507634e59dd128`，源码树 `674da38719df3b6849aa80889c913075cdf021db`；设计参照 `08931af07b60fa6d83053f03fa3de6587b73e279`，不是生产分支。正式环境是独立 Dot 云，Node v24.24.0；分支 `dot/14g3-macro-numerical-blueprint`。本记录不是 A+B 合拢的验收或生产部署凭证。完整复跑命令与参数见 [README](README.md)。

**检查方法**：各专题所有者从真实源码编译产物；W3-C 再从同一个基线重新编译和执行，记录源码指纹和封存输出逐字节对照。临时目录隔离、只回写获准的研究交付，不修改 `src/**`。W1-A 全800位/双档的第二次实战另起，不能把抽样误写成全量。这份账的最终表格只记已完成项目。

**根控第三路核验**：独立重跑 W1 的 B/C/D/E/F 及 A 的 800 行曲线 CSV，核对 W2-A/C/D、W3-B、HTML 的生成/语法和具体读数；这些与各 worker 的撰写检查不混算为额外 agent 或独立玩家。W2-E、W3-D 的浏览器截图/状态检查是云 headless Chromium 上的模拟触屏和桌面，不是实体移动端。

**完整性**：候选与 V13 的受控失败或不利结果均属于已发现的证据，不因报告整体可复现而变成设计“已通过”。原任务指定的白名单、typecheck、脚本、HTML、最终 Git diff 和远端 SHA 是不同关口。正式代码零改动；不额外开 PR、合并或部署。

## 已单独复跑的证据

W3-C 在隔离副本逐项 esbuild → node，以下入口的脚本退出码为 0；下表的 SHA-256 是**重新运行得到并与 Git 候选文件逐字节一致**的结果。除 W1-A 与 W3-D 的独立检查外，本组共 12 个入口、13 份文件；不是13个游戏版本。两个 W1-A 实战文件的汇总另列。

|受控产物|字节|SHA-256|
|---|---:|---|
|w1-b-weapon.json|48556|`332f9da8a97afdb19be825305c01ab12953cdc6c6dc95a78f5750abfcc1ae4d0`|
|w1-c-realms.json|146858|`42f7ee81d9f4d844b17429c5b1de187075a2f6f7a8ce87900e0b7c0a5d2816f2`|
|w1-d-dag.json|91747|`e4b36dacfcaacfe0b2a551a450584c493ffef00097f5f002e2af0fb96877db75`|
|w1-e-lifecycle.json|31748|`92e9d37ef61d0f9039845ca20906593ebc1821d088ba114a93062394613b74b2`|
|w1f-benchmark-bridges.json|4902|`5bcf5171e7666b61cd7f5386ece063d162eb2049ec587c88ca708c7d16dc0a6a`|
|w2-a-multipliers.json|40986|`5a1591e2d59ac3bc84b05495b47f6ce83bc380468fbee6a2db15f504d3690f6d`|
|w2-b-curve.csv|116391|`1aa3c2c8c8da4ebf0a4b59a6950c10f7501c2058298f027773f7a0b11706427d`|
|w2-b-curve.json|58118|`2a0ab4ea68cc9b676c93aaaacd3a17b66bb1d6ed245628391e4249981fb67fe4`|
|w2-c-weapon.json|70149|`8865b20474261ed9ee26caa1038ae1caeab96ef904aeb0a2730ef2dcc9b98ce7`|
|w2-d-lifecycle.json|113645|`3a88f4614d365bdf733f90f0d647fd4570e0d86257e975b9ae5dd0a89313503f`|
|wendao-macro-sandbox.html|294105|`be3dc52ede5be4b9a481f80a12202534efa8ecc8c2850784bce3ee253384722d`|
|w3-a-redteam.json|49248|`4d77e48d6379bda6d10f8f80519483920090e14a148c0c29fe2bc284b2e7f359`|
|w3-b-interfaces.json|10548|`1a8e71b6415efa8eb55084d5f80c1a84feb9ab10c542533c66c9e5702a1c9210`|

**离线浏览器补证**：W3-D 静态检查为 `dcef619c5816a3799f2ce238dda5523a725675c21aeba08886b720c03a4eda12`；初试未指定路径，Playwright 默认浏览器未安装，不能宣称该次可用。显式指定现有云 Chromium 158.0.8127.0 重跑 W2-E 与 W3-D，各出口0、逐字节一致，分别 SHA-256 `f0bf5af666edb256a06d0fc906d7470ee281859665373a9ed992271504520b1f` 与 `0e5009b8659fb5db7578d615e5a103c6d8a9ca775eeffa333b8a1ba9cb6e2e46`。390×844 和 1280×800 离线、独立检查每端67次转换，各0 HTTP/未捕获异常；正控22,281项数值比较、三档合计15条生涯场景的完整 fresh 重算、7个破坏例均拒绝。

**W1-A 全量独立对照**：四分片编译执行真实 1600 场，复核份依次在 800 层跑入域及主轴毕业两档；原始 CSV 1601 行（含表头）逐字节相同。入域胜/死/超时 386/124/290；毕业 640/83/77；同胜386、翻胜254、均败160、胜变败0，0个实物上限违规。固定入域理想秒数判可过而实败242，判超时而实胜45，不能据此反算游戏用户比例。复核起止约10分08秒（共享CPU），源生成约10分59秒，不是实际用户游戏时间。

|复核生成|字节|SHA-256|
|---|---:|---|
|w1-a-curve.csv|155314|`de1943127d9b6f4fc50e9a97b30d9b587289a936ad00f0a0593ad46fe94c1d46`|
|w1-a-duel-rollup.json|11779|`b8a1e5c93143c0b91ad5765fbd37c901d6959575a7f8a04613f655d964321fa8`|
|w1-a-duels.csv|140430|`bc2f737985720d0e51ade7589b715c9e40b16facec828b1ca681f769019afb0d`|
|w1-a-summary.json|14765|`7cae9cd399cd7e6eeadb8d1da582fe3fa6db6ee4ba7bbdd484aca47493ae0eef`|

## 最终一键运行（不是分项结果拼接）

从独立临时 clone 启动 README 的整套不带 --only 命令，14 个入口顺次实跑，退出码 **0**、18 份正式产物全部逐字节等同，校验时的生产树与共同基线相同。全部入口的总测量时间 654.966 秒（不含 clone，依设备/并发而变）。[机器回执](data/reproduction-v13.json) 含14项退出码/实耗和18份文件完整 SHA-256；可选两组浏览器的一键组合也在显式指定可执行文件后通过。

|入口|退出码|实际秒|
|---|---:|---:|
|w1-a-curve|0|501.974|
|w1-b-weapon|0|4.360|
|w1-c-realms|0|2.074|
|w1-d-dag|0|7.001|
|w1-e-lifecycle|0|2.307|
|w1f-benchmark-bridges|0|0.845|
|w2-a-multipliers|0|10.007|
|w2-b-curve|0|86.826|
|w2-c-weapon|0|4.153|
|w2-d-lifecycle|0|7.348|
|w2-e-sandbox|0|2.340|
|w3-a-redteam|0|19.960|
|w3-b-interfaces|0|1.834|
|w3-d-sandbox-audit|0|3.937|

独立 `npm run typecheck` 返回0；额外 `npm run build` 返回0，Vite 转换2677模块，保留 world-data/world-rules 循环分块和大于500kB压缩块两类警告。dist 和 TypeScript 增量文件均未纳入交付。正式研究验收不等于所有既有 Vitest 测试通过。

## 额外仓库回归：不要把数值复现的绿灯写成 Vitest 全绿

执行 `npm test -- --maxWorkers=1`（未修改超时、断言或测试文件）。全仓补充测试存在红项，不属于上述14个研究入口的退出码。本次研究只新增文档和独立研究脚本；下表将实际运行工作树的文件与冻结 V13 commit 的 Git blob 直接核对，而不是按文件名推断相同。

|共同比较件|冻结 blob（当前字节相同）|
|---|---|
|src/engine/balanceAudit.test.ts|`34f51c38e8b282b2b7c29d759b29dff7b7e76f58`|
|src/engine/sectRtsEngine.test.ts|`b8940e43d3efe83ed00606b4487e5ab6066dcf33`|
|src/engine/domainBudget.test.ts|`6db003d57165e18364429f7ac202fa243763f0ea`|
|package.json|`4703a67c8e7c3c7c22ed4fa59a50fee328fcb2d0`|
|package-lock.json|`3ea959962a083a4ff5e448464dca7714d77b51f3`|
|vite.config.ts|`35b0e91efcde14a3754e77e2576b4ad201379c22`|
|tsconfig.app.json|`de70184dadbf0bfa1f724f2dd7d72eede9231f12`|

**结果**：在正式一键门槛通过、纯基线代表复现结束后，主动中止本次额外全仓命令（SIGINT，退出 **130**），避免无期限占用云端。未产生完整全仓通过/失败总表。中止时已经列出的 **28 项失败**全部保存在[原运行输出快照](evidence/vitest-extra-interrupted.txt)（仅归一末尾空行、以 `<checkout>` 代换绝对路径，保留各测试名、输出、耗时；未经路径代换的原始日志 SHA-256 `622e6c6e54b2cd99faee61c90db00af77fdba28e9bb986b6374fd33979fabfb3`）。原运行中止，未获得其余每一项的最终 traceback，**不得推断这28项全是超时，更不得标成全仓通过**。

|已报红的套件|套件测试数|已报失败|当次套件毫秒|
|---|---:|---:|---:|
|src/engine/balanceAudit.test.ts|91|24|1049009|
|src/engine/sectRtsEngine.test.ts|39|1|22440|
|src/engine/domainBudget.test.ts|27|1|12804|
|src/engine/battleRewards/encounter23.test.ts|12|1|12494|
|src/engine/natalCraft/combat/combat.test.ts|18|1|12345|

**冻结基线复现**：另建纯净 V13 副本（没有本项目 docs/design/14g3 与 scripts/research/14g3），确认 HEAD、完整生产树、锁和测试与上文匹配，复用相同依赖。保留原始超时与断言：

```sh
./node_modules/.bin/vitest run --maxWorkers=1 src/engine/balanceAudit.test.ts src/engine/sectRtsEngine.test.ts -t '200 关实战计时|五宗主场真实走出'
```

完整退出 **1**；选中2项，1败1过，另128项因只选这两个名字未运行。200 关实战计时在 `src/engine/balanceAudit.test.ts:1340:3` 报 `TestTimeoutError: Test timed out in 30000ms`，本次实际 236,423ms；五宗主场同一项隔离运行通过。[完整筛选运行和堆栈](evidence/vitest-v13-control.txt)，原始 SHA-256 `82111c47773a1024f224cb527e50479858338bbb17214d72f802a03353a8ae55`。这证实至少一项红灯能在未带 14G3 的原基线复现、另一项对环境/负载敏感，不能给其他套件作病因证明。没有调整生产/测试、拉长 timeout 或删减任何原断言来追绿。

**交付语义**：正式 §6 的研究复算、HTML 和类型门已过；Git 提交/远端为独立门，按最终提交后 `git diff --check BASE HEAD`、白名单、普通 push 与 `ls-remote` 的实际结果汇报。本材料不声称仓库可全绿发布，不合并或部署。
