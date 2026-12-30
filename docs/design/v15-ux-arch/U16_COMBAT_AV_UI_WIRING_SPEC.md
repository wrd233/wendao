# U16 · 八枚阵印，只留一颗可以按的钉

**Wave 3 接线施工规格，非战斗实装或胜率实测。** 冻结实查底座 `51d7993656ea3dc5174e6cc88e0febb79cbb471f`（src 树 `93fc5a7866a4a99546632b511add0e28b537b74e`）。制作人宪章、V15 数值契约 §3–4 优先。只读 Dot 1 `75d20056dd02ad269729336f8475342de2c3379c` 下 `docs/design/v15-combat/`：
- C3_INTERACTIVE_RED_CIRCLES_SPEC.md / c3-interactive-windows.json：合法对象、闭开窗、输入。
- C4_48_EXAMS_Q4_Q5_SPEC.md / c4-48-exams-and-fixes.json：48 关、真背刺、两相；不增加关数、原赏或必答条件。
- C5_AUDIOVISUAL_LEXICON.md / c5-audiovisual-lexicon.json：唯一图元、色、弧、音元组及显示时钟。不复制第二份音色路径。同行 [对照机表](./u16-av-wiring.json) 只校验外键与时序。

## 1 · 找到实际挂载，不给旧战场装错按钮

| 源码已查 | 实装接线 |
|---|---|
| `rg -n 'TowerThumbnail|tower-thumbnail' src` 零命中。实际塔前是 `src/components/panels/tower/TowerThreshold.tsx:169`、`src/components/panels/tower/TowerThreshold.tsx:342` 既有 tower-enter/abyss-enter；真塔由 `src/components/panels/CombatPanel.tsx:36`、`src/components/panels/CombatPanel.tsx:271`、`src/components/panels/CombatPanel.tsx:415`、`src/components/panels/CombatPanel.tsx:449` 挂载 InkDuel/TowerThreshold。 | 战前仅展示当前真实可入关的题印；本人择亲控/托管，不开未获准关，不凭空造 TowerThumbnail。只给 C4 正式关已开始的实际 InkDuel 挂 AV 投影。 |
| `src/components/towerInk/InkDuel.tsx:121-139` 创建 Arena/clock/painter/score，`src/components/towerInk/InkDuel.tsx:241-281` 每逻辑刻 step→observe→score，`src/components/towerInk/InkDuel.tsx:283-315` 连战推进及实际结算，`src/components/towerInk/InkDuel.tsx:354-376` Canvas/气血，`src/components/towerInk/InkDuel.tsx:421-423` 当前读数及控制。 | 权威读层从每个完成的逻辑刻取；描边、提示字、响应钉、声音共享同一投影、沿同一 Canvas 连战，不 remount、不造第二引擎。免费试演绝不调用正式结算。 |
| `src/components/towerInk/readout.ts:37-55` 当前提示，`src/components/towerInk/readout.ts:62-89` HUD，`src/components/towerInk/readout.ts:93-110` 真实 DOM 观测；`src/components/towerInk/signal.ts:6-20` 原白尖29刻/极闪17刻，`src/components/towerInk/signal.ts:23-24` 以已有相交危险取首。 | 原生危险照常显，仅 C3 主机会按 C3 选定身份；不拿 urgent(s) 再替题钉选择敌人、不把 29/17 当新增72–144刻时间窗。 |
| `src/components/combat/DuelStage.tsx:72-91`、`src/components/combat/DuelStage.tsx:127-151` 独立 DuelEngine，实挂 `src/components/panels/CultivationDuel.tsx:53`、`src/components/panels/SectPanel.tsx:219`、`src/components/panels/ArenaPanel.tsx:350`、`src/components/panels/SchoolPanel.tsx:201`。其自身 `src/engine/combat/DuelEngine.ts:31` 同为 1/120s。 | 旧画法可借，不能因同 Hz 偷接 C4 实战 ID 或让旧 DuelStage 发新题结果。 |
| 镇世碑 `src/App.tsx:75-76`、`src/App.tsx:813` → `src/components/worldBoss/WorldBossStage.tsx:110-119` 共用 painter/clock/score，`src/components/worldBoss/WorldBossStage.tsx:221-237` 调独立 stepWorldBossArena，`src/engine/towerInk/worldBossArena.ts:19-23` 自己的王机制。 | 共用绘制/声部协作，不能将其 75/120 秒两类遭遇、柱/核、奖励移入48题。后续 Dot1 王表另取真实 encounterMode/ID；未接不亮钉。 |

