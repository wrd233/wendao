# V8-28B 双端记录与复跑

## 判定与边界

下列新实拍的**生产源码**是 `9692d65b96f17d4a8ea9d5a433141ac6adf3ec4b`，冻结基点为 `7b56af1abd1c46eb0532b5cd1229b96af355169a`。如果最后候选的生产源码又变了，这一栏只代表该次快照。没有读取玩家真实存档，也没有使用展台端口、部署站点或用户浏览器配置。使用 Mac Chrome 159.0.8154.108、Node 24.19.0、Playwright Core 1.58.0：1280×800 真鼠标和 390×844 Chromium 触控；后者**不是物理手机**。

**已独立读证，冷首屏未过。** 同机重新构建基点与上述候选，不操作页面的第一个安静点分别是 10 项 / 1,076,538 B → 10 项 / 1,083,607 B；1.75、5、12 秒均为 12 项 / 1,081,459 B → 12 项 / 1,088,528 B，桌面和手机一致。原始正文 **+7,069 B**，同机静态 gzip +2,611 B、Brotli +2,264 B；最大 JS 424,672 B，无 >500 kB 包。不是延后几秒就不计数：包括 Service Worker 预取、CacheStorage 中的 JS/CSS/HTML，装饰图片不混充脚本。基点与 R1 原始包另解封重验：30 组、294 帧、364 次可信手势和 30 段录像，R1 实际 +2,441 B。新候选没有冒用上一份遗失的 R2 Raw，全部重新跑。三个归档的原件读取均可脱离首次运行的机器；新候选 902 份文件已在另一台机器逐项复核其字节数和 SHA-256。

## 实际看到的事

| 场面 | 新候选结果 | 原始资料（完整包根目录） |
|---|---|---|
| 首局、第五层换剑、留旧剑和读档 | 17 换后原物 r1 随行 3、旧剑保持 5；42 留旧剑后 8、r1 零；两端各自归山再读档。各端另走没有测试存档、时钟或 RNG 注入的八战路线，不能把两条自然录像当固定种子的样本。 | `r2-play/{desktop,phone}-{17,42}/`，`r2-natural/{desktop,phone}-0/` |
| 普通装备和旧剑共存 | 在正式器物界面用 12 石＋1 草购得同类新原物 r11，另花 12 石强化它；老竹剑 +5 / 35 次 / 八条雷痕不动，身份来源沿原档仍为未知。试演或取消不收费。 | `r2-heritage/{desktop,phone}/` |
| 383、384 与拒写 | seed17 既得钱包起始 478,125 石 / 10,559 草，经 373 笔实付野坊人为造压（不是自然掉落率）。383 时公开 V27 报价 12 石＋1 草；同一 UID 实际领为 r383。384 时无可买报价，也不扣费。写满时磁盘未换，恢复后仅成功一笔。 | `pressure/receipts.json`，`r2-crowded/`、`r2-full/`、`r2-quota/` |
| 同名不同物的保管/交还和回收 | **独立 C 接入复验台，非已上线界面。** 已锁 r43 由 384 封存到 383，再取回同一原物至 384，其他 383 件不变，无支付。另一路明示回收 r43 得 2 魄，同类同异相 r231 不变；回到正式公开 UI 可再次购买 r384。过期、写满、重复、未确认均有原始拒绝证据。 | `r2-custody/`、`r2-bench/`、`r2-restore/` |
| 稀有能改变胜负 | 真实 Store 复验台的受控同敌局，**不是自然胜率**。水镜 F45 贴身/蓄势，旧竹剑 F55 借招，五臂中各自只一臂胜，分别 944 / 1,632 / 4,050 tick。借招首次 48 石＋4 魄，卸换重装免费。F50 毒葫胜 3,659 tick/20 次，去掉唯一异相后败 3,197/0；F72 雷衣胜 4,837/5 次、反事实败 4,729/0。五次推击中一发碰壁，只有四次确实推动目标。 | `r2-mirror/`、`r2-field/` |
| 三档、后台、未预热首入 | 双端三档：已进过塔时，在线与物理断线重战同为 F5 胜 618 tick，玩家 150、对手 0。另一条原生标签检查：三档真正隐藏 1653/1652/1654 ms，帧数 42→42、24→24、25→25，逻辑也不进，返回继续。未预热初入四个反例：主页在，初次入塔未成，零新发奖，恢复网络后均能回到真塔门。 | `r2-power-*/`、`r2-native-hidden/`、`r2-first-entry/` |

