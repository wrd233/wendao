# Chrome 159 双端验收结论（本轮重新实测的冻结候选）

| 版本 | 来源 | 原件结论 |
|---|---|---|
| 基点 | `4bf127b3cf09f86664a554ac1fdfc987b624c88b` | 8/8 正式旅程（含两次完全空档），156 张步骤原图、134 次可信输入；冷首屏 1,089,775 B |
| R1 | `79c6e57fab25e14ce67ecd38e4e51c83e8cea443` 首轮归档的 src/dist | 6/6 正式旅程，118 张、102 次；8/8 独立镜台，38 张、38 次。冷首屏与 12 秒尾部均 +3,138 B，不能标成可发布绿色首笔 |
| R2 | `bf8226ae6b46e82a227a2a7c12e179de64228137`，树 `8a1e667591af7849d446c645f065e71ad3e797f1` | 8/8 正式旅程、156 张、134 次；8/8 镜台、8/8 同件消融，桌面/手机实际拒写后恢复。冷首屏与12秒尾部均 **+6,167 B**，是严格红灯，不应据此批准发布 |

Mac Chrome 159.0.8154.108，外置 Playwright Core 1.58.2 / Node 24.19.0。正式旅程共22条，430张步骤原图、370次可信输入；桌面1280×800/原生鼠标，触屏390×844；每条保留约70–76秒连续录像。设备与轮次做的是**同一批固定输入，不能改报为独立抽样的统计胜率**。开发验收台与宿主专项另计，复算约数秒；重录全部素材需数分钟以上。

**关键正负例。** F45移动时只有近应镜胜，944刻；F45静立只有蓄远镜胜，1,632刻；F55守架再跟进只有老竹借镜招胜，4,050刻。免费试演不动账，随后真实胜方每次只结算1局，“错原物”全部拒绝。“把普通白镜也判为胜”严格退出1。另有 F50 第91序普通实付野锻毒葫 r54 与 F72 第二世自然F29衣 r29 的成对消融，同样的清单、支出、阵容与输入，保留原物异相均胜，只去印均败；每次异相扣的血都能在同刻同目标的正式战斗日志找到。衣5次推请求仅4次位移，“5次皆移位”严格退出1。

**写盘 / 省电 / 断网。** R2 桌面与触屏的换装在真实 QuotaExceeded 条件拒绝时内存与磁盘都保留老竹；恢复后再点才换为 r1。既有卸下入口在写满时也没有发布空槽。三档 rich/eco/still × 两端在热路线断网重载后均复现线上618刻、剩余150血、敌血0；硬切期间源端发送0字节，离线资源失败有留证，不冒称清空控制台。独立宿主标签隐藏检测，三档在真隐藏1,653–1,654ms时绘制与仿真刻数均不变，返回可见才继续。早期档未开始过第一场战斗时，两端即时/静置后断网均可见首页提示但不能首入塔；每个案例的联网恢复后通过真实点击到塔门，V21钱物与场次不变。高层存档中从未打开的备战页也不能被“热路线可用”掩盖。

**下载包。** 为避免中断后误报，本轮在独立持久目录从冻结输入重新完成。上次临时原图没有混用或当作此次交付。保留的基点包和 R2 包分别内含 gallery-base.html/gallery-final.html，可离线浏览；R1为历史红灯，见对应实拍包。小图集的36张图片全部是未裁切原本，见 gallery.html。把三份原包及验收工具包附带的 `browser/r1-transport` 合并后，可运行 README 的严格原证校验。

- 正式页面：`browser/final/phone-17/07-five.jpg`、`09-trial.jpg`、`10-decision.jpg`、`13-rematch.jpg`、`19-reloaded.jpg`；`browser/final/desktop-73/11-undo.jpg`。各相邻目录内有 `continuous.webm` 和带时间戳的 `input-trace.zip`。
- 开发台第一、二轮触屏对比：`browser/r1-mirror/phone-natural/practice.jpg`、`browser/final-mirror/phone-natural/practice.jpg`。二轮同屏五选择实测底部540/844像素，不把开发台冒充正式 HUD。
- 真实异相/消融：`browser/final-field/{desktop,phone}-frontier-robe-{original,control}/battle.jpg`、同目录 `battle.json`、`battle.v21.json`；葫为 `field-gourd`。
- 冷/预热边界：`browser/final-cold/phone.json`、`browser/final-transport/phone-br.json`、`browser/final-first-entry/phone-immediate/receipt.json` 与 `browser/final-power-phone/phone-17-offline-eco/actions.json`。

本报告只锁定上列三个来源，不代表其他远端分支已合并、部署或实测。若后续交付了另一棵最终树，其完整打包哈希和浏览器原证须单列。
