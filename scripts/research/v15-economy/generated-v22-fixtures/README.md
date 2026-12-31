# Wave 3 独立测试档

根目录六份 `*.save.json` 都来自 V22 工厂与真实 `serializeSave`。每份至少有一个 strict 场景直接读取。
`cases/` 另有 29 份派生输入。40 个场景由 9 个预算、4 个钱包、6 个熟务、7 个邀约、11 个战斗题及各一次回归、试演、投资组成。
每次只往新的隔离浏览器上下文写入。不要在个人游戏页导入。

## 合拢后运行

strict 比较当前 HEAD 和 HEAD:src。随仓 `manifest.json` 固定于生成时实际源码提交，清单本身入库也会改变 HEAD。
在已安装锁定依赖的干净项目根目录，以 Node 24 执行下列命令，得到与本次合拢一致的 `current/manifest.json`。该目录仅本地使用。

```sh
bash scripts/research/v15-economy/generate-v22-fixtures.sh
npm run build
npm run preview -- --host 127.0.0.1 --port 46731 --strictPort
```

另开终端，使用同一工作树和已安装匹配 Chromium 的 Playwright 1.58.2。

```sh
node docs/design/v15-ux-arch/wave3-playwright-qa.mjs --mode strict \
  --preview http://127.0.0.1:46731/ \
  --manifest scripts/research/v15-economy/generated-v22-fixtures/current/manifest.json
```

`generate-v22-fixtures.sh --check` 在相同源码树上重算随仓快照并逐文件比对 SHA-256，零写入。
只有计划更新随仓快照时才用 `--snapshot`。运行前须能读取 U15 固定的 C4 设计提交及清单的来源提交。
脚本不更改版本、不载入用户档、不把战果注入挑战。页面控件、声画及实际点击验收仍由 strict 在对应 UI 上执行。

## 验收口径

- 时钟用每行的 `clockMs`。F64 主档存于入睡前，8 小时由宿主真实结算。低料档按最短回归通知时长离线，已练到 +78 并解开可用经脉，仍缺下一次破境灵气。
- F99 和 F100 同钟分跑。F165 为 R3 F164、三星 +60；+70 与 +78 均先由实际报价和付款试算验证。Q8 用 F245，挑战确实失败才允许当作入口。声画轨迹和答题结果须在页面产生。
- 初轮回档与镜前档保留选择权。生成器在副本上实际轮回、调用心魔决斗、胜后才付破境石、九雷守护及第一雷中途重读。镜前直接开劫必须失败。
- `duty` 正例按每行 `request` 操作。文火只托 1 炉，留草 20，不离线；确认本身不扣草，待真实炉次结完再比对。洞府预留 100，补两格，原位保留留养田。赤炉选两令，记录不升。负例都未获所需手证或图、旧纪录。
- `invite` 正例只存候选。反例由 Store 真实展示并略过首次邀请，抵达 F10 仍不足 15 活跃分钟。不可在装载或阅读时预发课程补助。
