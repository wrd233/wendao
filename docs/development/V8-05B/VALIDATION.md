# V8-05B · 验收与复跑

使用 Node 24、仓库原锁。基点 `05f7c7cfc89ec0c0bad62118d30414868ed09881` 的 756 项测试（87 文件）原样通过。除独立临时目录中的 Chromium 验证器外，无项目依赖变更。

```sh
npm ci
npm run typecheck
npm run test
npm run build
node docs/development/V8-05B/route-audit.mjs
node docs/development/V8-05B/build-audit.mjs dist
git diff --check 05f7c7cfc89ec0c0bad62118d30414868ed09881 HEAD
```

给 `build-audit.mjs` 再传一份固定基点生产目录以比较首页原始字节。它同时从 index 和可玩首页必需的 mount 检查静态依赖；另由浏览器记录从仙山到山河的实际资源请求。画卷与相关场景不在首页静态依赖链。

焦点实测走旧仙途录按钮，不制造新主线锚：分身命中真实岗位、宗门命中原灵脉。固定基点没有独立的名门仙途录聚光；名门验证走原「游历山门 → 天下名门」和新山河地标，不把直达冒报为旧聚光。StoryLamp、StoryHub 和 ChronicleBook 挂载同时以原线审计与浏览器入口确认。

双端复跑命令、操作、上线前两轮和截图见 [POLISH_LOG.md](POLISH_LOG.md)。390×844 使用 Chromium 的触控仿真，不等同物理手机或 Safari。所有存档使用专用临时上下文；不接触真实玩家资料。实测记录在 `validation.json`。
