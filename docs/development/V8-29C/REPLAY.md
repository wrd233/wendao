# 干净克隆重放

从项目根目录执行。Node 24，记录时为 v24.24.0。生产构建使用锁文件。Playwright 1.66.0 装在临时目录，浏览器首次安装需要网络。本地测试只监听回环地址，使用独立浏览器上下文，不连接常用浏览器。请留足运行时间，主线要等待真实战斗，不要在运行期间替换 dist。

```bash
set -eu
base=b199ac637d4c5f19385d112fa47acbbd77385e2e
D=docs/development/V8-29C
C=docs/development/V8-28C
scratch=$(mktemp -d)
export BASE_DIST="$scratch/frozen/dist"
git clone --no-hardlinks --no-checkout . "$scratch/frozen"
git -C "$scratch/frozen" checkout --detach "$base"
(cd "$scratch/frozen" && npm ci && npm run build)
npm ci
npm install --prefix "$scratch/tools" playwright@1.66.0
export PW_PATH="$scratch/tools/node_modules/playwright"
"$scratch/tools/node_modules/.bin/playwright" install chromium
export CHROME_BIN=$(node -p 'require(process.env.PW_PATH).chromium.executablePath()')
npm run typecheck
npm run test -- --maxWorkers=2 --testTimeout=90000
node tiandao/validate.mjs src/data/tiandaoArcs/*.json
node src/engine/meridianDao/audit.ts
node docs/development/V8-13A/projection-audit.mjs
npm run build
node docs/development/V8-22B/qa/audit-cold.mjs "$BASE_DIST" dist
node "$D/startup.mjs" "$BASE_DIST" dist "$scratch/startup.json"
node "$C/verify.mjs" --combined dist
node "$D/verify.mjs"
node "$D/verify.mjs" --check
node "$D/verify.mjs" --negative
node "$D/gallery-check.mjs"
node "$D/verify.mjs" --full
```

后台专项需要真正有标签页可见性变化的完整 Chrome 或 Chromium。若本机 Playwright 的默认路径指向精简 shell，给 CHROME_BIN 传完整浏览器可执行文件路径。普通实玩按 Playwright 的 chromium.launch 启动。STILLS 由旧专项自行设置。工具链在 macOS 跑通，其他系统可能还需安装浏览器系统依赖与中文字体。

- 默认约定 dist。非默认可传 `node "$D/verify.mjs" quick "$candidate"` 或 `node "$D/verify.mjs" --full "$candidate" "$BASE_DIST"`。首行 Evidence 指向新生成的独立临时目录。快速验证调用真实组合、原件收据和保管，不接受缺模块回退。
- 全量从当前源码和两个构建重放。one 和 two 都使用**当前候选**，不尝试重建早已修正的中间版本。历史失败和两轮实拍在本目录 evidence 中。固定案例可精确比较，浏览器耗时、瞬时气血、触点、帧间隔与时钟不要求字节相等。
- 磁盘复核核对证据文件集合与哈希，复算旧版战报、原件、五个聚光目标、功耗、后台、交互和统计。负例在内存副本撤掉引导、遮住目标、交换同名原件、删刷新标记、取消却扣款、传错动作和移除模块。故意留存的失败图片也计入哈希。不要为消除错误重建索引。
- 额外分项可按下方命令单独复验。V8-14 是问剑参考对照，使用导入样本。该专项的短间隔连按受宿主负载影响，见报告。原件专项用 V8-28C 的隔离账单，关闭自动炼丹以核对耗材。

```bash
node "$C/cases.mjs" "$scratch/cases"
node "$D/walk.mjs" dist "$scratch/blank"
node "$D/insets.mjs" dist "$scratch/compact" 320
node "$D/insets.mjs" dist "$scratch/notch" 390
node "$D/drill.mjs" dist "$scratch/drill"
node "$D/drill.mjs" dist "$scratch/slow" stress
node "$D/workshop.mjs" dist "$scratch/cases" "$scratch/workshop"
node "$D/writer.mjs" dist "$scratch/writer"
node "$D/custody.mjs" "$scratch/custody.json"
node "$D/receipts.mjs" "$scratch/cases" "$scratch/receipts.json"
node "$D/explore.mjs" dist "$scratch/explore" breath brief arena old contract keyboard rotation
node "$C/runs.mjs" dist "$scratch/native" forge
node "$D/art.mjs" "$scratch/art"
V8_DIST=dist node docs/development/V8-14/browser.mjs final lesson firstBattle
```

## 三线复验

在整合工作区重建 dist，使用同一份冻结版。脚本不切分支，不检查分支名，不改原有样本。先读 A 的清单和 B 的消费结果，再比较 C 的报价与实际保存。若规范变化，保留临时目录中的 receipts.json，逐对象、输入、费用、操作和结果比对，不直接覆盖旧预期。

```bash
samples="$scratch/handoff"
node docs/development/V8-28A/bridge.mjs --emit "$samples"
node docs/development/V8-28A/bridge.mjs --check "$samples"
node docs/development/V8-28B/bridge.mjs --consume "$samples" --require-coverage
node "$C/verify.mjs" --combined dist
node "$D/verify.mjs" --full dist "$BASE_DIST"
```

交付分支单独检查，行为测试无需运行此段。

```bash
test "$(git branch --show-current)" = codex/v8-29c-relic-ui
python3 "$D/scope.py"
git diff --check "$base"
test -z "$(git status --porcelain)"
```