核心记录器复验 **29 组 / 222 张 / 242 次可信输入 / 20 段录像**（并非所有观察都有录像，原生后台另有原始时序记录和三档截图）。附加受控水镜 8 组/38 张、葫芦和雷衣 8 组/16 张、首次离线 4 组/20 张；合计另 20 组、74 张和 62 次已记录的可信输入。不能把视口重复当独立世界，或把控制台试验台误报成正式玩法可达。

## 复算、破坏副本和重跑

需要 Node 24，额外的媒体检查需要 `ffprobe`。原始完整包为 `V8-28B-9692d65-Chromium-complete.zip`（66,316,189 B，SHA-256 `0696af924a091e3e71f5960e72484269fc238ef24f40c2d08c9d6608fb6ee16d`，902 个原始文件、逐文件指纹），见 `RAW_MANIFEST.json`。代表实拍见本目录 `samples/`，机读摘要见 `receipts/`。

```sh
export PATH="/opt/homebrew/opt/node@24/bin:$PATH"
D=docs/development/V8-28B/browser
# R 为原始包的绝对解压路径，不要在原始证据里跑游戏。
node "$D/check.mjs" --check "$R" r2
node "$D/check.mjs" --negative "$R" r2
node "$D/extras.mjs" --check "$R"
node "$D/extras.mjs" --negative "$R"
node "$D/extras.mjs" --cold-gate "$R"   # 此生产快照必须因 COLD_GROWTH 而退出 1
```

基点全原件包 `V8-28B-base-Chromium-originals.zip`（SHA-256 `3ac1d476d4e559c6262de14595fef2430a4053aaa5e1022d35cc7a82bc37b9d6`）、R1 包 `V8-28B-r1-Chromium-originals.zip`（`491f018a06f86a7aceba865f1716d9f87589de39cc2c3b0264e641e9e359ad23`）解到同一外部目录；`V8-28B-paid-capacity-fixtures.zip`（`036cba6c9160d3db87476691e9651731e3e32bab46d4609a422e36b00a1500ba`）解到其 `pressure/`。然后 `node "$D/check.mjs" --check "$R" base r1` 并以 `--negative` 重跑。负例保留 383 这个正确数量和 2 魄正确入账，但把应留的同类 r231 换成 r43；必须拒绝。

重新打包生产构建时，在每个独立工作副本按对应源码执行 `npm ci && npm run build`，输出目录不可相互覆盖。在冻结基点建立 baseline；R1 从独立同基点应用存档的 R1 源码差分（见 `prepare-r1.py`）；R2 使用实际需要测试的候选：

```sh
python3 "$D/prepare-r1.py" --verify-overlay
python3 "$D/prepare-r1.py" --from-repo "/absolute/full-frozen-clone" --into-new "/absolute/r1"
# 先在 /absolute/r1 完成 npm ci 和 npm run build；不能从安装了旧版的全局 Vite 代跑。
export PW_PATH="/absolute/path/to/playwright-core" CHROME="/absolute/path/to/Chromium"
export V828B_BASE_SOURCE="/absolute/base" V828B_R1_SOURCE="/absolute/r1"
export V828B_FINAL_SOURCE="/absolute/candidate"
OUT="/absolute/new-browser-evidence"
node "$D/run.mjs" "$V828B_BASE_SOURCE/dist" "$V828B_R1_SOURCE/dist" \
  "$V828B_FINAL_SOURCE/dist" "$OUT" base,r1,r2
node "$D/run-extras.mjs" "$V828B_FINAL_SOURCE" "$V828B_FINAL_SOURCE/dist" "$OUT"
node "$D/extras.mjs" --check "$OUT"
node "$D/extras.mjs" --negative "$OUT"
node "$D/extras.mjs" --cold-gate "$OUT"
```

`run-extras` 仅解压两个已验指纹的前轮沉淀样本（不是玩家存档）到新临时目录，实跑当前源码。镜、葫、衣使用真实发行模块的正式动作，去异相是明确标记的 QA 反事实。前端未接 B28 新动作的部分，不在公开页面造按钮冒充接入。
