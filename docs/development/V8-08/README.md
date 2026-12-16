# V8-08 · 水墨声景

固定基点 `5534631246fcec775229a26c8e0e6d934cb799c2`。独立交付分支 `codex/v8-08-ink-soundscape`，不包含合并或部署。

从仙山或剧场的小印开声，也可以在「存档与设置」调山河风物、松风丝竹、金石行止。总静音不会覆盖三轨比例；静音时可以先调，开声才试听。横竖屏和较大字号下，旧存档页仍沿用局部滚动。

- [声学设计](SOUND_DESIGN.md)：为什么雨檐比江水近、琴弦不织固定副歌、五兵形如何凭起音分辨。
- [试验与试听时间表](ACOUSTIC_AUDIT.md)：同一生产声学代码下 44.1 / 48 kHz 两套离线渲染，66,929,070 个采样值的门限、压力、响度与节点释放。
- [两轮调音记录](POLISH_LOG.md) · [实玩复跑](QA.md) · [对照截图](screens/README.md)。额外字号和窄横屏是补充，不替代标准桌面与触屏全流程。
- 音景代码只有真正用得上才加载。无外部音频文件、无新 npm 依赖。独立混音偏好不写入 V21；原有总开关沿用原存档字段。音频乱数与战斗隔离。
- 审计和浏览器开发工具只用合成档；不打开个人浏览器档案或修改系统音量。报告的响应大小是本地预览编码体，并非测速承诺。终版手机为 Chromium 触屏模拟，试听为未归一化的离线 WAV，不是实体耳机或手机扬声器录音。

## 验收命令

```sh
export PATH="/opt/homebrew/opt/node@24/bin:$PATH"
npm ci
npm run typecheck
npm run test
npx --no-install vitest run tiandao/workbench.test.mjs
node tiandao/validate.mjs src/data/tiandaoArcs/*.json
npm run build

# Playwright 1.66.0 装在项目之外，只供声学审计。
export PW_PATH=/path/to/external/node_modules/playwright
export CHROME="/Applications/Google Chrome.app/Contents/MacOS/Google Chrome"
node docs/development/V8-08/acoustic-audit.mjs
```

另按 [QA](QA.md) 说明对生产构建运行双端实玩。全量 **927/927**（107 个文件，基点 895）；原三部天机剧集 **3/3** 验真。零 Vite >500 kB 告警。