## 2 · 八题：开场看种类，开窗看动作，盖印只认事实

C3/C4/C5 联键 `Qn / WIN_Qn / AV_Qn`。时间单位120Hz逻辑刻；每次威胁 t0 单独起钟。开场印不是前摇，以下窗不是整个关的胜利判定。

|题：开场印（均120刻）|相对 t0 前摇 → 可应区间|按钮／真成时盖印|后件类型与必要条件|
|---|---|---|---|
|Q1 百川合|72→[72,192)，120刻|合击／合中三敌|exam.cluster.contact：同原生攻击实中3不同活体各有正伤，不按段数计。|
|Q2 断远弦|80→[80,176)，96刻|切后列／远诀已断|exam.backline.cut：所点后排同 cast 真取消，不认仅贴近。|
|Q3 破甲门|84→[84,192)，108刻|击缝／空门已开|exam.shell.open：真盾/定力由正归零且真正进空门。|
|Q4 却影锋|72→[72,168)，96刻|截影／突袭已断|exam.ambush.reversed：真活施法者同 cast 被合法击中且实取消冲袭。|
|Q5 候两相|96→[96,240)，144刻|贴隙／本相已中|exam.phase.contact：当前真实暴露侧正伤，一相一记，不把重击同相算另一相。|
|Q6 拆法柱|72→[72,168)，96刻|拆柱截法／此处已拆|exam.part.denied：指定 partUID 真死或可断护柱者的 cast 真取消。|
|Q7 断灯芯|64→[64,148)，84刻|断灯／灯诀已止|exam.lantern.cut：施法真取消且此轮尚未发生的召/回不发生，不倒写已回血。|
|Q8 还珠入核|60→[60,132)，72刻|截珠返核／还珠触核|exam.return.contact：截真弹同根核销后在途，派生返弹实触活核才有终印。|

48关只从 C4 读：12正席 + 3客座沿原层身份，辅助题非额外必答，新印不增奖励、层数、乘区、票与 XP。原生低门槛解和托管仍可及格，早杀照原胜，不补题。

## 3 · 读出同一个对象，先有权威才显示（新接口均拟议）

底座 `src/engine/towerInk/types.ts:9-16` 没有 examRespond；`src/engine/towerInk/types.ts:176-179` 旧危害只有 source/shape/position/start/end/sequence；`src/engine/towerInk/types.ts:191-196` 当前战报不等于 V15 Observation；`src/engine/towerInk/types.ts:239-244` 状态字段不够由文字/画像恢复因果。接合后按真实 Codex2 出口接线。缺权威只保原生危害，绝不给假成印。

```ts
// PROPOSED UI projection (names align to the actual engine at merge).
type ExamUIKey = Readonly<{
  attemptID:string; waveID:string; phaseID:string; castUID:string;
  rootEventID:string; windowId:string; targetUID:string; partUID:string|null;
}>;
type ExamUiFrame = Readonly<{
  tick:number; stageStartTick:number; floor:number; examId:string; cueId:string;
  locked:(ExamUIKey & {threatTick:number; openTick:number; closeTick:number;
    phase:'telegraph'|'open'|'inflight'|'accepted'|'resolved'|'closed';
    worldAnchor:Readonly<{x:number;y:number}>|null;
    eligible:boolean; reason:string|null})|null;
  outcome:{key:ExamUIKey; observationTick:number;
    kind:'accepted'|'missed'|'safe'|'partial'; witnessIDs:readonly string[]}|null;
}>;
```

