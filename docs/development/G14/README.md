# G14 · 七道与宗门
固定基点：`16a31f17935decf236eefe6092eb255dad767917`。本任务独占 `codex/g14-dao-and-sect`，不接其他任务的未合入实现。

## 在干净副本复跑

使用 Node 24 与仓库原锁。macOS 可将 Homebrew 的 node@24 加到 PATH。独立试玩仅绑定回环地址，不接默认游戏入口。

```sh
npm ci
npm run typecheck
npm run test -- src/game/dao src/game/sect src/rebuild/features/sect
npm run test
npm run build
node tools/rebuild-sect/audit.mjs
node tools/rebuild-sect/run.mjs build
node tools/rebuild-sect/verify.mjs
git status --short --untracked-files=all
git diff --check 16a31f17935decf236eefe6092eb255dad767917 HEAD
```

## 代码入口

- `src/game/dao/index.ts`：`tryLoadout(['剑','阵','星'], 8)` 返回权柄承载结果；`checkRoute('剑', { without: ['掌门','经商','自身塔胜'] })` 逐段核对证据；学习、协同与作品版本使用独立纯函数。作品记根、父本、原作者、改作者与可验证的失效条件；撤回影响下一份授权，不收回既学。
- `src/game/sect/index.ts`：`qingxuanChoice('rescue')` 与 `qingxuanChoice('handover')` 分离违约救人和先交印再救；`recognitionExample('private')` 验证本人见两处独立私事。在独立 G04 演示账中，先取 `const fund = beginFund('founder')`，再用 `planGrant(fund, makeOrder(fund, 800))` 取得拟落账结果。
- 审计复算后才读取签发 CSV。八路 88 行、删减依赖 80 行、承载 16 行，另对照 8/64/48 行（可达、应变表、反例）及 49 项非本门排除。普通通才不需要第八道，也不把账面候选作亲证。
- 清玄守阵 7；落水后守 1、渡救 6；有人实际交印接替后再救，不毁约。余 1000 请求 800：公议保 500 拒批，示例自治峰份 400 拒批，奉祖实拨 800 留 200；审计用 G02 编解码、G04 流水重建核对收支。工约 10 件实分 3/7，余数保留，16 脉按实际归属分时；复掌不追旧赠。
- 路线证明是给定证据条件下的可达性，不自动生成现场、送奖或宣称亲历；剑阵协同只结算对应动作，不重建塔域引擎。

## 只读对照与复跑差异

规则来自 `05-dao.md`、`13-people.md`、`14-sect.md` 与 `16-chronicle.md`。签发基线单独回放 878 项。两条基线同时跑时共享 CPU，旧的 G05 回放用例曾超 5000 毫秒；逐条复跑通过，未改超时或减弱断言。

## 浏览器入口与证据

`node tools/rebuild-sect/run.mjs dev` 使用回环地址 `http://127.0.0.1:48141/tools/rebuild-sect/`；`node tools/rebuild-sect/run.mjs preview` 使用 `http://127.0.0.1:48142/tools/rebuild-sect/`。可挂载组件由 `src/rebuild/features/sect/index.tsx` 导出。验证脚本使用仓库外的 Playwright 1.62.1 与 Chromium 158.0.8127.0，设置 `PLAYWRIGHT_PATH` 与 `CHROME`；默认 Playwright 下载浏览器时可不设后者。

390×844 触屏减动、1280×800 桌面键鼠各 39 个控件动作、17 笔接受、1 笔超载拒绝、3 次刷新，另验旁观接管与旧页拒写。一笔奉祖批款真实消减 G04 公库至 200，接收者使用独立资产持有。首次浏览器验收发现空白页存储哨兵被误触发、旧页提示遮挡按钮；限定同源监测并把提示纳入案卷布局后复跑通过。未使用真机。

- [手机承载超限](screens/390x844-02-overload.png)
- [手机清玄救援](screens/390x844-04-rescue.png)
- [桌面奉祖批款](screens/1280x800-09-funded.png)
- [桌面交印复掌](screens/1280x800-12-return.png)

`verify.mjs` 将完整证据写进仓库外的新目录并打印位置，各尺寸 13 张图，附 `report.json`。新增文件路径见 [files.txt](files.txt)。
