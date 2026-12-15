# V8-05A · 天道创作与游玩交接

固定基点 `05f7c7cfc89ec0c0bad62118d30414868ed09881`；独立交付 `codex/v8-05a-tiandao-agent-workflow`，不合并、不部署。

- 玩家：仙山「长生录 → 天机阁」。可直接读山中原作，也可复制创作包，请能读本仓库的创作者续写。回到天机阁，选文件、拖进来，或粘贴来卷；看过卷封再决定是否收入。
- 创作者：[导演手册](../../../tiandao/AUTHORING_GUIDE.md) · [接手提示词](../../../tiandao/prompts/tiandao-director.md) · [v2 协议](TIANDAO_V2_PROTOCOL.md)。导出的不是存档，游戏不代寄，也不调用远方模型。
- 验收：[设计](DESIGN.md) · [两轮精修](POLISH_LOG.md) · [实玩与复跑](QA.md) · [截图索引](screens/README.md) · [冷起对照](PERF.md)。

## 命令

```sh
export PATH="/opt/homebrew/opt/node@24/bin:$PATH"
npm ci
npm run typecheck
npm run test
node tiandao/world-catalog.mjs
node tiandao/world-catalog.mjs --json
node tiandao/validate.mjs
node tiandao/validate.mjs path/to/arc.json --draft path/to/chronicle.json
npm run build
```

无参验真检查仓内三部原作；完整支线、门槛和实际奖励上限分开输出。用 `node tiandao/validate.mjs docs/development/V8-04/samples/forbidden.json` 可复现旧式越权样例的非零退出。底稿对照只说哪些条件已见、哪些尚待，不代替玩家游玩。

## 验收边界

阁内原作、客卷和 v1 旧卷均离线运行。试剑帖并非战斗入口或战报：请实际去论道台或塔下亲履其约。当前可验证的塔王是首次亲破，或在既有游戏记录能辨认时的新亲破；无法辨明的重复战不算。已完结卷保留选择和防重标记，不占八部在读席；旧卷架有所存上限，不自动抹去已经发生的事。

浏览器复跑在隔离档中置备境界与物件，让玩家实际点击鬼市、雅集、论道、读信与兵解。手机按 390×844 Chromium 触屏验收，不代表实体手机或移动 Safari。冷启动对照和延后加载的边界见性能记录。