- 帧里的 open/close 是已对齐的绝对整数刻，C5 表相对值只在一个边界加 t0。windowContextKey 八字段齐备；Observation 契约无 waveID/windowId 必填，用权威窗口上下文关联，不改共享字段。Q8来弹和触核不同 UID，须沿真实因果父子。UI只留有界当前读层，默认不收集全 Observation，观测开关不改逻辑。
- `src/engine/towerInk/index.ts:75` 初始 stageStartTick=0；`src/engine/towerInk/chainPush.ts:81-103` 连战推进新 stageStartTick=tick+TRANSITION_TICKS。开场按本关0–119刻，第120刻移除；首个可执行原生威胁 t0≥stageStartTick+120。不开声、不屏蔽战斗、不把旧威胁挪后。保同 Canvas；换层旧键撤，不因 UI 重播补题。
- C3 按最早截止、实际距离、稳定实体 UID、castUID 选一个主钉，一旦显示锁到有效终态。描边、短字、T、声音共享该 key；屏外只给方向。换波/死亡/撤招/权限变化静默收；无真实机会不报错过。辅考不抢钉，未见足前摇的机会记“未见”，不判玩家慢，不注 AI 等待。
- 意图及实触均在 [open,close) 内，末刻不延长。真 accepted/明确 missed/safe/partial 显36刻；无实证直接收窗，不显“失败”。Q8在途越过 close 合法，真实入核才结束；目标离相/死、飞弹消失均不由 UI 反推结局。提前杀仍胜。
- `src/components/towerInk/InkDuel.tsx:166-168` blocked、`src/components/towerInk/InkDuel.tsx:200-205` freeze、`src/components/towerInk/InkDuel.tsx:231-240` 隐藏/失焦；`src/components/towerInk/clock.ts:8-22` 冻结丢墙钟锚不抹逻辑债。禁独立 setInterval 计窗，rAF补多刻时按最后真刻呈现，不补过去的声。现 `src/components/towerInk/InkDuel.tsx:258` blitz=1.8x，1x 才保证0.6–1.2s墙钟；战前给正常速度，同输入带快慢逻辑一致。

## 4 · 48 CSS px 真实热区，不点地面追活动目标

`src/components/towerInk/DuelControls.tsx:15-18` 四技、`src/components/towerInk/DuelControls.tsx:23-48` 战术排、`src/components/towerInk/DuelControls.tsx:50-65` ControlDeck；完整落点 `src/components/towerControls/ControlDeck.tsx:30-49` 左摇杆/中切换/右技能。现 `src/components/towerInk/duel.css:277-304`、`src/components/towerInk/duel.css:317-325` tactics rail 键仅34/32px，**不能挤入第五粒再缩小**。

