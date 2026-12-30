# U1.5-3｜玩家面去黑话与水墨文案总词典

**结论：玩家需要的是因果、代价、去处，不是引擎的变量名；也不需要代开日课。** 数字可以准确、严肃、可复算，但要说明“为什么现在要看这一项”。先修骗人、后减学名、最后改语气；不能让文学包装藏住价格、概率、限定条件或零收益。

源码取证：`51d7993656ea3dc5174e6cc88e0febb79cbb471f`；本轮读取 HEAD `2ea90040f582d678c20778ad3f74ac8bfaed866d`。沿用 [U1 钱包](./U1_WALLET_AND_RESOURCES_UI_SPEC.md)、[U2 游乐场/托管](./U2_PLAYGROUNDS_AND_DELEGATION_SPEC.md)、[U3 邀约/归山/败局](./U3_INVITES_HOMECOMING_DEFEAT_SPEC.md)，不重定义资源、权限、结算或新 API。V22 拒绝其他版本；抽卡方案仅 A；不改变扫荡九成和旧关许可。

## 1. 施工表及覆盖范围

[机器词典 u15-copy-table.json](./u15-copy-table.json)：169 个不同源行，53 个文件，优先级 P0 23、P1 99、P2 47。每行具有 `path/line/sourceLine`（精确原文）、`category/priority/visibility/surface`（呈现位置、状态和证据）、`replacements`（局部原句与替换、不是全局代码改名）、`note`（前置/条件）。多条旧词命中同一行合并，**不可全局 replaceAll**，尤其不要对内部 ID/结构字段、监听器、数据属性、引用键做替换。未确认挂载的数据文案标为候选，不统计为已实际见到的视觉界面；旧入口明示移除而不是维持兼容。未做全路径实时双端渲染，不宣称零漏词。

目录覆盖：`git ls-files src/components src/data` 共 669 个文件，576 个 TS/TSX（300 TS、276 TSX）；扣除测试/规格，共 494 个非测试 TS/TSX。文本扫描覆盖全部，不以文件名白名单藏起问题；79 CSS 检索 `content` 文案，3 JSON 检索说明字段，图片/二进制不从压缩字节推导文案。源行正则把数据、渲染表达式、ARIA、提示及报错一网收进候选；逐行裁掉 `data-...`、样式名、类型和值枚举、注释、内部代码、测试名及编码包。范围正负对照见 §4；源字符串无法静态展开的事件/错误/剧本导出另设真机门禁，没匹配不能当作无问题。

## 2. 必先改的真误导

|位置|原文 / 缺陷|应改（真实渲染条件见 JSON）|
|---|---|---|
| `src/components/modals/DaoBodySheet.tsx:151` | 破境成功才扣灵石。当前六百关入劫逻辑实际支付在开始前（`src/engine/tribulationEngine.ts:213-233`），只改字不会修账。|「入劫前需支付所列灵石」；现态报价 + 本次失败规则，在确认纸上准确呈现，按 V22 owner 的最终扣费规则复验。|
| `src/components/panels/CultivationHub.tsx:118-127` | 淬体成功 · 灵力 +0 的可能（只有动作返回真，不用实际非零增益作提示门槛）。| 真实有增益再播“本次淬体 · 灵力 +{n}”；零收益拒绝后「这口灵气暂不能淬体，本次未扣」；若扣费仍发生必须显示真实结果并阻断交付，不允许伪称未扣。 |
| `src/components/panels/AnnalsHallPanel.tsx:72-85` | 本命祭炼成功 · 进境至……（由旧级 +1 推断，而非确认后级）。| 取实际非重复成功后的器物；重复、无变动不播升级。 |
| `src/components/modals/OfflineBriefingModal.tsx:51-55,72-85,159-162` | 已入账回单仍把无下一步的出口写作“收下奖励”。| 「收起」；归山卡严格按 U3 去看真实可行事项，不重新领奖。 |
| `src/components/panels/star/StarCallAltar.tsx:310-335,338-354` | 将首礼十令、旧概率承诺、随机角色和旧 20 连首礼混写。| 首礼纸只写“十枚请星令待领”；选择双人后按真实 A 的自然命中改发规则显示，不抬稀有度、不多发卡；旧 20 连分支删除。实际首十连保底若仍存在，需按真实新表另示，不擅删权利。 |
| `src/data/v11StoryCopy.ts:115` | “提一波武器与护道人”当真身落败通用解。| “此战尚未斩杀。先看最后失手的是哪一招。”用 U3 的 12 项带证据诊断替代泛泛劝花钱。 |
| `src/components/world/WorldDomainHub.tsx:50-53` | “稳定产”即便没破条。| “可亲赴 75 秒讨伐；破条后所得镇世魂晶可换轮回信物与尊者。”零破条不承诺收益。 |
| `src/components/hub/HubMountain.tsx:635`、`src/components/playerLoop/DailyRoutineBar.tsx:74,117,139`、`src/data/v11StoryCopy.ts:368-380` | 每日四拍、余约几分、今日已爽完。| 主入口按 U2 减法移除；可选去处仅实事、按需收起；不保留改名后的任务分母/倒计时。 |
| `src/data/starGuardians.ts:667` | “满状态复活（70%血盾+清零闪避CD）”自相矛盾。| 让 Codex 2 以实际回血/盾基准确认 70% 对象、频率与冷却；用“复活后血盾为 70%，闪避立即可用，每场 1 次”有条件展示，不能以文字补战斗账。 |
| `src/components/modals/SaveModal.tsx:184-198,254-264` | 泛“版本是否受支持”、原码；易被误当可迁移。| “这份存档无法读取。请确认它来自当前版本、内容完整。”保留原档与云恢复原子性，不引入旧迁移。原档不可读≠已重置。 |

