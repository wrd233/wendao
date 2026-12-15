# V8-06B · 仙山冷起与藏剑阁精修

从固定基点 `1ca3d45cf8e3ff252d624fd9e12a7fe7e285855a` 独立验证。没有改存读档、道则、天机剧集或画像，没有安装新的项目依赖。

- [设计与取舍](DESIGN.md)
- [弱网、首次切场、帧耗与复跑方式](PERF_REPORT.md)
- [图像逐张压缩、观感和双端差异](ART.md)
- [按需样式与冷热连切](CSS.md)
- [启动依赖图及实战同值复验](perf/boot/BOOT.md)
- [首轮问题及二轮精修](POLISH_LOG.md)
- [基线、首轮、终版浏览器截图](screens/README.md)

Node 24，按仓库原锁安装。不要用任何玩家存档做验证；测试用独立浏览器上下文和脚本创建的进度。

```sh
npm ci
npm run typecheck
npm run test
npx vitest run tiandao/workbench.test.mjs
npm run build
node docs/development/V8-06B/perf/verify-scope.mjs HEAD
```
