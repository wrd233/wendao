# V8-06A · 水墨视觉剧场

基点: `1ca3d45cf8e3ff252d624fd9e12a7fe7e285855a`（`origin/feat/v8-living-world`）。交付分支仅 `codex/v8-06a-ink-avg-theatre`。未合并、未部署。

- [导演稿与技术边界](DESIGN.md)
- [十二人立绘与资产预算](ART.md)
- [首轮观察与二轮精修](POLISH_LOG.md)
- [生产 Chromium 复验](QA.md)
- [新旧档、重温与大字测试](entry/README.md)
- [Before / After 实拍](screens/README.md)

## 复跑

```sh
export PATH="/opt/homebrew/opt/node@24/bin:$PATH"
npm ci
npm run typecheck
npm run test
npx --no-install vitest run tiandao/workbench.test.mjs
node tiandao/world-catalog.mjs
node tiandao/validate.mjs src/data/tiandaoArcs/*.json
node docs/development/V8-06A/verify-integrity.mjs
node docs/development/V8-06A/verify-legacy.mjs
npm run build
```

`verify-integrity.mjs` 需可读固定基点，比较三部原卷除新增拍点外的全部结构（包括正文、条件、抉择、后果），并查许可路径、拍数、节奏与 WebP 预算。独立浏览器验证方法和外部 Playwright 路径见 [QA](QA.md)。

## 玩一遍

用真正的空白浏览器游戏档进入仙山：山门外下雪，守卷人递来一支笔。「初世起心」三选一只在卷首留字，既不定职业也不给奖励；收卷、跳过可直接入山。长生录卷首的「重温初入」对任何档开放，回看不替当年的自己重写题记。已有存档不自动打开序章；自动化冷启动默认沿用旧路径，验收可加 `?prologue=1` 明确走空白档序章，已有档仍不受影响。

天机阁内打开一封来书。轻点对话区或按空格可补齐当前一句，再推进；要回味可开「回看」；「自动」由这句字数与停顿决定节拍。读或跳到抉择都不代寄信，直到确实选中一枚抉择签才落笔。亲传的拜师、来信、回书、辞山与跨世相见同样走这座舞台。传授与赠物仍要亲手确认，不更改已有师徒、礼物或重逢条件。