## 3. 统一词典（仅玩家文字，不改模型）

|内部含义|玩家短语|必要细节（放哪）|
|---|---|---|
| spread / cap（分散上界、阶位限制）| 超出的增益增长渐缓 / 还能养到 {等级} | 现值、下一真实门槛、哪个条件限，与实际数值公式保持一致；不能统一把两词都译作上限。 |
| schema / legacy | 存档格式 / 前世 | 后者若是历史物权则“前世”，若旧格式则“这份存档无法读取”；不把旧格式和真实遗产混称，不做迁移。 |
| DPS / EHP | 本关估计每秒伤害 / 折合承伤能力 | 详细报价里保留前后同关同阵与百分比；EHP 不是气血，生存轴不当伤害。V15 合拢后精确核量纲。 |
| tick | 战斗第 {秒} 秒 | 主报告秒；逐击明细可保留 120 刻/秒精度。 `src/components/relic/Duel.tsx:278-282`，频率 `src/engine/towerInk/moves.ts:3`。不要改逻辑刻。 |
| 乘区、加算、独立 | 相加后的增益 / 另乘的增益 | 需要看明细时保留各项前后数与独立性；首页不展示。 `src/components/layout/CombatLedger.tsx:52-61`。 |
| 溢出率 | 超出可承载的… | 必须跟明实际对象、计入/未计入数和去向；不轻易叫“损失”，不把自动留款当已扣费。 |
| 回执、原件、封存 | 此战记录、此件器物、收藏（暂不可用） | 必须保留是哪一件、有无扣款、可否取回、确认条件。不得把永久舍弃改成可取回措辞。 |
| Lv. / BOSS / CD / RTS / 主C | {n} 级 / 首领 / 再次可用 / 灵脉争夺 / 主攻 | 不翻译内部 ID、战斗表枚举和必要的实际键位。 |
| 空数据、证据不全 | 暂不能确认 | 不用 0、不展示“成功”“可领取”；展开说明真正缺的前件。 |
| “战力不足” / “漏了 X 件” | 参见 U3 一句真诊断 / *删除催促* | 只说已观测的原因，不可假造数字；保留实进度权限和可选场景，拒绝换个名字继续催。 |

**克制不等于削弱判断依据。** 正确词“灵石”“器魄”“请星令”“破境留款”“气血上限”“90% 扫荡”“需 X 灵石”“现有 X / 上限 Y”不一刀切；真实术语释义如 `src/data/glossary.ts:107` 仍可作为检索旧关键词的别名，玩家面主称“增长渐缓处”，不能使现有词条跳转失效。源中确有“上限”就不因英文 cap 黑话删除它。红圈窗口的动作和秒值必须按 C5/战斗引擎引导显示，不凭修辞编数。

## 4. 反误报与复跑门禁

