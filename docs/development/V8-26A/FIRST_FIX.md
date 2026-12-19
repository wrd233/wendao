# V8-26A · 第一笔缺陷修复

基点 `5fadb47ad9464a3531b5d9e5db7e52b7a120a13c`，树 `f69039f9973a2ca5ac6881c8bfce3295af1ece8d`。按任务书重建，不依赖远端移动分支头。Node 24、原锁。两种档案类别保持分开：初始化与正式锁妖塔得到的原物，及明确标记的第 55 层／同型双真身临界样本。

## 装备写盘

基点剥下初始青竹剑时强制主档写入失败：返回 `true`，订阅先看见空槽，磁盘仍是青竹；故障解除后普通 `saveNow` 反而落盘了未获确认的卸下。修复直接槽位入口沿用持久化先行的提交器；错误只改变存档状态，随后的普通保存不会重做操作。成功后同一补丁发布物种与原物槽，不改同型歧义、试炼、战斗态或原有铁券规则。无浏览器的适配器继续在原有回调中读已更新的内存；此兼容分支没有浏览器主档，不将其视为有原子写盘保证。独立回归确认现有试装适配器可回读其回调所存的正确装备。

```sh
node docs/development/V8-26A/equipment-audit.mjs --baseline "$BASE_REPO" "$OUT/equip-base.json"
node docs/development/V8-26A/equipment-audit.mjs --run "$PWD" "$OUT/equip-fix.json"
node docs/development/V8-26A/equipment-audit.mjs --check "$OUT/equip-fix.json"
# 预期非零，equip.failed.memory-weapon
node docs/development/V8-26A/equipment-audit.mjs --negative "$OUT/equip-fix.json"
npm run test -- src/store/firstJourney/equipDurability.test.ts src/engine/loadoutPreview.test.ts src/store/towerActions.test.ts src/store/natalCraft/index.test.ts
```

锁妖塔实验从零开始实打五层，丝剑为第四层实物、在第五层选择时被观察到。写失败、再次保存、过期决策、重新确认、换回和同种歧义分别检查；一例具名换装在配额拒绝后重开报价，仅成功一次。没有手写初世战果；第二真身单独作为故障夹具合成。

## 成长判断

`bridge.mjs` 独立编译两侧真实引擎；共同格式见 `bridge-base.jsonl` 与 `bridge-fix.jsonl`。第 55 层连续四个星级实际改变剑影：首个有效伤害约 198.6541 至 264.8721，倍率 0.12 至 0.16。基点误判四次；修复不预写这些结果。未穿、覆盖、资源不足、首击即杀和护甲还击单列，不能将候选潜力报作本场已生效伤害。

## 证据

`economy25-audit.mjs` 校验稳定的未压缩旧事实；压缩只验证传输完整性。旧脚本与旧数值约束留存。存档付讫身份、空间峰值、故障与重装载见同目录的 `receipt-audit.mjs`。