- C4 有题关起始即预留控制区独立56 CSS px横带（48×48主钉 + 4px上下缘），整关保持席位避免时窗出现突然缩画；传统技能/摇杆/战术排不盖住。桌面中右一个钉，距其它控件 ≥8px；390×844 单手中右安全带 48×48 CSS px，在现拇指技上沿与场景之间明确独立行。短横/放大字则独占一行，先省非必要提示/装饰，绝不缩热区或盖血条，触屏实际中心命中。
- 统一 `src/components/towerInk/view.ts:26-43` reserve meters/controls 与 `src/components/towerControls/controls.css:3-23`、`src/components/towerControls/controls.css:123-150` bank 布局；拟新增同源 exam inset（非当前接口）用于画面与 `src/components/towerInk/hands.ts:79-92` 逆变换。布局依据实测容器/安全区，不用 viewport 硬作碰撞。景别800×480/480×800 与世界范围不同（`src/engine/towerInk/geometry.ts:9-15` ±9.15/5.20 或 ±15.6/9.6；`src/components/towerInk/view.ts:11-22` 位置转、字不转）。读 `src/components/towerInk/paint.ts:299-309`、`src/components/towerInk/paint.ts:319-342` 当帧 cam、px/py、layout、scale；DPR只改像素非热区；命中 `src/engine/towerInk/geometry.ts:39`、`src/engine/towerInk/geometry.ts:75` 及新 C4 几何只由引擎判。
- 单一原生 button，KeyT 及单点按同语义；地面形状 pointer-events:none、不接第二 click。当前 `src/components/towerInk/hands.ts:5-7`、`src/components/towerInk/hands.ts:24-39` 无 T，`src/components/towerControls/stick.ts:79-87` 已屏蔽IME、模态、修饰、输入域。须扩展此路；响应钉自身聚焦时 Space 保留原生按钮语义、不能先触发全局 Space=dash。键重复、取消触点、失焦/暂停、旧 key 均拒；不自动变恒常托管（`src/components/towerInk/InkDuel.tsx:188-195` 当前 guard/dash 会接管，exam 不应继承此特判）。
- `src/components/towerControls/ControlDeck.tsx:7-15` 的 press 是 pointerdown立即发，取消之后无法收回；**新钉不用旧 press 原样复制**。用单击或非重复 T，按下时可锁标的但激活时重查、不同时使用 pointerdown/up/click；pointercancel 不发。现 `src/engine/towerInk/index.ts:120-142` 校验/append/queue 尚无新 variant，接入时扩展消毒与输入带，queue 记 s.tick+1；如果已到 c−1 键入而实际生效在 c，必拒，不能按鼠标时间补判。只送意图，不位移/瞄准/付券/硬开空门。触键同刻去重，同根仍由引擎原子护券。

## 5 · 墨印与声音：真危害优先，交互声不补播

C5 64×64 path 局部小印，48 CSS px，不捕获指针；0/18/96/120刻 alpha=.65/1/1/0，scale=.96/1/1/1 smoothstep。纯文字用实底，不随装饰 alpha 变淡；到120同步移除。预告虚线+空菱+「将至」，开窗双实线留口+实齿+动作字，完成勾印或断横+真实词，停弧36刻。减动/极静保持静印 alpha=1 scale=1，不闪动/缩放/飞粒/震屏；弧改3/2/1静划仍有动作字。颜色 C5 暗纸 #092023、字 #FFF9DE、金 #F1CA83、玉 #93FFDF、朱 #FF957B、紫 #D4A5E5；不透明底正常文字 ≥4.5:1，不能拿叠爆炸上的透明色承诺对比，灰度仍辨状态。地面画目标真实投影，只在可信几何存在时画；不扩大原攻击半径。

`src/components/towerInk/paint.ts:140-151` 先扣 warnings/bolts，`src/components/towerInk/paint.ts:216-236` 真危害、人物、字；`src/components/towerInk/clock.ts:39-55` DRAW_CAPS/PaintBudget 先验上限 112/40/32/96。新C5每帧最多0剑体/2特效/1标签/0墨粒、**计在既有上限内**，窄粒≤32、quiet=0。先保真实危险及弹体，再拿剩额；不足则省小印装饰→结果角标→功能描边，原钉短字/状态/截止与真实方向仍可辨，禁贴第二层粒子或换靶。LeanInk 见 `src/components/towerInk/paint.ts:130-135`，still判定 `src/components/towerInk/paint.ts:314`，电量档与OS减动优先 `src/utils/powerProfile.ts:4-5`、`src/utils/powerProfile.ts:23-24`、`src/utils/powerProfile.ts:32`；`src/components/towerInk/duel.css:132-134` 停动画。旧 `src/engine/combat/InkRenderer.ts:304`、`src/engine/combat/InkRenderer.ts:467`、`src/engine/combat/InkRenderer.ts:525` 是可借画法，`src/engine/combat/bossHazards.ts:13`、`src/engine/combat/bossHazards.ts:81` 的旧王秒数/命中非大塔题权威，旧绘制帽 `src/engine/combat/CombatEngine.ts:167-170` 同样不能作逻辑实体数。