- `src/data/fiveDomainsContract.ts:1195` 的 `legacy` 是内部 reason；`src/components/relic/reading.ts:92` 的 `-cap` 已落中文“已到上限”；`src/components/towerInk/readout.ts:20` 用 tick 驱动渲染而不是把词给玩家；`src/components/BridgeView.tsx:9` 的内部 legacy 键已映射“前尘”。不替换这些词键。源中 `src/data/playerLoopContract.ts:159-162` 的英文机制 ID 与注释不是玩家文字。**不因为 regex 命中就删代码。**
- `src/components/modals/CloudSealSection.tsx:168` 执行复制代码，`src/components/chronicle/tiandaoIntake.ts:7` 拼接供创作者复制的结构化底稿，JSON 属文件格式而非玩家提示；不翻译导出键、不改协议。 `src/components/panels/cave/Campaign.tsx:241,279`、`src/components/panels/market/AppraisalStage.tsx:166`、`src/components/panels/meridian/MeridianTrial.tsx:177` 的动态 error 由运行时产生，后续从实际报错码做白名单中文；未核实上游所有运行时原因，不能宣称这些实为英文泄露。
- `src/components/playerLoop/V11ShowcaseHarness.tsx:293,407,465,472` 的 Canvas/BOSS、验证文案是专用演播夹具；`src/App.tsx:105-113` 仅 `?sandbox=v11-showcase` 选择，不计默认游戏面。V22 正式入口不得误落此页面。真实操作键如 `src/components/combat/DuelStage.tsx:422,439` 的 Shift/Space、`src/components/towerInk/DuelControls.tsx:34,42` 的 F/C，保留并同时展示中文动作；不损害按键可理解性。
- `src/data/sageEchoes.ts:84` 的“漏了两条黑市秘货的风声”、`src/data/storyScript.ts:398,624` 的账本/房子漏了，是故事真实语义，不是每日遗漏提醒。未找到“战力不足”“溢出率”“漏了 X 件”这一组的直接硬编码玩家文字不虚报泄露；仍在合拢后运行模板负断言，避免另行生成。
- 所有数据源中的英文 ID 如 `src/data/swordDeck/routes.ts:19` 的 'boss' 是内部路由类型，实际显示映射 `src/components/swordDeck/Scroll.tsx:16` 已给“守关”。不把这个字符串键翻成中文，否则会破坏战斗。
- 施工先按 JSON 定点处理，若源码变了先对合拢提交重新定位；下列命令作宽口筛查再去重，不以 grep 行数替代肉眼审查。
```sh
git ls-files src/components src/data
rg -n -i '乘区|快照|回执|白名单|幂等|口径|校验|封装|加算|副印池|预算|溢出率|战力不足|漏.{0,8}件|四拍|待办|主C|副C|坦克|割草|炸盾|封存|写盘|原件|软上限|阈值' src/components src/data -g '*.tsx' -g '*.ts' -g '*.json' -g '!*.test.*' -g '!*.spec.*' --max-columns 400
rg -nP '(?<![A-Za-z0-9_])(DPS|EHP|HP|AOE|CD|FPS|XP|ID|RNG|BOSS|Boss|Lv\.?|V20|V21|V22|AVG|RTS|SSR|SR|UR|schema|legacy|tick|spread|cap|Buff|buff|debuff|build|PVP|PVE|HUD|JSON|UI|Canvas)(?![A-Za-z0-9_])' src/components src/data -g '*.tsx' -g '*.ts' -g '*.json' -g '!*.test.*' -g '!*.spec.*' --max-columns 400
rg -n 'content[[:space:]]*:' src/components --glob '*.css'
rg -n '(\{[^}]*\.(reason|error|message)\b|\{reason\}|\{error\})' src/components -g '*.tsx' -g '!*.test.*'
```

**机器复核**（旧基线树执行；不写任何 src 或配置）：
```js
// node --input-type=module
import fs from 'node:fs';
import assert from 'node:assert/strict';
const t=JSON.parse(fs.readFileSync('docs/design/v15-ux-arch/u15-copy-table.json'));
const seen=new Set();
for(const r of t.rows){
  const key=r.path+':'+r.line;
  assert.ok(!seen.has(key),key); seen.add(key);
  assert.equal(fs.readFileSync(r.path,'utf8').split(/\r?\n/)[r.line-1].trim(),r.sourceLine,key);
  for(const c of r.replacements)assert.ok(r.sourceLine.includes(c.from),key+' '+c.from);
}
assert.equal(seen.size,t.counts.rows);
assert.equal(new Set(t.rows.map(r=>r.path)).size,t.counts.files);
console.log('源行 / 待替换子串 / 唯一键',seen.size);
```

**真实玩家面验收（Wave 3）**：配套双端 Playwright 取可见 `innerText`、可访问名称、title、按键说明与弹层展开态；排除隐藏 DOM、专门导出码和内部属性。重点走拒绝、没钱、零收益、传承、同敌试演、不处于允许层、待回应/过时回单、读旧档失败、离席重开、徒弟赠物与借武器、触屏和键盘提示。发现未映射英文或工程术语记录页面、原句、可达状态、源文件及行，回填机器词典再修。测试断言不能只核“有消息”，而应核实际余额/收支/物权、展示数值、动作是否已发生、理由是否由本局证据生成。未完成这些前不能标“全玩家面零黑话、零假成功”。
