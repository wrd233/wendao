# 重放与证据边界

使用 Node 24，在独立路径克隆交付分支。冻结版、第一轮、第二轮、补查与最终版共享同一台机器、同一份 lockfile、同一个 Chromium。大文件放在仓库外。脚本只读专用 fixture、临时浏览器和本地回环地址，不需要正式存档。命令均从仓库根目录运行。

```bash
set -eu
repo=https://github.com/wrd233/wendao.git
base=7b56af1abd1c46eb0532b5cd1229b96af355169a
root=$(mktemp -d)
git clone --single-branch -b codex/v8-28c-relic-ui "$repo" "$root/work"
cd "$root/work"
D=docs/development/V8-28C
npm ci
npm install --prefix "$root/tools" playwright@1.66.0
export PW_PATH="$root/tools/node_modules/playwright"
"$root/tools/node_modules/.bin/playwright" install chromium
export CHROME_BIN=$(node -p 'require(process.env.PW_PATH).chromium.executablePath()')
npm run typecheck
npm run test -- --maxWorkers=2 --testTimeout=90000
node tiandao/validate.mjs src/data/tiandaoArcs/*.json
node src/engine/meridianDao/audit.ts
node docs/development/V8-13A/projection-audit.mjs
npm run build
bash "$D/scope.sh"
node "$D/verify.mjs"
node "$D/verify.mjs" --check
node "$D/verify.mjs" --negative
# 从该克隆另取基线，不切换正在工作的分支
git clone --no-hardlinks --no-checkout . "$root/base"
git -C "$root/base" switch --detach "$base"
(cd "$root/base" && npm ci && npm run build)
node "$D/verify.mjs" --full dist "$root/base/dist"
```

旧版锻器脚本先从独立 forge.json 复制出 billing.json，停自动开炉并清除该测试档的在制批次，避免等待期间新开一炉扣掉同种药。该设置只用于测量锻器本身。并发写入测试若已被「另一页已更新存档」的弹窗抢先拦住，适配器记录该情况，仍按原脚本验证对方档、草稿、拒绝状态、关闭与保留。后台专项只把独立 sword.v21.json 的保存时刻设到当下，避免几个月的离线简报盖住问号。另有专门的离线简报专项。后台专项另起有临时 profile 的浏览器。Mac 上也可以不设 CHROME_BIN，沿用旧脚本的本机 Chrome。无图形界面的 Linux 需要安装 Playwright 对应系统库。运行目录必须是新目录，三档断网实验拒绝覆盖。构建出现 world-data / world-rules 循环分包提示时保留原提示，另以冷启动与浏览器错误记录核对。

## 四个入口

- 默认入口生成真实 V21、开 Chromium，从未点吐纳的 4/5 到章赏、立契和缺一株、键盘开穴，以及同敌试演、消费与换回。控制台给出独立输出目录。
- `--full dist BASE_DIST` 用当前构建重新跑三种子双端连续路径、三档在线及断网复战、锻器、30 个场景入口、16 次实作、取消重开、后台、旧档及窄屏、原件和九雷、拒写、合约、图谱与冷启动，另核对已交历史档。可以用 BASE_DIST 环境变量替代末参数。每个旧专项读取 V8-25C 原脚本，practice 去掉旧机器负载等待，保留全部断言。walk 只改录制为状态轨迹、增加记录和兼容同层展开选择器。原有一轮的历史录屏不在本目录复刻。
- `--check` 从六组磁盘证据重算 viewport、截图文件头和尺寸、原件、材料、练习标记、事件指纹、冷包和 SHA-256；调用旧逐路径校验及反事实试演，不进入浏览器。脚本内置读档时按正式时间基准，不拿现实日期改写档案。
- `--negative` 只改临时副本。注入浏览器异常、移除精确来源、覆盖聚光、外层滚动、弹层叠加、丢失练习、缺步、缺图，逐个要求命中对应断言。旧校验另故意换错撤回原件。缺工具、意外报错和未命中不算通过。

要重建第一轮，像上面重建基线一样，用提交 `963285e76bf0b1e068daa895dfd2907f9f47e9b2` 建独立副本并构建。以下可对任意一份历史 dist 使用，实际工具和数据由交付分支提供。种子设置只在启动前生成 V21，之后均是点击、键盘或真实触屏输入。省略种子时进入空白新档。时刻推进、掉帧、机器负载和重放输入时刻可能改变秒数。

```bash
node "$D/walk.mjs" dist "$root/17" equip 17
node "$D/walk.mjs" dist "$root/42" keep 42
node "$D/walk.mjs" dist "$root/73" undo 73
node "$D/runs.mjs" dist "$root/retest" play lesson forge background tour extra power
node "$D/cold.mjs" "$root/base/dist" dist "$root/cold.json"
```

`evidence/{base,round1,round2,release,final,shipping}/{desktop,phone}{17,42,73}.json.gz` 中 log 逐项给 click 或 name、text、save、sources、report、trial、focus、scroll、elapsed、metrics。每条含刷新前后，errors 收集页面异常与 Console error。点击选择器可在 walk 源头找到相应等待和键盘动作。可在本机解压查看。

```bash
gzip -dc "$D/evidence/round2/phone42.json.gz" > "$root/phone42.json"
node -e 'const r=require(process.argv[1]); console.table(r.log.filter(x=>x.name).map(x=>[x.name,x.elapsed,x.metrics.dialogs]))' "$root/phone42.json"
```

## 三线合体验证

冻结分支没有 A、B，单独运行下列命令必须失败。在总控另备的三线组合副本中执行，禁止将兄弟提交并入本分支。须先重新生产构建以防沿用独立版。A、B 的同名 bridge.mjs 从各自独立副本执行，不相互覆盖。

```bash
set -eu
F=$(mktemp -d)
(cd "$A_TREE" && node docs/development/V8-28A/bridge.mjs --emit "$F" && node docs/development/V8-28A/bridge.mjs --check "$F")
(cd "$B_TREE" && node docs/development/V8-28B/bridge.mjs --consume "$F" --require-coverage)
npm ci
npm run build
node docs/development/V8-28C/verify.mjs --combined dist
```

合体门槛包括两个精确文件、具名工厂、正式 host、每个 view 稳定无写、合法枚举与形状、跨版本拒绝、每线至少一次真实非扣费动作成功和浏览器中两线均有事实行。只走回退、旧构建、空行或全部动作未启用都会失败。没有满足条件的行时需按双方真实契约和发放档继续查原因，不能把空结果改判成功。

总控随后需按 A 的每种来源核实真实掉落的 objectId、eventId、来源及再战目标，按 B 的权限和 revision 复核同名双件、满仓、解保护与永久处置、九道逐次暂缓/拒绝/炼化、跨世重逢。对所有会扣费或失去物品的动作先撤销再确认，再试旧 revision、重复点击、写失败、刷新。对比钱包、原印及来源，失败不扣，成功只扣一次。此项需要未来两线的真实世界、动作和存档，独立分支的预览与拒绝测试不能证明这些新动作可用。