**Q4/Q6/Q8 特异防错。** Q4 旧真实 `src/engine/towerInk/ecology.ts:794-809` 瞬移/线无 victim UID，`src/engine/towerInk/exchange.ts:390-435` 接触只扫主角；先修C4原生链，再依锁向、168刻真实沿程、实际被点者盾/血与真取消显示。影子不能受打，侧闪躲过可报安全、非「突袭已断」。Q6 partUID 只亮真柱或可断护柱者；一柱真死/读条真断只报「此处已拆」和已拆x/y，最后一柱才全拆；镇世王 `src/engine/towerInk/worldBossArena.ts:145-147`、`src/engine/towerInk/worldBossArena.ts:238-245` castEnd不是大塔柱。Q8真接弹而后在途只报「还珠在途」，离窗后派生弹真实触同相活核且正作用才亮「还珠触核」；窗末不报失败、不从弹出屏幕算命中，返弹不发新 root/能量或奖。

### 声音的单源接入

`src/App.tsx:692` 已绑定手势，`src/audio/inkSynth.ts:70-74` active 依真实手势/audible/隐藏/混音；`src/audio/inkSynth.ts:78-103` 可信解锁。`src/components/towerInk/score.ts:57-95` BattleScore.listen 每个逻辑刻消费真实 log/fx/连斩/拾珠，但未保证同刻同帧只响一次，`src/audio/soundscape.ts:366-392` 是按名短时间限流并输出实际 true/false，不负责跨名同根去重；另一个实例 `src/components/worldBoss/WorldBossStage.tsx:234-242`。拟在同一声部内加只读候选归并，不装第二套 player 或八个方法。

1. C5 精确24个声名/元组从机表取，`v15:Qn:warn/open/ok`；开场、错过、撤招不加声。每完成逻辑刻、每呈现帧最多1条C5音，open＞accepted＞telegraph，同级最近截止和castUID；当前锁key或匹配后件才可发。同根同质旧撞击与新声择一，不能吞独立真实危害提示；全局≥12逻辑刻，同名≥.12秒，按 attempt/wave/phase/cast/root/window/part/stage去重边沿。跨帧追多刻只保最新仍相关，过时丢，不排队。
2. 复用唯一 `src/audio/inkSynth.ts:211-213` playInk(name, intervalSeconds, notes)；`src/audio/voices.ts:33-45` 模态转换，`src/audio/voices.ts:57` cueScore，`src/audio/acoustics.ts:99-107` Score.render；C5每条1–2成分、峰参数和≤.045，非旋律性短音。不要再造音轨或合成表。
3. **基座风险：** `src/audio/inkSynth.ts:194-197` opening/fade时写 pending，`src/audio/inkSynth.ts:179-181` 会补发。不能直接塞瞬时声就说“静音/恢复不补响”。拟增兼容旧接口的瞬时 no-queue 路径或只读派发就绪判断（未存在）；C5只有已可信激活、effects>0、前台未暂停、soundscape已连通且未淡出才派发，证不足丢，不给 pending。切后台/暂停/换页/静音时只消耗读过的边沿，恢复仅当前真实新事件，不补历史声。不另开解锁，减动独立于声开关，绝不代开音。playInk void 只证明调用，不证明听见；真实音频 dispatch trace 与扬声器、人耳另区分。
4. 不写状态/RNG/票/存档。C5既有144个PCM是干声，复跑C5参数测试后，再验本页真实双端满载与静音的派发/响度；不能把干峰小于1说成真人已验。

## 6 · 及时看懂，不增新待办；约定真实门禁

