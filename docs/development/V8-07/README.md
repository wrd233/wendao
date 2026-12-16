# V8-07 · 五境探幽与奇遇因果录

固定父提交：`c9e150352c40366e1dd83ea241dd3305e6670320`（`feat/v8-living-world`）。交付分支：`codex/v8-07-ink-exploration-scrolls`。此分支不包含集成或部署。

在锁妖塔点「探幽」。新游按当世进境开卷，返照潭仍循原来七条旧迹；画里读齐三处后，人和事才走上台。神识一扫不改档。五地的十折戏各有两种去处，一处决定只得一份信物；旧世走过的地方可以回看，今生未破对应塔关时不准再采撷。废殿亦可由化神开画。

- [故事长卷与触发因果](STORY_BIBLE.md)：从潭边的一双小鞋，追到闸、炉、渡和殿上那行家书。五境门签取当前实战的守关对手，题壁旧谣另列。一切传闻不冒充个人战绩。
- [实物、美术与体积](ART.md)：横竖两套构图，10 张 WebP 共 1,101,400 字节；`shasum -a 256 -c docs/development/V8-07/assets.sha256` 可单验原画副本。复用 8 张既有立绘。
- [设计](DESIGN.md) · [首轮挑刺、二轮修正](POLISH_LOG.md) · [双端验收与复跑](QA.md)。正式证据在 `screens/base`、`screens/before`、`screens/after`，触屏用隔离 Chromium 模拟，没有用个人浏览器档案。
- `src/engine/exploration` 负责只读见闻核验和单次提交；`src/data/exploration` 收五境画签与拆卷分镜；`src/components/panels/tower/exploration` 负责剧场、画纸和手账。结果经既有存档写入闸口保存，按所选时的世次与岁数进「山河纪」「传世物」和天道底稿。天道只看游戏已写下的题记，不带玩家自由题名的原文。
- 既有夜市或留养系统已覆盖的旧信息，若此前未在一次抉择时真实见证，不会事后凭空补写。重温看当时的处境，不用今天的境界重写那一夜；也不会再发一次物。锁妖塔驻守与 V21 读取沿用旧规则。

## 原锁验证

```sh
export PATH="/opt/homebrew/opt/node@24/bin:$PATH"
npm ci
npm run typecheck
npm run test
npx --no-install vitest run tiandao/workbench.test.mjs
node tiandao/world-catalog.mjs
node tiandao/validate.mjs src/data/tiandaoArcs/*.json
npm run build
git diff --check c9e150352c40366e1dd83ea241dd3305e6670320 HEAD
```

全量 **895/895**（102 文件；比固定基线多 32 项），其中天道工作台定向 **10/10**；名物册 26 节 / 422 条，原三部剧集 **3/3** CLI 验真。实际浏览器轨迹及具体包体对照见 QA 证据。复跑旧迹、跨世、镇妖与冷启动的独立入口分别为 `compatibility-check.mjs` 和 `cold-check.mjs`。