战中短章不是第四份败因解释；战败才读 U3 12套一句话（Q1–Q8、灵石/器魄/道压/借势），配 U16 48关真因联表。Q5同相重复/另一相无正伤优先于孤王长线承伤模板但仍U3#05；缺事实只说尚看不准，不能用“战力不足”/“你手慢”。试演退场零生产写、奖、经验、首通、扣药；不增 U3 六次主动邀约、U1 3+1钱包/日课。15位0蛊照样有机制、原生能解。九神器数据见 `src/data/playerLoopContract.ts:363-390`、`src/data/playerLoopContract.ts:492-499`；实际持有/升阶 `src/engine/reincarnationArtifactEngine.ts:58-73`、聚合 `src/engine/reincarnationArtifactEngine.ts:78-95`。不造第十件、不因神器或共鸣把相同效果再加一张票/倍率或加尊者门槛；`src/components/towerInk/readout.ts:15-34` 旧机制签只在实触发时显，不能替新增题真后件。V22硬切；只改展示，不恢复历史迁移、抽卡仅A、扫荡保原价、无未批准普惠跨关。

**新增 testid / 属性 / trace 均 PROPOSED，底座目前无，禁止假造运行态字段。** 与 U16 Playwright/环境组统一：
- 已有根 `[data-ink-duel]`（`src/components/towerInk/InkDuel.tsx:354-358`）附拟 `data-mode=tower|daily_raid|true_kill|practice`（真实遭遇身份）。
- `[data-testid=exam-opening][data-exam=Qn][data-tick]`：仅本关开场0–119刻，120收，实测帧及题ID。
- `[data-testid=exam-response][data-window=WIN_Qn][data-cue=AV_Qn][data-phase=telegraph|open|inflight|accepted|resolved|closed][data-context]`：data-context 是真实八元组 ExamUIKey 的 JSON（仅只读观察，不拿DOM反写引擎）。同一key，只有真实open且资格有效才激活；inflight只读；closed可卸。
- `[data-testid=exam-result][data-result=accepted|missed|safe|partial]`：仅真终态短显，未知/撤招/未出现直接收；在途不出结果。UI字/Canvas不构成真因证据。
- `script[type=application/json][data-testid=exam-trace]`，拟 schema v15.exam-trace.v1、authority=engine-observation，真实键 windows、frames（实际描绘key/帧预算）、observations（契约 Observation[]）、intents（设备/登记刻/真实拒）、witnesses、audio（真正入口调用/拒原因/因果时刻）、lifecycle、consumptions；同带仿真摘要与实际消耗见该样本所附 before/after；仅显式 opt-in 只读采样，精确字段参考 U2 本轮验收附录；统一拟 practice-stage 的 data-floor/data-speed=1/data-tick，真实控制 exam-local-mute、exam-manual/exam-auto、暂停覆盖 exam-paused；试演末帧保留该 trace 供验真。原画面不按仿真日志自己写“true”，不开可写debug API。

**施工顺序、通过条件。** ①合拢引擎 C3/C4 单源票据+权威后件；②接投影/静印后加 painter/布局/真实控制，再接唯一声调度器；③实际双端截图与 U6 四臂：o−1 早按空、o 正常受理、c−1 真触仍可、c 拒；DOM末刻请求若排在下刻不可算成功；同刻双设备、A/B并发稳定选主、换波/目标失效、背景/暂停无补声、30/60/120Hz同带；Q4真身/被点实体/盾与血负例，Q6实柱部分/全拆/真断，Q8截弹→在途跨窗→碰核/离相；Auto原生及格 vs Manual真动作、早杀不补、不用试杀付费。本页曾做的离线原型/静态 CSS fixture 不当正式实玩。减动/静音/灰度/低功耗/2xDPR、320/390/1280/短横屏、真实中心≥48×48，绘制预算满保功能有字。验证 `src/components/towerInk/duel.test.ts:13`、`src/components/towerInk/duel.test.ts:39`、`src/components/towerInk/duel.test.ts:53`、`src/components/towerInk/duel.test.ts:66`，原 `src/components/towerInk/motion.test.ts:22-70`、`src/components/towerInk/motion.test.ts:95`、`src/components/towerInk/score.test.ts:15`、`src/components/towerInk/score.test.ts:44` 既有回归不削弱。真实机制、数值、听感和机能待合拢后运行，不能据本文件冒称已过门禁。
